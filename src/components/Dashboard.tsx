import { Suspense, lazy, useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useT } from '../hooks/useT';
import { useExpenses } from '../hooks/useExpenses';
import { useInvoices } from '../hooks/useInvoices';
import { useEstimates } from '../hooks/useEstimates';
import { useInitialDeepLink } from '../hooks/useInitialDeepLink';
import { ExpenseList } from './ExpenseList';
import { DashboardSummary } from './DashboardSummary';
import type { AddExpenseInitialData } from './AddExpense';
import type { InvoiceFormInitialData } from './InvoiceForm';
import { InvoiceList } from './InvoiceList';
import { EstimateList } from './EstimateList';
import { Download, FileText, ClipboardList, ReceiptText } from 'lucide-react';
import { LogoText } from './LogoText';
import { UserMenu } from './UserMenu';
import { AppFooter } from './AppFooter';
import { NotificationBell } from './NotificationBell';
import type { AppNotification } from '../types/notification';
import { EmailInboxPanel } from './EmailInboxPanel';
import { forceOcrYear } from '../lib/ocrYearFix';
import { InboxAcceptToast } from './InboxAcceptToast';
import { CollapsibleSection } from './CollapsibleSection';
import { useEmailInbox, type InboxItem } from '../hooks/useEmailInbox';
import { Mail, BarChart3, ListChecks, FileSignature } from 'lucide-react';

// Modals + heavy chart bundles only mount on user action, so lazy-loading
// keeps them out of the initial Dashboard chunk.
const AddExpense = lazy(() => import('./AddExpense').then((m) => ({ default: m.AddExpense })));
const InvoiceForm = lazy(() => import('./InvoiceForm').then((m) => ({ default: m.InvoiceForm })));
const EstimateForm = lazy(() => import('./EstimateForm').then((m) => ({ default: m.EstimateForm })));
const ExportData = lazy(() => import('./ExportData').then((m) => ({ default: m.ExportData })));
const Reports = lazy(() => import('./Reports').then((m) => ({ default: m.Reports })));
const UserSettings = lazy(() => import('./UserSettings').then((m) => ({ default: m.UserSettings })));
const HelpModal = lazy(() => import('./HelpModal').then((m) => ({ default: m.HelpModal })));
const WhatsNewModal = lazy(() => import('./WhatsNewModal').then((m) => ({ default: m.WhatsNewModal })));
const SpendingCharts = lazy(() => import('./SpendingCharts').then((m) => ({ default: m.SpendingCharts })));

function ChartsSkeleton() {
  return <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 h-64 animate-pulse" />;
}

export function Dashboard() {
  const { signOut, isContractor, user } = useAuth();
  const username = user?.email?.split('@')[0];
  const { t } = useT();
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showEstimateForm, setShowEstimateForm] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showReports, setShowReports] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [expenseInitialData, setExpenseInitialData] = useState<AddExpenseInitialData | undefined>();
  const [invoiceInitialData, setInvoiceInitialData] = useState<InvoiceFormInitialData | undefined>();

  // Regular users and contractors only ever see receipts they personally
  // submitted — no commingling with other household members. Admins and
  // household admins use AdminLayout (which calls useExpenses without
  // ownOnly) and are routed elsewhere by App.tsx, so they aren't affected.
  const { expenses, households, loading, reloadExpenses } = useExpenses(undefined, { ownOnly: true });
  const { invoices, loading: invoicesLoading, reloadInvoices } = useInvoices(undefined, { enabled: isContractor });
  const { estimates, loading: estimatesLoading, reloadEstimates } = useEstimates();
  // Single hook instance feeds both the section's badge count and the
  // panel's card list. Discarding or accepting an item updates `items`,
  // which immediately re-derives `inboxCount` — fixing the stale badge
  // that lingered when two independent hooks ran side by side.
  const {
    items: inboxItems,
    loading: inboxLoading,
    discard: inboxDiscard,
    accept: inboxAccept,
    actionError: inboxError,
    clearActionError: clearInboxError,
  } = useEmailInbox(0);
  const inboxCount = inboxItems.length;

  // Tracks which inbox item (if any) sourced the currently-open form so
  // we can mark it accepted on save and surface a toast confirming the
  // hand-off into Recent Transactions / Invoices.
  const [pendingInboxId, setPendingInboxId] = useState<string | null>(null);
  const [acceptToast, setAcceptToast] = useState<'expense' | 'invoice' | null>(null);

  // Notification deep-linking: tapping a bell row records which estimate/invoice
  // to open, and bumps the matching section's expand signal so its (possibly
  // collapsed) content mounts and can receive the open. The list component
  // clears `deepLink` via onOpenHandled once it's opened the row.
  const [deepLink, setDeepLink] = useState<{ type: 'estimate' | 'invoice'; id: string } | null>(null);
  const [estimatesExpand, setEstimatesExpand] = useState(0);
  const [invoicesExpand, setInvoicesExpand] = useState(0);
  // Same expand-signal idiom, driven by the bell's review-queue rows rather
  // than by a notification: tapping "3 receipts awaiting review" should open
  // the (collapsed-by-default) section that actually holds them.
  const [inboxExpand, setInboxExpand] = useState(0);
  const [transactionsExpand, setTransactionsExpand] = useState(0);

  // Open an estimate/invoice detail: set the deep-link target and bump the
  // matching section's expand signal so its (possibly-collapsed) list mounts.
  // A reconciliation-comment mention (statement_line_item) can only be opened
  // by an admin in the Labs area, which this (regular-user) shell doesn't have
  // — the notification stays informational, so this is a no-op here.
  const openEntity = useCallback((type: 'estimate' | 'invoice' | 'statement_line_item', id: string) => {
    if (type === 'statement_line_item') return;
    setDeepLink({ type, id });
    if (type === 'estimate') setEstimatesExpand((x) => x + 1);
    else setInvoicesExpand((x) => x + 1);
  }, []);

  const handleNotificationOpen = (n: AppNotification) => openEntity(n.entity_type, n.entity_id);

  // This shell has no dedicated "uncategorized" screen — a regular user fixes
  // a missing category from their own transaction list, so point there.
  const handleOpenReview = useCallback((target: 'inbox' | 'uncategorized') => {
    if (target === 'inbox') setInboxExpand((x) => x + 1);
    else setTransactionsExpand((x) => x + 1);
  }, []);

  // Honor a deep link arriving in the URL (e.g. from a mention email).
  useInitialDeepLink((target) => openEntity(target.type, target.id));

  const handleExpenseAdded = async () => {
    reloadExpenses();
    if (pendingInboxId) {
      await inboxAccept(pendingInboxId);
      setPendingInboxId(null);
      setAcceptToast('expense');
    }
  };

  const handleInvoiceAdded = async () => {
    reloadInvoices();
    if (pendingInboxId) {
      await inboxAccept(pendingInboxId);
      setPendingInboxId(null);
      setAcceptToast('invoice');
    }
  };

  // Dates arriving from email_inbox.prefilled get the year repair applied HERE
  // as well as in the inbound-email edge function. Not redundant: that function
  // gated the repair on kind === "expense", so anything its keyword heuristic
  // called an invoice — including retailer receipts that merely print the word
  // "Invoice" — reached this form with the raw OCR year. Correcting client-side
  // too means the fix ships with a frontend deploy instead of waiting on a
  // hand-pasted edge function, and double-application is a no-op.
  const handleInboxExpense = (item: InboxItem) => {
    setExpenseInitialData({
      vendor: item.prefilled.vendor_name ?? undefined,
      total: item.prefilled.total_amount != null ? String(item.prefilled.total_amount) : undefined,
      expense_date: forceOcrYear(item.prefilled.transaction_date) ?? undefined,
      notes: item.prefilled.handwritten_notes ?? undefined,
      attachment_paths: item.attachment_paths,
    });
    setPendingInboxId(item.id);
    setShowAddExpense(true);
  };

  const handleInboxInvoice = (item: InboxItem) => {
    setInvoiceInitialData({
      vendor_name: item.prefilled.vendor_name ?? undefined,
      invoice_number: item.prefilled.invoice_number ?? undefined,
      amount: item.prefilled.total_amount != null ? String(item.prefilled.total_amount) : undefined,
      description: item.prefilled.description ?? undefined,
      invoice_date: forceOcrYear(item.prefilled.invoice_date) ?? undefined,
      attachment_paths: item.attachment_paths,
    });
    setPendingInboxId(item.id);
    setShowInvoiceForm(true);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  // Tapping the logo returns to the top of the home screen and closes any open
  // modal, so users never feel stranded a few levels deep. The Dashboard is a
  // single scrolling page (no view/route to reset), so "home" = close overlays
  // + scroll the window to the top.
  const goHome = () => {
    setShowAddExpense(false);
    setShowInvoiceForm(false);
    setShowEstimateForm(false);
    setShowExport(false);
    setShowReports(false);
    setShowSettings(false);
    setShowHelp(false);
    setShowWhatsNew(false);
    setExpenseInitialData(undefined);
    setInvoiceInitialData(undefined);
    setAcceptToast(null);
    window.scrollTo({ top: 0 });
  };

  const Logo = (
    <button
      type="button"
      onClick={goHome}
      aria-label={t('common.home')}
      title={t('common.home')}
      className="flex items-center gap-3 rounded-lg hover:opacity-80 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
    >
      <div className="w-9 h-9 bg-emerald-900 rounded-xl flex items-center justify-center">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6 3C5.44772 3 5 3.44772 5 4V20C5 20.5523 5.44772 21 6 21H8V3H6Z" fill="white" fillOpacity="0.9"/>
          <path d="M10 3V21H18C18.5523 21 19 20.5523 19 20V4C19 3.44772 18.5523 3 18 3H10Z" fill="white" fillOpacity="0.3"/>
          <line x1="12" y1="7" x2="17" y2="7" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="12" y1="11" x2="17" y2="11" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="12" y1="15" x2="15" y2="15" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-slate-900">
        <LogoText betaClassName="text-emerald-700" />
      </h1>
    </button>
  );

  const HeaderActions = (
    <div className="flex items-center gap-1 sm:gap-2">
      <NotificationBell onOpen={handleNotificationOpen} onOpenReview={handleOpenReview} />
      <UserMenu
        variant="light"
        username={username}
        onShowSettings={() => setShowSettings(true)}
        onShowHelp={() => setShowHelp(true)}
        onSignOut={handleSignOut}
      />
    </div>
  );

  // ─── Contractor: stripped-down, mobile-first view ─────────────────────────
  if (isContractor) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-emerald-100">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
            {Logo}
            {HeaderActions}
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {/* Action cards — side-by-side */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowAddExpense(true)}
              className="group flex flex-col items-start gap-3 p-5 bg-emerald-900 hover:bg-emerald-800 text-white rounded-2xl transition-all shadow-sm text-left active:scale-[0.99]"
            >
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center group-hover:bg-white/20 transition-colors">
                <ReceiptText className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight">{t('dashboard.addTransaction')}</div>
                <div className="text-xs text-emerald-100/80 mt-1">{t('dashboard.addTransactionHint')}</div>
              </div>
            </button>
            <button
              onClick={() => setShowInvoiceForm(true)}
              className="group flex flex-col items-start gap-3 p-5 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-2xl transition-all shadow-sm text-left active:scale-[0.99]"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight">{t('invoice.submitInvoice')}</div>
                <div className="text-xs text-emerald-700/70 mt-1">{t('invoice.submitInvoiceHint')}</div>
              </div>
            </button>
            <button
              onClick={() => setShowEstimateForm(true)}
              className="group col-span-2 flex items-center gap-3 p-5 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-2xl transition-all shadow-sm text-left active:scale-[0.99]"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight">{t('estimate.submitEstimate')}</div>
                <div className="text-xs text-emerald-700/70 mt-1">{t('estimate.submitEstimateHint')}</div>
              </div>
            </button>
          </div>

          {/* Email inbox — forwarded receipts/invoices awaiting review.
              Only surfaces when there's at least one pending item. */}
          <CollapsibleSection
            expandSignal={inboxExpand}
            storageKey="contractor.inbox"
            title={t('inbox.pendingTitle')}
            icon={<Mail className="w-4 h-4" />}
            meta={inboxCount > 0 ? `${inboxCount}` : undefined}
            hidden={inboxCount === 0}
          >
            <EmailInboxPanel
              items={inboxItems}
              loading={inboxLoading}
              onDiscard={inboxDiscard}
              actionError={inboxError}
              onDismissError={clearInboxError}
              onOpenExpense={handleInboxExpense}
              onOpenInvoice={handleInboxInvoice}
            />
          </CollapsibleSection>

          <CollapsibleSection
            storageKey="contractor.invoices"
            title={t('invoice.myInvoices')}
            subtitle={t('invoice.myInvoicesHint')}
            icon={<FileSignature className="w-4 h-4" />}
            expandSignal={invoicesExpand}
          >
            <InvoiceList
              invoices={invoices}
              loading={invoicesLoading}
              onReload={reloadInvoices}
              onAdd={() => setShowInvoiceForm(true)}
              openId={deepLink?.type === 'invoice' ? deepLink.id : null}
              onOpenHandled={() => setDeepLink(null)}
            />
          </CollapsibleSection>

          <CollapsibleSection
            storageKey="contractor.estimates"
            title={t('estimate.navTitle')}
            subtitle={t('estimate.myEstimatesHint')}
            icon={<ClipboardList className="w-4 h-4" />}
            expandSignal={estimatesExpand}
          >
            <EstimateList
              estimates={estimates}
              loading={estimatesLoading}
              onReload={reloadEstimates}
              onAdd={() => setShowEstimateForm(true)}
              openId={deepLink?.type === 'estimate' ? deepLink.id : null}
              onOpenHandled={() => setDeepLink(null)}
            />
          </CollapsibleSection>

          <CollapsibleSection
            expandSignal={transactionsExpand}
            storageKey="contractor.submissions"
            title={t('dashboard.yourSubmissions')}
            subtitle={t('expenses.subtitleOwn')}
            icon={<ListChecks className="w-4 h-4" />}
          >
            <ExpenseList
              expenses={expenses}
              households={households}
              loading={loading}
              onReload={reloadExpenses}
              ownSubmissionsOnly
              hideHeader
              onAdd={() => setShowAddExpense(true)}
            />
          </CollapsibleSection>

          <AppFooter onWhatsNew={() => setShowWhatsNew(true)} />
        </main>

        <Suspense fallback={null}>
          {showAddExpense && (
            <AddExpense
              onClose={() => { setShowAddExpense(false); setExpenseInitialData(undefined); setPendingInboxId(null); }}
              onSaved={handleExpenseAdded}
              initialData={expenseInitialData}
              isInboxReview={pendingInboxId !== null}
            />
          )}
          {showInvoiceForm && (
            <InvoiceForm
              onClose={() => { setShowInvoiceForm(false); setInvoiceInitialData(undefined); setPendingInboxId(null); }}
              onSaved={handleInvoiceAdded}
              initialData={invoiceInitialData}
            />
          )}
          {showEstimateForm && (
            <EstimateForm
              onClose={() => setShowEstimateForm(false)}
              onSaved={reloadEstimates}
            />
          )}
          {showSettings && <UserSettings onClose={() => setShowSettings(false)} />}
          {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
          {showWhatsNew && <WhatsNewModal onClose={() => setShowWhatsNew(false)} />}
        </Suspense>

        {acceptToast && (
          <InboxAcceptToast kind={acceptToast} onDismiss={() => setAcceptToast(null)} />
        )}
      </div>
    );
  }

  // ─── Default (regular user / admin) view ──────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-emerald-100">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {Logo}
            {HeaderActions}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Primary CTA card + secondary ghost buttons. Add is visually
              heavier so users always know the main action. */}
          <div className="space-y-3">
            <button
              onClick={() => setShowAddExpense(true)}
              className="group w-full sm:w-auto sm:min-w-[280px] flex items-center gap-3 p-4 bg-emerald-900 hover:bg-emerald-800 text-white rounded-2xl transition-all shadow-sm text-left active:scale-[0.99]"
            >
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center group-hover:bg-white/20 transition-colors shrink-0">
                <ReceiptText className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight">{t('dashboard.addTransaction')}</div>
                <div className="text-xs text-emerald-100/80 mt-0.5">{t('dashboard.addTransactionHint')}</div>
              </div>
            </button>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setShowExport(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:text-emerald-900 hover:bg-white border border-transparent hover:border-emerald-200 rounded-lg transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                {t('dashboard.exportData')}
              </button>
              <button
                onClick={() => setShowReports(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:text-emerald-900 hover:bg-white border border-transparent hover:border-emerald-200 rounded-lg transition-all"
              >
                <FileText className="w-3.5 h-3.5" />
                {t('dashboard.reports')}
              </button>
            </div>
          </div>

          {/* Email inbox — only surfaces when at least one pending item */}
          <CollapsibleSection
            expandSignal={inboxExpand}
            storageKey="dashboard.inbox"
            title={t('inbox.pendingTitle')}
            icon={<Mail className="w-4 h-4" />}
            meta={inboxCount > 0 ? `${inboxCount}` : undefined}
            hidden={inboxCount === 0}
          >
            <EmailInboxPanel
              items={inboxItems}
              loading={inboxLoading}
              onDiscard={inboxDiscard}
              actionError={inboxError}
              onDismissError={clearInboxError}
              onOpenExpense={handleInboxExpense}
              onOpenInvoice={handleInboxInvoice}
            />
          </CollapsibleSection>

          {/* Transactions lead — the list a household member most often wants. */}
          <CollapsibleSection
            expandSignal={transactionsExpand}
            storageKey="dashboard.transactions"
            title={t('expenses.heading')}
            subtitle={t('expenses.subtitleOwn')}
            icon={<ListChecks className="w-4 h-4" />}
            meta={expenses.length > 0 ? `${expenses.length}` : undefined}
          >
            <ExpenseList
              expenses={expenses}
              households={households}
              loading={loading}
              onReload={reloadExpenses}
              hideHeader
              onAdd={() => setShowAddExpense(true)}
            />
          </CollapsibleSection>

          <CollapsibleSection
            storageKey="dashboard.estimates"
            title={t('estimate.networkEstimates')}
            subtitle={t('estimate.networkEstimatesHint')}
            icon={<ClipboardList className="w-4 h-4" />}
            meta={estimates.length > 0 ? `${estimates.length}` : undefined}
            expandSignal={estimatesExpand}
          >
            <EstimateList
              estimates={estimates}
              loading={estimatesLoading}
              onReload={reloadEstimates}
              onAdd={() => setShowEstimateForm(true)}
              openId={deepLink?.type === 'estimate' ? deepLink.id : null}
              onOpenHandled={() => setDeepLink(null)}
            />
          </CollapsibleSection>

          {/* Analytics folded into a single "Insights" section, collapsed by
              default so the home leads with actions and the transaction list. */}
          <CollapsibleSection
            storageKey="dashboard.insights"
            title={t('dashboard.insightsTitle')}
            icon={<BarChart3 className="w-4 h-4" />}
            defaultExpanded={false}
          >
            <div className="space-y-6">
              <DashboardSummary expenses={expenses} loading={loading} />
              <Suspense fallback={<ChartsSkeleton />}>
                <SpendingCharts expenses={expenses} loading={loading} />
              </Suspense>
            </div>
          </CollapsibleSection>
        </div>

        <AppFooter onWhatsNew={() => setShowWhatsNew(true)} />
      </main>

      <Suspense fallback={null}>
        {showAddExpense && (
          <AddExpense
            onClose={() => { setShowAddExpense(false); setExpenseInitialData(undefined); setPendingInboxId(null); }}
            onSaved={handleExpenseAdded}
            initialData={expenseInitialData}
            isInboxReview={pendingInboxId !== null}
          />
        )}

        {showInvoiceForm && (
          <InvoiceForm
            onClose={() => { setShowInvoiceForm(false); setInvoiceInitialData(undefined); setPendingInboxId(null); }}
            onSaved={handleInvoiceAdded}
            initialData={invoiceInitialData}
          />
        )}

        {showEstimateForm && (
          <EstimateForm
            onClose={() => setShowEstimateForm(false)}
            onSaved={reloadEstimates}
          />
        )}

        {showExport && <ExportData onClose={() => setShowExport(false)} />}

        {showReports && <Reports onClose={() => setShowReports(false)} />}

        {showSettings && <UserSettings onClose={() => setShowSettings(false)} />}

        {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

        {showWhatsNew && <WhatsNewModal onClose={() => setShowWhatsNew(false)} />}
      </Suspense>

      {acceptToast && (
        <InboxAcceptToast kind={acceptToast} onDismiss={() => setAcceptToast(null)} />
      )}
    </div>
  );
}
