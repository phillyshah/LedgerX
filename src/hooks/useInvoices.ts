import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { ContractorInvoice } from '../types/invoice';

interface Household {
  id: string;
  name: string;
}

/**
 * `enabled: false` skips every query — the regular-user dashboard never shows
 * invoices, so only contractors pay for this fetch.
 */
export function useInvoices(refreshKey?: number, { enabled = true }: { enabled?: boolean } = {}) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<ContractorInvoice[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [loading, setLoading] = useState(true);

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    if (!enabled) { setLoading(false); return; }
    setLoading(true);

    // Load households the contractor is a member of, their own invoices, and
    // the categories table so we can resolve category_name → display label.
    const [memberRes, invRes, catRes] = await Promise.all([
      supabase.from('household_members').select('household_id, households(id, name)').eq('user_id', user.id),
      supabase
        .from('contractor_invoices')
        .select('id, invoice_number, created_by, household_id, category_id, amount, currency, description, service_date_start, service_date_end, status, admin_notes, image_path, image_mime, image_width, image_height, created_at, updated_at, paid_at, payment_method, payment_method_note')
        .eq('created_by', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('categories').select('id, name'),
    ]);

    // households.id is a random uuid with no natural ordering — sort
    // alphabetically so any household dropdown fed by this hook lists sensibly.
    const hh = ((memberRes.data || [])
      .map((item) => item.households)
      .filter(Boolean) as unknown as Household[])
      .sort((a, b) => a.name.localeCompare(b.name));
    setHouseholds(hh);
    const hhMap = new Map(hh.map((h) => [h.id, h]));
    const catNameMap = new Map(
      ((catRes.data || []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
    );

    if (!invRes.error && invRes.data) {
      setInvoices(
        invRes.data.map((inv) => ({
          ...inv,
          household_name: (inv.household_id && hhMap.get(inv.household_id)?.name) || '—',
          category_name: inv.category_id ? catNameMap.get(inv.category_id) ?? null : null,
        }))
      );
    }

    setLoading(false);
  }, [user, enabled]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices, refreshKey]);

  return { invoices, households, loading, reloadInvoices: loadInvoices };
}
