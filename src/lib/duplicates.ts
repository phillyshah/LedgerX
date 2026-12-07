import { supabase } from './supabase';

export interface ExpenseDuplicate {
  id: string;
  expense_date: string;
  vendor: string | null;
  total: number;
}

export interface InvoiceDuplicate {
  id: string;
  invoice_number: string | null;
  service_date_start: string | null;
  service_date_end: string | null;
  amount: number;
}

/**
 * Look for receipts the current user already submitted in the same
 * household with the same vendor + total within ±1 day of the candidate
 * date. The match is intentionally narrow — we want to catch "same
 * receipt photographed twice" without triggering on legitimate
 * same-amount lunches at the same restaurant on different days.
 *
 * Empty arguments short-circuit: if vendor or total isn't known yet
 * (OCR still pending, user is mid-entry), we don't block them with a
 * spurious warning.
 */
export async function findExpenseDuplicates({
  householdId,
  vendor,
  total,
  expenseDate,
  excludeId,
}: {
  householdId: string;
  vendor: string | null;
  total: number | null;
  expenseDate: string;       // YYYY-MM-DD
  excludeId?: string;        // skip this row when checking on edit
}): Promise<ExpenseDuplicate[]> {
  if (!householdId || total == null || !Number.isFinite(total) || !expenseDate) return [];

  // Validate the date shape before handing it to Postgres. Parse via .split
  // so we never trip on UTC off-by-one — see CLAUDE.md.
  const [y, m, d] = expenseDate.split('-').map(Number);
  if (!y || !m || !d) return [];

  // Household-wide on purpose (a housemate may already have filed the same
  // receipt), but through an RPC: members can no longer SELECT each other's
  // expenses directly (security review S2). The function checks membership,
  // applies the same ±1 day / same total / case-insensitive vendor rule, and
  // returns at most 5 rows.
  const { data, error } = await supabase.rpc('find_expense_duplicates' as never, {
    p_household_id: householdId,
    p_total: total,
    p_date: expenseDate,
    p_vendor: vendor && vendor.trim() ? vendor.trim() : null,
    p_exclude_id: excludeId ?? null,
  } as never);
  if (error || !data) return [];
  return data as unknown as ExpenseDuplicate[];
}

/**
 * Invoice duplicate check: same invoice_number within the same
 * household. Different criteria from expenses because invoice_number is
 * the canonical identifier — exact match is the right test.
 */
export async function findInvoiceDuplicates({
  householdId,
  invoiceNumber,
  excludeId,
}: {
  householdId: string;
  invoiceNumber: string | null;
  excludeId?: string;
}): Promise<InvoiceDuplicate[]> {
  if (!householdId || !invoiceNumber || !invoiceNumber.trim()) return [];

  let query = supabase
    .from('contractor_invoices')
    .select('id, invoice_number, service_date_start, service_date_end, amount')
    .eq('household_id', householdId)
    .ilike('invoice_number', invoiceNumber.trim());

  if (excludeId) query = query.neq('id', excludeId);

  const { data, error } = await query.limit(5);
  if (error || !data) return [];
  return data as InvoiceDuplicate[];
}
