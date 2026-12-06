import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface InboxItem {
  id: string;
  user_id: string;
  from_email: string;
  subject: string | null;
  received_at: string;
  attachment_paths: string[];
  kind: 'expense' | 'invoice';
  prefilled: {
    vendor_name?: string | null;
    total_amount?: number | null;
    transaction_date?: string | null;
    handwritten_notes?: string | null;
    invoice_number?: string | null;
    invoice_date?: string | null;
    due_date?: string | null;
    description?: string | null;
  };
  status: 'pending' | 'accepted' | 'discarded';
  created_at: string;
}

export interface SenderEmail {
  id: string;
  email: string;
  label: string | null;
  created_at: string;
  /** Null until the owner proves they receive mail there (security review S3).
   *  Unverified addresses route nothing. */
  verified_at: string | null;
  verification_sent_at: string | null;
}

export type SenderVerifyResult =
  | 'sent' | 'already_verified' | 'too_soon' | 'not_found'
  | 'verified' | 'invalid' | 'expired' | 'too_many_attempts' | 'taken' | 'error';

export function useEmailInbox(refreshKey?: number) {
  const { user } = useAuth();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('email_inbox')
      .select('id, user_id, from_email, subject, received_at, attachment_paths, kind, prefilled, status, created_at')
      .eq('user_id', user.id)
      .eq('status', 'pending')
      .order('received_at', { ascending: false });
    if (error) {
      console.error('[email_inbox] load failed:', error);
    }
    setItems((data ?? []) as InboxItem[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load, refreshKey]);

  // Refresh when the tab regains focus or visibility — covers the case
  // where the user forwards an email from another app and switches back
  // to LedgerX expecting to see it. Without this, items only appear on
  // a hard reload. The two events frequently fire together on browser
  // tab switches, so we throttle to one fetch per ~2s window.
  useEffect(() => {
    if (!user) return;
    let lastRun = 0;
    const maybeReload = () => {
      const now = Date.now();
      if (now - lastRun < 2000) return;
      lastRun = now;
      load();
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') maybeReload(); };
    window.addEventListener('focus', maybeReload);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', maybeReload);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, load]);

  // Both of these used to ignore the returned error and drop the row from
  // local state regardless. An RLS refusal therefore looked exactly like
  // success until the next reload silently brought the row back. Only remove
  // the row once the write actually landed, and surface the failure.
  const setStatus = async (id: string, status: 'discarded' | 'accepted') => {
    const { error } = await supabase.from('email_inbox').update({ status }).eq('id', id);
    if (error) {
      console.error(`[email_inbox] ${status} failed:`, error);
      setActionError(error.message);
      return;
    }
    setActionError(null);
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const discard = (id: string) => setStatus(id, 'discarded');
  const accept = (id: string) => setStatus(id, 'accepted');

  return {
    items,
    loading,
    reload: load,
    discard,
    accept,
    actionError,
    clearActionError: () => setActionError(null),
  };
}

export function useSenderEmails(refreshKey?: number) {
  const { user } = useAuth();
  const [emails, setEmails] = useState<SenderEmail[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('user_sender_emails')
      // Explicit columns: the verification-code hash is not readable.
      .select('id, email, label, created_at, verified_at, verification_sent_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });
    setEmails((data ?? []) as SenderEmail[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load, refreshKey]);

  // Returns null on success or an Error-shaped object the caller can surface.
  // Previously returned `undefined` when no user was signed in, which made
  // the UserSettings error-state branch never fire.
  const add = async (email: string, label?: string) => {
    if (!user) return { message: 'Not signed in' };
    const { error } = await supabase.from('user_sender_emails').insert({
      user_id: user.id,
      email: email.trim().toLowerCase(),
      label: label?.trim() || null,
    });
    if (!error) await load();
    return error;
  };

  const remove = async (id: string) => {
    await supabase.from('user_sender_emails').delete().eq('id', id);
    setEmails(prev => prev.filter(e => e.id !== id));
  };

  /** Mails a 6-digit code to the address. */
  const sendCode = async (id: string): Promise<SenderVerifyResult> => {
    const { data, error } = await supabase.functions.invoke('sender-email-verification', { body: { id } });
    if (error) {
      // 429 = asked again within a minute.
      const status = (error as { context?: { status?: number } }).context?.status;
      return status === 429 ? 'too_soon' : 'error';
    }
    await load();
    return ((data as { status?: SenderVerifyResult } | null)?.status) ?? 'error';
  };

  /** Checks the code the user typed. */
  const confirmCode = async (id: string, code: string): Promise<SenderVerifyResult> => {
    const { data, error } = await supabase.rpc('confirm_sender_email' as never, { p_id: id, p_code: code } as never);
    if (error) return 'error';
    const result = data as unknown as SenderVerifyResult;
    if (result === 'verified') await load();
    return result;
  };

  return { emails, loading, reload: load, add, remove, sendCode, confirmCode };
}
