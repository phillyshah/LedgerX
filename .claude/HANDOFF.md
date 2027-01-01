# Session Handoff

**Read first.** Current state + hard-won environment/deploy lessons. The other
`.claude/*.md` docs cover durable architecture. Update this at the end of any
substantial session.

## Current state

- **Version `v13.27`** (`src/version.ts` / `package.json`).
- **v13.32 — the OCR functions were broken on EVERY path, not just statements.**
  A statement upload failed with `gpt-6-luna: failed | gpt-5.6-luna: failed`.
  Not the vision gap predicted for `gpt-6-luna`: the *documented* fallback
  failed identically, which ruled that out immediately.
  **Cause: every OpenAI call site sent `max_tokens`**, which current model
  generations reject outright in favour of `max_completion_tokens`, plus
  `temperature: 0` in whatsapp-inbound, which they also reject. `gpt-4o-mini`
  accepted both, so the v13.28 model swap turned a working call shape into a
  rejected one everywhere at once — 9 call sites across all five functions.
  **Receipts, invoices, statements, forwarded email and WhatsApp were all
  equally broken**; statements were simply what got tried first.
  ⚠️ **Lesson: a model swap is not only a model swap.** Model generations
  change which *parameters* they accept. `tests/openAiParams.test.ts` now
  fails if any call site reintroduces `max_tokens` or pins `temperature`.
  - Also fixed the reason it took a debugging round: the functions logged the
    real API error but sent the literal string `"failed"` to the browser for
    every cause, so a rejected parameter looked exactly like a bad key. They
    now return a specific code (`unsupported_param`, `auth`, `quota`, ...)
    which the UI translates. The verbatim text still never leaves the server —
    a 401 body quotes the API key.
  - ✅ **VERIFIED against the live API 2027-01-01.** OpenAI's own words:
    `max_tokens` -> 400 *"not supported with this model, use
    max_completion_tokens"*; `temperature: 0` -> 400 *"only the default (1)
    value is supported"*. Both accepted `max_completion_tokens` -> 200 OK.
    `gpt-4o-mini` accepted everything, which is exactly why this was invisible
    until the v13.28 model swap. `max_completion_tokens` also works on
    `gpt-4o-mini`, so the fix is backward-compatible if the env var is ever
    pointed back at an older model.

  - 🚩 **gpt-6-luna is DISQUALIFIED as primary — found only by testing.**
    Measured on a synthetic receipt, `detail:"low"`:
    | model | year correct | note |
    |---|---|---|
    | gpt-6-luna | **0/6** | returned 2028 x3, 2023 x2, 2020 x1 |
    | gpt-5.6-luna | 18/18 | with the production prompt |
    | gpt-6-astra | 14/14 | but $10/$50 per 1M — ~50x |
    The amount was right every time; **only the year broke.** That is the
    worst possible failure shape here: valid JSON, so the retry never fires,
    and `ocrYearFix` only rewrites **2023** — so 2028 and 2020 would have gone
    into expense records untouched, one of them a future date.
    ⚠️ **The earlier open question "does gpt-6-luna do images?" was the wrong
    question.** It does. It reads them badly. A model can accept an image,
    return well-formed JSON, and still be unusable.

  - 🚩 **`max_completion_tokens` INCLUDES reasoning tokens.** gpt-6-luna spent
    all 200 of the old cap on reasoning and returned `finish_reason:"length"`
    with an EMPTY string — billed for the thinking, nothing to show. Even
    gpt-5.6-luna used 142/200 (88 reasoning), leaving 58 tokens of headroom.
    **Caps sized for non-reasoning models are no longer safe**, so all 11 were
    raised (receipt 200->800, invoice 500->1200, statement 4000->6000,
    email 200/400->800/1000, whatsapp 300/500->800/1200). Raising a cap costs
    nothing unless used — it is a ceiling, not a charge.
    `tests/openAiParams.test.ts` now fails on any cap under 800.

  - **Defaults are now `gpt-5.6-luna` primary, `gpt-6-astra` fallback.** Cheap
    and accurate in front; accurate-but-50x behind, which only matters if the
    primary hard-fails.

  - ⏳ **Still not exercised end-to-end through the real functions.** The API
    behaviour is verified directly; the Deno functions themselves have not run
    since the fix. **Confirm with one real receipt after deploy.**

  - 🕳️ **SEPARATE, NOW-ACTIVE LANDMINE — `src/lib/ocrYearFix.ts`.** Its own
    header says: *"STILL HARDCODED AND TIME-LIMITED... Come 2027 this rewrites
    genuine 2023 dates while doing nothing for a 2027 misread."* **It is now
    2027.** Not touched here: the file records that the owner only ever signed
    off on the 2023 trigger, so widening or retiring it is their call, not a
    side effect of a parameter fix. Worth a decision soon.
  - Swept the whole repo, not just `supabase/functions/`: the VPS poller does
    not call OpenAI, and `statement-email` delegates to `extract-statement`
    rather than calling the API itself, so both were covered already. The one
    extra hit was `starter-kits/email-inbox/edge-function/index.ts`, a
    template people copy -- it hard-coded `gpt-4o-mini` AND `max_tokens`, so it
    would have handed the same broken call shape to the next person, on a
    model that shuts down 2027-01-14. Now env-configurable, defaulting to
    `gpt-5.6-luna` (the documented vision model) rather than `gpt-6-luna`: a
    template should take the safe option, not the cheap unverified one.
  - **Inbox items were failing the same way.** `inbound-email`'s `callChat`
    returns `{}` when every model fails, so the row is still inserted with
    nothing extracted -- it looks like a silent failure rather than an error.
    The reason is in the function logs (`ocr-failed` with the HTTP status).
    💡 **Possible follow-up, deliberately NOT done here:** `email_inbox.prefilled`
    is JSONB, so a failure reason could be recorded on the row without any
    migration. Skipped because it is invisible without UI work that could not
    be tested end-to-end from this session -- half-plumbing would be clutter.

- **v13.31 — `verify_jwt` declared for the three OCR extractors.** They were
  absent from `supabase/config.toml` and so relied on the CLI's default of
  `true`, which happens to be right (the browser sends the anon key) but was
  nowhere written down. Now explicit.
  ⚠️ **A `config.toml` change redeploys EVERY function**, because `verify_jwt`
  lives in that file and a stale toggle is the silent-401 the job exists to
  prevent. That is deliberate, and it is why these three lines were kept out
  of the v13.30 PR: merging CI automation should not redeploy 21 functions as
  a side effect. Expect a full redeploy when this merges — that is the point,
  and it is also a free end-to-end test of the pipeline.
- **v13.30 — the poller and the edge functions deploy themselves now.**
  Built on top of the CI-gated workflow from the December security review
  rather than replacing it; `verify` and the atomic release swap are
  untouched.
  - **Poller**: a step at the end of the existing `deploy` job, reusing its
    pinned-host-key SSH config (so the host-key pinning stays in ONE place —
    duplicating it is how security config drifts). Runs *after* the site
    switch so a poller problem cannot keep the frontend from going live, then
    **py_compiles the script on the VPS in the venv cron actually uses**. A
    broken poller otherwise dies into a cron log nobody reads and email
    ingestion just stops.
    ⚠️ The `deploy` job now does an `actions/checkout` as well, because it
    previously only downloaded the `dist` artifact and had no `scripts/`.
    `dist/` still comes from the artifact — there is still no second build.
  - **Edge functions**: new `edge-functions` job, same `needs: verify` +
    push-to-main gate. Deploys only the functions whose files changed
    (`HEAD^..HEAD`; on a merge commit that is exactly what the merge brought
    in). A change to `supabase/config.toml` redeploys **all** of them on
    purpose — that file carries `verify_jwt`, and a stale toggle is the
    silent-401 this job exists to end.
    ⚠️ **INERT until `SUPABASE_ACCESS_TOKEN` is added to repo secrets.** It
    logs a `::warning::` and skips, so merging it could not break the deploy
    that already worked. Project ref `bkxccrbfjoqtxbtekrgw` is hardcoded — not
    a secret, it ships in the frontend bundle.
  - **Uses `npx --yes supabase@3`, not `supabase/setup-cli`.** A third-party
    action sitting in the path of a deploy token is a supply-chain surface;
    npm is a trust boundary this repo already depends on for everything else.
  - **Once the token exists, `supabase/config.toml` stops being decorative.**
    The CLI reads `verify_jwt` from it, so the repo decides a function's JWT
    setting instead of whether somebody remembered a dashboard toggle.
  - `tests/deployWorkflow.test.ts` (6 assertions) fails the build if the
    poller stops being deployed or compile-checked, if the venv check is
    swapped for system python3, if either job loses its `needs: verify` /
    main gate, if the pinned host key requirement is dropped, or if a secret
    or step output is interpolated straight into a `run:` body instead of
    passed through `env:`.
  - **Manual trigger (`workflow_dispatch`, input `functions`)**: `all` or a
    space-separated list. Two reasons it exists. **Bootstrap** — the job
    deploys only what a push CHANGED, so anything already on main when the
    automation arrived has never been deployed by it; v13.28's five OCR
    functions are exactly that case, because #113 merged before #114.
    **Re-deploy** — after a failed run, a rotated secret, or a `verify_jwt`
    change you want a button, not an empty commit. A dispatch runs `verify`
    and the edge-function job only; it deliberately does NOT re-ship the
    frontend, which has its own verified artifact.
  - **Still NOT automated, deliberately**: SQL migrations. Applying DDL to
    production on every merge is a different risk class from redeploying an
    idempotent function. Its own decision, if it ever comes up.
- **🔴 v13.29 — main was RED and nothing had deployed since v13.27.** Found
  while checking why the v13.28 merge had not shipped. `npm audit --omit=dev
  --audit-level=high` (the CI step added by the December security review) was
  failing on three high-severity advisories published against PRODUCTION
  dependencies after that review:
  - `es-toolkit` <1.53.1 — `compat.template` compiles attacker-controlled
    options into executable source (GHSA-mc5p-3gj7-h877)
  - `papaparse` <5.7.1 — quadratic-time quoted-CSV parsing DoS
    (GHSA-2m3w-6mh6-8j3w)
  - `ws` 8.0.0–8.23.3 — four DoS advisories
  - `verify` failed, so the CI `deploy` job was SKIPPED for every merge in
    between.
  - ⚠️ **CORRECTION, owner-confirmed 2026-12-31: a skipped CI deploy does NOT
    mean production is stale on this project.** The owner also deploys by
    hand, and did. An earlier version of this entry claimed v13.28 "never
    reached production" — that was an inference from the red tick, and it was
    wrong. **CI status tells you whether the pipeline ran, not what is live.
    To find out what is live, check the footer version or ask — do not read
    it off a workflow badge in either direction.** This cuts both ways: a
    green run does not prove the edge functions are current either, since
    nothing deployed those automatically until v13.30.
  - All three fixes were in-range (`npm audit fix`), no majors:
    es-toolkit 1.45.1→1.54.0, papaparse 5.5.4→5.7.2, ws 8.23.1→8.23.4.
  - ⚠️ **`npm audit fix --omit=dev` PRUNES devDependencies from
    `node_modules`.** vite and typescript vanish and the next `npm run build`
    fails with `vite: not found`, which looks like the fix broke the repo. It
    did not — run `npm ci` afterwards.
  - papaparse was smoke-tested rather than trusted on semver, because the
    advisory fix changes quoted-field handling and `statementCsv.ts` depends
    on exactly that: quoted commas, escaped quotes, embedded newlines and
    blank-line skipping all still parse correctly on 5.7.2.
- **🔴 v13.28 — EVERY OCR model was being shut down on 2027-01-14. Migrated.**
  Owner asked for a cost review. Cost turned out not to be the problem; the
  shutdown date was. Verified on OpenAI's deprecations page 2026-12-31:
  `gpt-4o` and `gpt-4o-mini` (the only two models this app used, primary and
  fallback, across all five OCR functions) are **Deprecated, shutdown
  2027-01-14, recommended replacement `gpt-6-luna`**.
  - **How it would have failed matters.** In-app scans return a visible
    `502 All models failed`. But `inbound-email` swallows a model error and
    writes `prefilled = {}`, so emailed receipts would have produced blank
    forms with one log line — the same silent shape as the v13.9 bug that hid
    for a month.
  - **Models now come from env**, `OPENAI_MODEL_PRIMARY` /
    `OPENAI_MODEL_FALLBACK`, in all five functions. The next swap is a secret
    change, not five hand-pasted edge functions. Defaults:
    **`gpt-6-luna`** primary, **`gpt-5.6-luna`** fallback.
  - **Why that pair.** `gpt-6-luna` is OpenAI's named replacement and the
    cheapest option ($0.10/$0.50 per 1M). ⚠️ **But the vision guide documents
    image tokenization for `gpt-6-astra`, NOT `gpt-6-luna`** — its per-image
    cost is inferred from the family's 1.2x patch multiplier, not confirmed.
    `gpt-5.6-luna` IS fully documented (patch-based, 1.2x, $0.20/$1.20) and
    sits behind it, so a vision surprise on the primary is caught by the
    retry rather than by a user.
  - **`inbound-email` had no fallback at all** — four hardcoded single-shot
    calls. They now share a `callChat()` helper that tries primary then
    fallback. Without this the rationale above did not hold on the busiest
    path. The retry only fires on failure, so the happy path still costs one
    request.
  - **The cost finding worth remembering: `gpt-4o-mini` was never cheap for
    images.** It billed them at 2833 base + 5667/tile — **33x** `gpt-4o`'s
    85 + 170. On the 10-page `detail:"high"` statement path that made the two
    models cost the SAME (~$0.040 each), so the "cheap primary, pricey
    fallback" mental model was simply wrong there. Measured per document on
    the old models: receipt $0.00055, statement $0.0395 — one statement cost
    as much as 73 receipts. New models: ~5x cheaper per statement on
    `gpt-5.6-luna`, ~11x on `gpt-6-luna`.
  - Also true and easy to get wrong: at `detail:"low"` the image cost is a
    FLAT token count regardless of dimensions, so compressing receipt images
    further saved nothing on the old models. On the new patch-based models
    dimensions do matter a little.
  - `tests/modelSelection.test.ts` (4 assertions) fails the build if any
    shut-down model name returns, if a function stops reading the env var, if
    the five defaults drift apart, or if a call site hardcodes a model again.
  - **Chat Completions + `image_url` still works** on the gpt-6 models, so
    this was a model-string swap, not an API rewrite.
  - ✅ **DEPLOYED 2026-12-31**, ahead of the 2027-01-14 shutdown. All five
    functions published and serving the v13.30 code, JWT settings correct on
    each, no errors in the logs. Owner-confirmed.
  - ⏳ **Deployed but NEVER EXERCISED.** No receipt, email or WhatsApp message
    has gone through them, so not one of these models has actually been
    invoked in production yet. **The remaining unknown is narrow and specific:
    whether `gpt-6-luna` accepts images at all.** OpenAI names it as the
    replacement for `gpt-4o-mini` (a vision model) and prices it as
    multimodal, but its image tokenization is absent from the vision guide —
    which documents `gpt-6-astra` instead. That gap is exactly why
    `gpt-5.6-luna`, which IS fully documented, sits in the fallback slot.
  - **How to read the first real scan.** If the primary cannot do images, the
    retry loop swallows it and the user sees nothing wrong — correct
    behaviour, but it hides the answer. The tell is in the function logs: an
    `ocr-failed` line naming `gpt-6-luna` followed by a success means the
    fallback carried it. If you see that on every scan, set
    `OPENAI_MODEL_PRIMARY=gpt-5.6-luna` as an edge secret and stop paying the
    wasted first call — **no redeploy needed, that is what the env var is
    for.** A clean log with no `ocr-failed` line means the primary works and
    the cheaper model is earning its keep.
- **v13.27 — `inbound-email` must have Verify JWT OFF.** It had been on, so
  the gateway 401'd every poller handoff (the poller sends the shared
  `INBOUND_EMAIL_SECRET`, not a JWT) from Nov 21 until Dec 7 2026: no
  forwarded mail arrived. Nothing was lost — the poller only marks mail seen
  on acceptance, so the backlog delivers on the next run. Now pinned in
  `supabase/config.toml`. If a redeploy ever brings 401s back, check this
  toggle first, then that `/opt/ledgerx/env` and the Supabase secret match.
- **v13.26 — `TRUSTED_AUTHSERV_ID` accepts a domain suffix.** Hostinger stamps
  each message with whichever inbound node took it (`fr-int-smtpin31.hostinger.io`,
  `de-fra-smtpin3.hostinger.io`, … — 9 different ids on the last 10 messages),
  so an exact name rejected most mail. **Set `TRUSTED_AUTHSERV_ID=.hostinger.io`.**
  A leading dot means "any host under this domain"; exact names still work.
  This gate only affects the admin email-a-statement route — ordinary
  forwarded receipts/invoices never needed it. The poller's credentials live
  in `/opt/ledgerx/env`, loaded by root's crontab (`*/5`, venv python).
- **v13.25 — December 2026 security & performance review** (team doc
  "LedgerX Engineering Review", rev v13.24). Branch
  `claude/laughing-einstein-ghf6fi`. Everything below is tested locally; the
  live Supabase project was NOT reachable from the session, so nothing has
  been applied to production yet.
  - **Deploy order matters** (the new functions reject the old frontend):
    1. Apply migrations `20261206000000` (RLS/storage/OCR quota),
       `20261206000100` (sender verification + atomic statement confirm),
       `20261206000200` (reconciliation candidate trim).
    2. Deploy the frontend (sends the user's JWT to OCR functions; old
       functions accept that too).
    3. Deploy edge functions: `extract-receipt`, `extract-invoice`,
       `extract-statement`, `inbound-email`, `statement-email`,
       `email-command`, `send-household-activity`, `admin-create-user`,
       `admin-delete-user`, `admin-change-password`, and the NEW
       `sender-email-verification` (verify_jwt on). **Delete
       `delete-lori-users`** in the dashboard.
    4. Set the `TRUSTED_AUTHSERV_ID` function secret to `.hostinger.io` (see
       v13.26). Unset = emailed statements are refused (fails closed);
       ordinary receipt forwarding is unaffected.
    5. Copy `scripts/poll_email_inbox.py` to `/opt/ledgerx` and restart it.
  - **Deploy hardening (owner, on the server / GitHub):**
    - Add secret `VPS_HOST_KEY` = output of `ssh-keyscan -t ed25519
      72.62.174.193`, checked against `/etc/ssh/ssh_host_ed25519_key.pub` on
      the box. **CI refuses to deploy until it exists.**
    - Recommended: create a `deploy` user that owns only
      `/var/www/ledger-releases` and the site symlink, put the CI key in its
      `authorized_keys`, set secret `VPS_DEPLOY_USER=deploy`, then remove
      the key from root.
    - Atomic releases: `mkdir -p /var/www/ledger-releases && mv
      /var/www/ledger.90ten.life /var/www/ledger-releases/00000000-initial &&
      ln -s /var/www/ledger-releases/00000000-initial /var/www/ledger.90ten.life`
      (nginx follows the symlink as-is). Until then CI deploys in place with a
      warning. Rollback = `ln -sfn <older release> ….next && mv -T ….next
      /var/www/ledger.90ten.life`.
  - **CI** (`.github/workflows/deploy.yml`) now runs on every PR: typecheck,
    lint (errors only), `npm test`, `npm audit --omit=dev --audit-level=high`,
    `npm run test:db` (replays all migrations into Postgres and runs
    `supabase/tests/*_tests.sql`), build, `npm run check:bundle` (login
    bootstrap ≤160 kB gzip, no PDF/chart code). Deploy ships that exact build.
  - **Sender verification**: addresses route mail only once `verified_at`
    is set (code emailed by `sender-email-verification`, confirmed via the
    `confirm_sender_email` RPC). Pre-existing addresses owned by exactly one
    account were grandfathered (`verified_via='grandfathered'`); addresses
    two accounts shared were left unverified on purpose.
  - **Statement confirm** is now `promote_statement_email_draft` (one
    transaction, idempotent via `credit_card_statements.source_draft_id`,
    stale replies rejected via `statement_email_drafts.revision`). Kept email
    `confirm` rather than moving it in-app: the `[LX-…]` token only reaches
    the real mailbox, plus verified sender + DMARC/DKIM + atomic RPC.
  - **Bundle**: login bootstrap 495 → 119 kB gzip. pt-BR dictionary,
    release-note archive, Help (both READMEs) and jsPDF/recharts deps are
    lazy chunks. `vite.config.ts` manualChunks pins Vite's preload helper to
    `vendor` — without it Rollup parks it in vendor-pdf and every chunk
    imports the PDF engine. **Bump `LATEST_RELEASE_ID` in
    `releaseNotesMeta.ts` with every release note.**
  - **Lists**: no OCR `transcript` in list queries; `EditExpense` fetches it
    by id and omits it from the save until loaded (so Save can't wipe it).
    Keyset paging was NOT done: charts, totals, search and exports all
    compute from the full in-memory list, so paging needs server-side
    aggregates first — a separate project. Paging indexes are in place.
  - **Not done, needs an owner decision**: the anon RPCs
    `get_user_email_by_username` / `get_real_email_by_username` used by
    login still let anyone map a username to the real email.
    `update-user-email` sets the auth email without verifying it.
- **v13.24 — email a credit-card statement, review it by reply, then confirm.**
  Owner asked to start a statement by emailing it in, get the extraction back,
  edit it, and send a final version to be reconciled.
  - **Kickoff**: subject starts `statement` (or `stmt` / `extrato`), statement
    attached, body carries `card:` / `period:` / `households:`. The card can
    also ride in the subject (`statement Chase Ink ...1234`).
  - **Threading is a token in the SUBJECT**, `[LX-XXXXXX]`, not
    In-Reply-To/References — **the IMAP poller does not forward those
    headers**, and a subject token also survives a forward or a fresh compose.
    Do not "improve" this to header threading without changing the poller too.
  - **Reply grammar**: `card:` / `period:` / `households:`, `N: date | desc |
    amount` to fix a line, `drop N, M`, `add: date | desc | amount`,
    `confirm`, `cancel`. pt-BR aliases throughout. Line numbers resolve
    against the numbering the admin was *shown*, so `drop 7, 9` cannot shift
    under an earlier edit in the same reply.
  - WARNING: **`stripQuotedReply` is load-bearing, not politeness.** The draft
    table we email out parses as edit commands, so without cutting the quoted
    original every reply would reapply its own output — and a `confirm` in the
    quoted instructions would fire on a reply that never said it. Tested.
  - **A draft is deliberately NOT a `credit_card_statements` row.** Parking
    unreviewed OCR there would put it in matching candidates and the
    household-scoped views before a human agreed any of it is right.
    `statement_email_drafts` (migration `20261116000000`) holds it; confirming
    promotes it. Drafts expire after 14 days.
  - **`uploaded_by` must be set explicitly on confirm** — the column default
    and the `statements_set_uploaded_by` trigger both read `auth.uid()`, which
    is NULL under the service role, and the column is NOT NULL.
  - **Admin gate lives in `inbound-email`**, before routing, so a contractor
    forwarding a vendor's "Statement of account" is still processed as an
    ordinary receipt instead of being hijacked by a first-word match.
  - WARNING: **VPS poller change required — statements are multi-page.**
    `rasterize_pdf_first_page` became `rasterize_pdf_pages(max_pages)`; the
    receipt path still asks for 1, statement subjects ask for 10.
    **Without the new script on the VPS, OCR silently sees page 1 only** and
    produces a statement missing most of its charges — which looks exactly
    like a successful extraction. Copy `scripts/poll_email_inbox.py` to
    `/opt/ledgerx/` (see the v13.9 steps for the venv caveat).
  - Known rough edge, accepted: an **admin** forwarding "Statement of work
    from Acme" starts a statement draft. The reply makes it obvious and
    `cancel` discards it.
  - 17 new parsing assertions in `tests/statementEmail.test.ts` (47 total).
    They caught a real bug pre-merge: the CSV header matcher was anchored
    (`^date`), so "Posting Date" read as *no header at all*.
- **v13.23 — mobile: modal actions were unreachable.** A phone user opened
  **Edit invoice**, could not scroll to Cancel/Confirm, and had to close the
  browser to escape.
  - **Root cause, and it is a CSS trap worth internalising:** a `fixed inset-0`
    overlay with `items-center` and no scroll affordance. When the panel is
    taller than the viewport, centring overflows it off **both** edges at once,
    and nothing can scroll — not the panel (no overflow), not the overlay (no
    overflow), not the page behind (it is `fixed`). The buttons are unreachable
    by construction. **`items-center` alone on a fixed overlay is the bug.**
  - Measured in Chromium: the Edit invoice panel is **791px**. Confirm sat at
    y=667 on an iPhone SE (667px) and y=654 on a 640px Android — off-screen and
    unreachable after scrolling. It passed on a bare 844px iPhone 12 viewport,
    which is why it went unnoticed; with Safari's chrome eating ~140px a real
    iPhone 12 is ~700px and also fails.
  - **Two correct patterns, both now in use.** Long forms:
    `max-h-[90vh] flex flex-col` with a `flex-1 min-h-0 overflow-y-auto` body
    and a pinned footer — **`min-h-0` is load-bearing**, a flex child will not
    shrink below its content height without it and the overflow never engages.
    Short/medium dialogs: overlay `items-start ... overflow-y-auto` + panel
    `my-auto`, which stays centred while it fits and scrolls once it does not.
  - Swept all **44** overlays; every one now has a cap or a scroll region.
    Restructured both `AdminInvoices` modals, added the overlay pattern to
    `AdminAnalytics`, `ManageUsers` (×2), `ManageVendors`, `WalkthroughModal`,
    and capped `LoginWhatsNewModal` — that last one had a `max-h-[60vh]` on its
    cards but header+footer outside the cap, so "Got it!" could still be pushed
    off a short screen. `TaxCenter` was already correct (`h-[92vh]` + internal
    scroll). Also wrapped 5 report tables in `overflow-x-auto` and enlarged 11
    modal close buttons from ~28px to ~40px.
  - ⚠️ **JSX gotcha hit twice while doing this**: adding a `{/* comment */}` as a
    sibling immediately before a modal's root inside `{cond && ( ... )}` or a
    ternary branch makes two children and fails to compile. Put the comment
    *inside* the element, or omit it.
  - **Deliberately NOT done — do not "fix" this later without asking.** Inputs
    stay at `text-sm` (14px), so iOS Safari still auto-zooms on focus. Raising
    every field to 16px would stop that but changes text density in every form
    in the app; the owner judged that too visible. Dense inline row actions
    (`ExpenseList`, `StatementUpload`, `Reports`, `EmailInboxPanel`) also keep
    their small tap targets, since enlarging them reflows list rows.
  - **Overlays are hand-rolled and copy-pasted — that is how this spread.** The
    owner chose patching in place over extracting a shared `<Modal>`, accepting
    that a future hand-rolled modal can reintroduce it. Copy one of the two
    patterns above rather than inventing a third.
- **v13.22 — admins can edit an invoice's payment method.** Owner's report:
  admins were typing payment instructions into the contractor's own
  `description` ("Please Zelle payment to 412-585-3852") because there was
  nowhere else to put them.
  - **The columns and an RPC already existed** (`payment_method`,
    `payment_method_note`, since v12.1 / `20260716000000`). The only writer was
    `admin_update_invoice_status`, and only on the `paid` transition — so the
    method could not be set on a pending invoice, nor corrected afterwards,
    since the mark-paid modal is a one-shot the UI never reopens. **This was a
    missing-UI problem, not a schema one.** Worth checking for that shape
    before writing a migration.
  - Migration `20260812000000` extends `admin_update_invoice_details` with
    `p_payment_method` / `p_payment_method_note` / `p_set_payment_method`.
    The sentinel matters: NULL means "Not recorded", which is a real value, so
    without it the RPC can't tell "clear this" from "leave alone". Clearing the
    method clears the note server-side, so a stale detail line can't outlive it.
    ⚠️ **Adding params changes a function's identity — the 10-arg version is
    DROPped first.** Same trick v12.1 used.
  - The note now applies to **any** method, not just `other`. It was previously
    stored for `other` alone and rendered nowhere else, so a Zelle handle
    recorded against a named method was silently invisible. Detail view shows
    `Method · note` now.
  - **`is_admin()` gate unchanged** — full admins only, same as every other
    field in that modal. Household admins still can't edit invoices at all.
    Extending that is a separate permissions decision, not implied by this ask.
  - Removed the now-orphaned `adminInvoices.paymentMethodOtherPlaceholder` key
    from both locales.
- **v13.21 — the real cause of receipts landing in 2023. v13.20 was treating a
  symptom.** @onion submitted a receipt on 2026-08-12 that stored a 2023 date,
  two days after v13.20 shipped and deployed successfully. Three independent
  defects, each sufficient on its own:
  1. **The prompts never said what year it is.** The receipt printed
     `AuthTime 08/12/26` — a **two-digit year**. There was no "2026" on the page
     to misread as "2023"; the model had to *expand* `26` and was given no
     anchor. `extract-receipt` had carried one for a while; the four prompts in
     `inbound-email` never did, and `extract-invoice` had none either. **This is
     the root cause, and it invalidates v13.20's stated premise** ("gpt-4o-mini
     misreads the digit 6 as 3"). A digit-substitution rule keyed to the literal
     year 2023 cannot cover a guess that can equally produce 2024 or 2025.
     Fixed by `dateRule()` in `inbound-email` and `buildPrompt(todayIso)` in
     `extract-invoice`; guarded by `tests/promptAnchor.test.ts`.
  2. **The repair was gated to expenses.** `inbound-email` ran the year fix
     inside `if (kind === "expense" && …)`. `detectKind()` labels anything whose
     subject or filename contains `invoice`/`bill`/`factura`/`fatura` an
     invoice — and this receipt printed **"Invoice 86525"**. Retailer receipts
     do that constantly, so a large share of forwarded RECEIPTS took the invoice
     branch and got **no year repair at all**. Both kinds are repaired now.
  3. **The future guard preserved the bug it sat beside.** `ocrYearFix.ts`
     returned the ORIGINAL 2023 date when the 2026 rewrite would land in the
     future. With today = Aug 12, every 2023 date from **Aug 13 to Dec 31** —
     about 40% of the calendar — was silently left in 2023. It now walks back
     to the most recent non-future year (2025, then 2024).
  - Also fixed: the email-inbox → form path applied **no** client-side repair
    (`Dashboard.tsx`, `AdminEmailInbox.tsx` copied `prefilled.*` verbatim), so
    it depended entirely on a hand-pasted edge function. `forceOcrYear` now runs
    there too, which means this fix ships with a **frontend deploy** — the
    dashboard paste is belt-and-braces, not a prerequisite.
  - **Scope deliberately unchanged**: only 2023 triggers a rewrite. Widening it
    to 2024/2025 would start moving legitimately old receipts, which the
    reconciliation feature exists to process, and the owner only ever signed off
    on 2023. The prompt anchor is what should make the trigger redundant.
- **🧪 The project now has tests — `npm test`.** There were none. No framework
  was added: `tests/harness.ts` is ~30 lines and `scripts/run-tests.mjs` bundles
  with the esbuild Vite already ships. 30 assertions covering the year matrix
  (including the Aug 13–Dec 31 dead zone and Feb 29), a **differential check
  that extracts `forceMisreadYear` from all five edge functions and diffs it
  against the client** — so "keep in sync" is enforced, not just commented —
  and prompt-anchor guards that fail if a date prompt loses its `today`.
  It caught real drift on first run. Swap in vitest if it outgrows this; the
  `test(name, fn)` shape matches.
- **🚨 The deploy workflow was silently broken — fixed.** Run `841b40d` shows
  `npm run build` succeeding and then `ssh-keyscan -H 72.62.174.193` exiting 1
  under `bash -e`, aborting the job **after** the build, so the rsync never ran
  and production stayed on the previous bundle. Nothing announced it but the
  Actions tab. `ssh-keyscan` is now best-effort (the rsync already passes
  `StrictHostKeyChecking=no`, so it was never required) and the rsync retries
  three times before failing loudly. **Always confirm a deploy landed — green
  Actions run AND the footer version — before believing a fix is live.**
- **v13.20 — OCR dates read as 2023 are forced to 2026.** Owner's explicit call:
  gpt-4o-mini misreads the "6" in 2026 as "3" persistently, and neither existing
  defence catches it (extract-receipt's clamp only moves *future* dates;
  `statementDateRepair` needs a billing period). They accepted that genuinely
  2023-dated documents will be mis-filed rather than keep losing current ones.
  - Canonical implementation: **`src/lib/ocrYearFix.ts`** (`forceOcrYear`).
    Hand-mirrored into **five** Deno edge functions, which can't import from
    `src/`: `extract-receipt`, `extract-invoice`, `extract-statement`,
    `inbound-email`, `whatsapp-inbound`. Each copy carries a "keep in sync"
    banner — and the sync is actually **tested**, not just asserted in a
    comment: a differential harness extracts each copy from source, runs it,
    and diffs it against the client version across a 17-date matrix.
  - Two deliberate carve-outs, both load-bearing:
    **(a)** a rewrite that would land in the future is refused (invoice
    `due_date` opts out via `allowFuture`, since those are legitimately ahead);
    **(b)** `extract-statement` / `statementScanner` skip the rule entirely when
    the uploader's billing period is itself in 2023 — human-entered ground truth
    beats a blanket digit rule, and otherwise `repairLineItemYears` would just
    drag every line back.
  - Client *and* server both apply it. That's intentional given edge functions
    deploy by hand: the frontend rsync makes the fix live immediately, and the
    function is idempotent so double-application is a no-op.
  - **Deployment status**: `inbound-email` pasted + verified live 2026-08-10 —
    the only *functionally required* one, because emailed receipts get no
    client-side re-scan (`AddExpense.tsx` calls `handleScanReceipt` only when
    `initialData?.expense_date` is falsy, and a *wrong* date still counts as
    a date). The three `extract-*` copies are belt-and-braces: `ocrYearFix.ts`
    already corrects their output before it reaches any form, so they change
    no behaviour today and are safe to paste whenever. `whatsapp-inbound`
    isn't deployed at all yet.
  - ⚠️ **This is hardcoded and time-limited.** Both years are literals. In 2027
    it will rewrite genuine 2023 dates while doing nothing for misread 2027s.
    Revisit — bump `OCR_CORRECTED_YEAR` or delete the module.
- **v13.19 — WhatsApp: preparing the long-stalled v12.2 deployment.** The owner
  asked to "add WhatsApp as a communication channel". **It was already built and
  merged** — four commits on 2026-07-06, all ancestors of `origin/main`, verified
  with `git merge-base --is-ancestor`. Nothing needed rebuilding. What v13.19
  adds is the three things that were genuinely missing or wrong:
  1. **The migration header told you to do something that fails.** It said to run
     `ALTER DATABASE postgres SET app.*`, which 403s on hosted Supabase. Worse,
     the cron `DO` block reads those GUCs and, when unset, `RAISE NOTICE`s and
     returns — so the migration reports success while the drain is never created
     and `whatsapp_outbox` fills forever with no error anywhere. The header now
     documents the session-`SET` workaround, and all three skip paths RAISE
     **WARNING** with the consequence spelled out.
  2. **A delivery log** inside the existing per-user WhatsApp modal in
     `ManageUsers.tsx` — `whatsapp_outbox` had an admin SELECT policy and no UI,
     so "why didn't that arrive?" needed the SQL editor. Deliberately **not** a
     new nav destination: v13.16–v13.18 just cut the sidebar 12 → 9.
     `skipped` (amber) vs `failed` (red) is the whole point — the first is the
     expected 24h-window outcome, not a fault.
  3. **The 72h sandbox re-join** is now in both READMEs. It expires silently.
  Also: `whatsapp_outbox` added to `database.types.ts`; new
  `supabase/tests/whatsapp_{harness,tests}.sql` (12 assertion blocks, all passing
  on local PG16, including a pin on the silent-skip cron path).
  **Still not deployed** — see the pending-manual-steps block below. The owner
  confirmed a verified Twilio account but no sender configured yet, so the first
  move is establishing sandbox vs production in the Twilio console.
- **✅ v13.16, v13.17 AND v13.18 ARE ALL MERGED AND DEPLOYED.** `main` reads
  `v13.18`. PR #100 carried v13.16 + v13.17; PR #101 carried v13.18 (it was
  pushed after #100 merged, so it needed its own PR — a merged PR can't track
  new work, and the branch was restarted from `origin/main` with the v13.18
  commit rebased on top rather than stacked on merged history). Both
  `deploy.yml` runs completed **success** — `e8a5490` and `7e58ad4`. Nothing
  from this session is outstanding.
  **Lesson worth keeping**: a PR merged mid-session captures only what was
  pushed at that moment. Always re-check `git log origin/main..HEAD` after
  someone merges rather than assuming the PR took everything.
- **v13.18 — frontend only, no SQL.** `ReportsHub.tsx` collapses Analytics /
  Reports / Activity / Estimate Report into one tabbed destination; the
  full-admin sidebar goes **12 → 9** and the household-admin sidebar **8 → 5**.
  This was the item the UX audit had deferred pending sign-off; the owner
  approved it. **The four components were not rewritten** — each now renders
  bare (no overlay, no header, no close button) when `onClose` is omitted,
  which is the convention `AdminAnalytics` already used. If you touch any of
  them, keep that branch working or the hub renders a modal inside a modal.
  The home Insights tiles deliberately keep their four names and each opens
  the hub on its own tab, so tile navigation is unchanged — that's what made
  the relocation safe. `reportsTab` state in `AdminLayout` is
  `ReportsTab | 'remember' | null`: `'remember'` is the generic sidebar entry
  (restores your last tab), a tab name is a tile (forces that tab).
- **✅ v13.17's SQL IS APPLIED AND CONFIRMED LIVE.**
  `supabase/migrations/20260803000000_estimate_completion_and_links.sql` was
  run by the owner in the Supabase SQL editor. Verified by:
  `pg_get_constraintdef` on `estimates_status_check` returning
  `CHECK ((status = ANY (ARRAY['open','accepted','rejected','completed'])))`;
  a `pg_proc` count over `link_estimate_item` / `unlink_estimate_item` /
  `list_estimate_links` / `list_estimate_link_candidates` returning `4`;
  `estimate_links` present in `information_schema.tables`; and
  `estimates.amount` present in `information_schema.columns`.
  **Note the safe ordering used here**: the migration is purely additive (a
  new status value, a new table, two new nullable columns), so applying it
  while production still ran v13.15 broke nothing — no deployed code read any
  of it. Keep that ordering for future additive migrations.
- **v13.17 in one paragraph**: estimates gained a fourth status `completed`
  (Mark Complete, full-admin only, offered only from `accepted`), a nullable
  `amount`/`currency`, and `estimate_links` — the **first** relationship
  between estimates and actual spend. One estimate takes many receipts and/or
  invoices; **partial unique indexes on `expense_id` and `invoice_id` are what
  guarantee** a receipt belongs to at most one estimate, so the matched total
  can't double-count. RLS follows the reconciliation convention: SELECT for
  `is_admin()`, **no client INSERT/UPDATE/DELETE policy at all** — mutation is
  RPC-only. **Do not reuse `scoreCandidate` from `lib/statementMatching.ts`
  here**: it hard-gates on the amount matching within $0.50, so a $5,000 quote
  satisfied by an invoice plus several small receipts would score every
  candidate `null`. The picker is unranked by design. Verified with **13
  SQL assertion blocks** (`supabase/tests/estimate_{harness,tests}.sql`,
  incl. double-link rejection, cascade behaviour, and every RPC refusing a
  non-admin), plus **23 browser assertions** on the quoted-vs-actual
  arithmetic (over / under / exact / no-quote / nothing-linked) and
  **13 more** on the button hierarchy.
- **Also in v13.17 (frontend only)**: the household-admin quick-action row's
  solid button now tracks `activeView` (`PRIMARY_ACTION_FOR_VIEW` in
  `AdminLayout.tsx`) — Invoices promotes Submit Invoice, Estimates promotes
  Submit Estimate. Users were clicking the always-green Add Transaction while
  reviewing invoices and believing they'd uploaded one. Add Transaction's icon
  went `Plus` → `ReceiptText` (not plain `Receipt` — that already means the
  Transactions nav item in the same file).
- **v13.16 (UX feedback round) — frontend only, NO SQL, NO edge function.**
  Merging to `main` auto-deploys via `.github/workflows/deploy.yml`; there is
  nothing to run by hand for that part. Three owner-reported issues:
  1. **One delete control app-wide.** New
     `src/components/shared/DeleteButton.tsx` (variants `icon` / `pill` /
     `prominent`) replaces three separate conventions: a two-tap confirm
     copy-pasted inline into 3 files, **7** `window.confirm()` popups, and
     6 controls that deleted a row on a single unconfirmed tap. Zero
     `window.confirm(` left in `src/`. The reported "tiny X on messages" was
     `EmailInboxPanel.tsx` — a 28px grey X in the card header corner with no
     confirm; now a 40px red `Trash2` "Discard" beside Review. **Notification
     dismissal deliberately stays instant** (discards a pointer, not the
     record) — don't "fix" it. Modal-close X's, cancel-inline-edit X's,
     clear-filter X and the 5 staging-array image X's are intentionally NOT
     converted: nothing persisted is destroyed, so a confirm is noise.
  2. **Transactions is one screen now.** `ExpenseList` gained
     `allowOwnFilter`; `AdminLayout` drops `ownSubmissionsOnly` and shows the
     whole household with a "Just mine" chip (persisted at
     `localStorage['ledgerx:txnOwnOnly']`). **Contractors/members must keep
     their own-only scoping at the *query* level** (`useExpenses(…,
     {ownOnly:true})` in `Dashboard.tsx`) — the chip is admin-shell only and
     must never be able to widen their view.
  3. **Subtitles checked against the queries that feed them** and corrected;
     `CollapsibleSection` gained a `subtitle` prop.
- **Two real bugs fixed in passing**: `useEmailInbox`'s `discard` **and**
  `accept` both ignored the returned error and dropped the row optimistically,
  so an RLS refusal looked like success until reload; and `ExpenseList`
  compared own-only `filteredExpenses.length` against household-wide
  `expenses.length`, producing "Showing 3 of 87 transactions" plus a wrong
  empty state. Both now derive from one `scopedExpenses`.
- **`.claude/UX-AUDIT.md` is the deliverable for the "too many options"
  complaint.** Only the unambiguous wins shipped. **The big one is deferred
  and needs the owner's yes**: merging Analytics + Reports + Activity +
  Estimate report into one tabbed hub (15 destinations → 12). Also recorded
  there: deleting the duplicated admin-home tiles looks like an easy win and
  **is not** — on mobile the sidebar is behind the hamburger, so those tiles
  are the primary navigation.
- **✅ v13.10 through v13.15 are ALL MERGED AND CONFIRMED DEPLOYED.** Footer at
  `https://ledger.90ten.life` confirmed reading `v13.15` by the owner directly.
  v13.10's Activity Report self-inclusion SQL confirmed live via
  `SELECT count(*) FROM pg_proc WHERE proname = 'list_team_activity' AND
  prosrc LIKE '%au.id = auth.uid()%';` returning `1`. v13.15's SQL (PR #98)
  confirmed applied via `SELECT line_number, label, description FROM
  schedule_e_lines ORDER BY line_number;` returning all 15 seeded rows, and a
  12-function `pg_proc` count check returning `12`. Poller script + deps on
  `/opt/ledgerx/` current as of v13.12/v13.13; no VPS/poller changes since.
- **v13.15 in one paragraph (SHIPPED — one manual step left, see below)**: two
  tax features, specced in `.claude/SPEC-tax-features.md` and built together.
  (1) **Schedule E classification.** Two dedicated tables — `schedule_e_lines`
  (seeded with the 15 IRS lines, fully editable: rename/reorder/hide/add) and
  `category_schedule_e_map` (category_id -> line_id). **`categories` is left
  completely untouched** — an early draft hung an enum column off it, which
  conflated the operational categories contractors pick with the tax lines
  they roll up to, and made the line list unchangeable without a migration.
  Map each category once on the new Mapping tab; every expense then
  classifies itself. Uncategorized expenses fall back through
  the existing `vendor_category_map` (vendor -> category -> line), so the
  auto-categorization the owner asked about is real and deterministic — no
  AI. A `capital_treatment` column on both `expenses` and
  `contractor_invoices` records repair-vs-improvement, surfaced through a
  review queue that only shows items at/above the de minimis threshold and
  pre-fills a *suggestion* (never auto-applies — the BRA test is a legal
  judgment). (2) **1099-NEC readiness.** Zero setup and zero contractor
  storage — see the follow-up note below. Computed purely from
  `contractor_invoices`; payment method decides reportability: card excluded
  (processor files a 1099-K), Zelle/check/ACH reportable, Venmo flagged
  ambiguous, null method reportable-but-warned. Corporations are exempt in
  law but the app never asks who's incorporated, so it **lists everyone over
  the threshold** and the accountant strikes the corporations. Output is a
  downloadable W-9 worksheet. Thresholds live in
  a `tax_settings` singleton, not code — the 1099 figure went $600 -> $2,000
  for payments after 2025-12-31 and is now inflation-indexed. Both features
  are **full-admin only**: `AdminLayout` gates on `isAdmin` and every RPC
  re-checks `is_admin()`. A leak was caught during the build — the nav item
  initially landed in `haNavItems` (household-admin) as well; removed.
  UI is one `TaxCenter` modal with four tabs sharing a tax-year selector
  (`src/components/admin/tax/`) — Schedule E, Capital review, 1099-NEC, and
  Mapping. **It is NOT in the main nav**: per the owner, it lives under a
  restored admin-only **Labs** nav group (the Labs *screen* was deleted in
  v13.5; this is a collapsible nav group mirroring "Manage", with the same
  violet Labs badge Auto Reconcile uses). Plus a passive year-round "$X YTD · 1099 likely" badge in
  `ManageUsers` (informational only). `ManageCategories` is byte-identical to
  main: all tax concerns live inside the Tax Center. **One real correctness fix worth remembering**:
  `contractor_invoices.paid_at` is `timestamptz`, so a naive
  `extract(year ...)` resolves in UTC and pushes an invoice settled at 8pm ET
  on Dec 31 into the next tax year — exactly when year-end settling
  clusters. `tax_year_of()` anchors it to America/New_York; change that one
  constant if the LLC's tax home moves. Verified: **68 SQL assertions** on
  local Postgres 16 (`supabase/tests/`, incl. the timezone boundary,
  config-driven thresholds, the absence of the whole profile apparatus, and
  all 12 RPCs refusing a non-admin), **28 unit assertions** on the
  suggestion/pivot logic, and **120 browser assertions** across desktop +
  mobile including the worksheet CSV contents. Migration re-run is idempotent
  and preserves data.
- **✅ Steps 1 and 2 for v13.15 are DONE.**
  1. **SQL** (`supabase/migrations/20260802000000_tax_schedule_e_and_1099.sql`)
     applied and verified live — see the two confirmation queries above.
  2. **Frontend rebuild** (`deploy-ledgerx`) done — footer confirmed `v13.15`.
  - **⚠️ One real bug hit during Step 1, already fixed and re-shipped**:
    first attempt failed with `ERROR 42501: Direct deletion from storage
    tables is not allowed` from Supabase's `storage.protect_delete()`
    trigger — the migration's upgrade-path teardown of an earlier draft's
    `tax-docs` bucket did a direct `DELETE`, which local Postgres allows
    (no such trigger) but real Supabase rejects, aborting the whole
    migration before `schedule_e_lines` was ever created. Fixed by wrapping
    both the policy drops and the bucket/object deletes in nested exception
    handlers — best-effort cleanup, `NOTICE` instead of a hard failure, safe
    no-op on a normal install since this bucket is never created by the
    shipped version. **Lesson for next time a migration touches
    `storage.*`**: the local test harness has no `protect_delete()` trigger,
    so this exact failure mode is invisible locally — verify storage DDL
    against a real Supabase project, or add the trigger to the harness,
    before calling storage-table teardown "tested."
  - **⚠️ Pending: Step 3 — first-use setup, not yet done as of this
    writing**: **Labs -> Tax Center -> Mapping** tab, pick a tax line for
    each category (listed with usage counts so the ones that matter come
    first). Until that's done the Schedule E tab shows everything as
    "unmapped" (by design — nothing is silently dropped). Nothing to do in
    Manage -> Categories; that screen is untouched by the tax features. The
    owner has NOT yet supplied their operational category list
    (`SELECT name FROM categories ORDER BY name;`), so the mapping still
    needs to be done by hand in the UI, category by category — offered to
    pre-seed it once that list is in hand, not done yet.
  - **The 15 Schedule E lines are seeded with the owner's own wording**,
    supplied directly: official line numbers 5-19, labels like
    "Auto & Travel" / "Legal & Professional Fees" (not generic IRS phrasing),
    and a one-line description each — confirmed live via the query above.
  - **Owner decisions (two rounds of narrowing) on the 1099 side, already
    applied**: first "no SSN/TIN in my system" — killed the W-9 upload,
    since a signed W-9 has the TIN printed on it. Then "still too much
    friction, just let me make those assumptions and output a W-9
    worksheet for my accountant" — killed the profile table outright.
    **There is no `contractor_tax_profiles` table, no `tax_entity_type`
    enum, no write path, and no bucket.** The 1099 tab reads only
    `contractor_invoices` + `user_profiles.username`, states its
    assumptions instead of asking, and its deliverable is a downloadable
    W-9 worksheet: app-known columns pre-filled, W-9 columns blank for the
    accountant. Guarded by SQL assertions on the absence of every piece of
    that apparatus, plus a browser assertion that the tab renders **zero
    inputs/selects/textareas** — so data entry can't come back without
    failing a test.
  - No VPS/poller changes in this release.
- **v13.14 in one paragraph**: the user asked for filtering/sorting on the
  transaction list to be redesigned "world-class" and mobile-first, then
  discovered along the way that two real call sites
  (`Dashboard.tsx`'s contractor "My Receipts" and `AdminLayout.tsx`'s
  household-admin "My Transactions") had `hideFilters` hardcoded — meaning
  search/sort/filter didn't exist at all for those roles' own-submission
  views, not even the compact "Filter" chip. Fixed by removing the `hideFilters`
  prop from `ExpenseList.tsx` entirely (it had exactly one caller each, both
  now get the same toolbar everyone else does) and simplifying the dead
  conditionals that referenced it. On top of restoring parity, added: (1) a
  new **matched/unmatched filter** — only surfaces when
  `useLabsAccess().hasFlag('labs_cc_reconciliation')` is true, since
  regular members/contractors never have Labs households and would never see
  a meaningful matched/unmatched split; (2) **one-tap quick chips** (household
  + matched/unmatched) rendered inline above the results, so the common case
  never requires opening the full filter panel — the chip row fades its
  trailing edge via `mask-image`, but ONLY while it's actually overflowing
  (checked via `ResizeObserver` comparing `scrollWidth`/`clientWidth`), so a
  user with just 2 households never sees a permanently-clipped last chip; (3)
  the filter panel itself moved out of an inline `<div>` into a new
  `ExpenseFilterSheet.tsx` component, lazy-loaded, styled as a bottom sheet on
  phones / centered dialog on desktop — the exact same
  `items-end sm:items-center` + `rounded-t-2xl sm:rounded-2xl` convention
  `StatementHouseholdsModal.tsx` already established; (4) **"Show N more"
  pagination** — renders 20 rows at a time via a `visibleCount` state that
  resets on any filter/sort/search change but deliberately NOT on `expenses`
  itself changing, so a background poll/reload doesn't yank a scrolled-down
  user back to page 1. Zero new SQL, zero new RPCs — purely a frontend
  rework of `ExpenseList.tsx` plus the two call-site prop removals. **Tested
  without a live Supabase backend** (no `.env` in this container): built a
  temporary, git-ignored preview harness
  (`dev-preview.html` / `src/dev-preview-entry.tsx`, both deleted before
  commit) that mounted three real `<ExpenseList>` instances — admin/35-expense
  (pagination), contractor-own-submissions/1-household (verifying the
  previously-broken `hideFilters` view now works), household-admin-own/
  4-household — each wrapped in its own mocked `AuthContext.Provider` (which
  required briefly `export`-ing `AuthContext` from `AuthContext.tsx`, then
  reverting that export before commit — grep confirms it's back to
  unexported). Drove it with the globally-installed Playwright CLI
  (`/opt/node22/bin/playwright`, not a project dependency) at both a 1280×900
  desktop viewport and a 390×844 mobile viewport: search, sort, household
  chips, matched/unmatched chips, the bottom-sheet filter panel (open/close/
  "Show N results"), and "Show N more" pagination all verified working via
  screenshots; separately verified the chip fade-mask appears when chips
  genuinely overflow (4 households + 2 status chips at 390px) and does NOT
  appear when they fit (2 households, no Labs). Verified: typecheck, lint,
  and `npm run build` all clean; i18n key parity (1048/1048 en/pt-BR).
- **v13.13 in one paragraph**: two independent things, both requested live in
  the same session after v13.12 had already merged. (1) **Word-doc receipts now open
  in a preview instead of only downloading.** v13.12 fixed `.docx` receipts
  being silently dropped by extracting their text into `body_text` — but the
  user then asked why tapping the attachment in the inbox just downloads it
  instead of opening inline, the way a PDF does. No browser renders `.docx`
  inline, and the two real alternatives (Microsoft/Google's online embed
  viewers) would mean sending the receipt's signed URL to a third party —
  flagged to the user as a privacy tradeoff rather than silently built. Went
  with an in-house alternative instead: `poll_email_inbox.py` gained
  `docx_text_to_preview_pdf()`, which HTML-escapes the already-extracted text
  and renders it through the *same* `render_html_to_pdf()` (weasyprint)
  pipeline already used elsewhere in this file — no new dependency. The
  generated preview PDF is inserted into `attachments` immediately before the
  original `.docx` (which is never removed — an explicit constraint from an
  earlier round of this same bug report: "it NEEDS to be present as that's
  the actual receipt"). Zero frontend changes needed — `EmailInboxPanel.tsx`
  and `AddExpense.tsx` already open any `application/pdf` attachment inline
  via signed URL; the preview PDF just rides that existing path. Tested
  against the user's real uploaded `.docx` file (extraction, PDF generation,
  HTML-escaping of special characters, missing-weasyprint degradation,
  multiple-docx-attachments pairing) — all assertions passed, plus a manual
  round-trip check (extracted text back out of the generated PDF via PyMuPDF
  to visually confirm it matches the source). **No new VPS steps beyond what
  v13.12 already required** — weasyprint and python-docx are both already
  installed there; this only changes code in the same already-updated
  `poll_email_inbox.py` file, so it needs the same one `cp` to `/opt/ledgerx/`
  as v13.12's docx fix, nothing additional. (2) **Auto Reconcile restricted
  to full admins + marked Labs.** Live mid-session, the user pointed out Auto
  Reconcile "still needs work and we aren't there yet" and asked for it to
  move back into a Labs-style gate — it's had two real bugs this session
  alone (the original blank-screen root cause, and the currency-arg /
  raw-cast fixes in v13.10). The button in `StatementList.tsx` was previously
  shown to anyone who could reach the statement list at all (full admins AND
  household admins); now gated to `isAdmin` only, with a small violet "Labs"
  badge next to the label so it reads as explicitly experimental even to the
  admins who still see it. `CreditCardReconciliation.tsx` also bounces back
  to the list view if a non-admin somehow lands on the `autoReconcile` view
  state (defense in depth, mirrors the "never render blank" principle behind
  this session's error-boundary work). Deliberately NOT a new per-household
  `labs_*` flag — Auto Reconcile is a global cross-household sweep, not a
  per-property feature, so a role check is the more honest gate than
  inventing a flag that doesn't map onto what the tool actually does. Zero
  new SQL for either half of v13.13. Verified: typecheck/lint/build clean
  (same 15 pre-existing lint findings, none new), i18n key parity (1044/1044
  en/pt-BR), 15 assertions on the docx-preview path including the real user
  file.
- **⚠️ Real mistake worth flagging so it doesn't repeat**: after PR #91
  merged, two more commits (the candidate-pool exclusion fix and the .docx
  fix, both described below) got pushed to the SAME branch out of habit —
  but GitHub does not attach new commits to an already-merged/closed PR, so
  they sat unmerged with no PR open until the user asked "everything merged
  right?" and a direct check (`git log origin/main..branch`,
  `list_pull_requests` state=open) caught it. **Always re-verify merge state
  before assuming a push landed anywhere** — a branch name being "the
  designated branch" does not mean every push to it is inside an open PR.
  Those two fixes are now correctly their own version, v13.12, in a fresh PR.
- **✅ Manual steps for v13.10 + v13.11 + v13.12 + v13.13 — all confirmed
  done this session**: poller `cp` + venv pip installs on the VPS, and the
  v13.10 Activity Report SQL migration confirmed applied in production (see
  above). Historical detail on what each required is kept below for
  reference.
- **⚠️ Pending manual step for v13.14 (this session)**: **frontend rebuild
  only** — `deploy-ledgerx` (`npm ci && npm run build && rsync dist/ →
  /var/www/ledger.90ten.life/`). No SQL, no VPS poller changes — this release
  is 100% frontend (transaction-list filter/sort/pagination rework, see
  above). Confirm the footer shows `v13.14` after deploying.
- **v13.10 in one paragraph** (merged): three things landed in the same session. (1) A
  household admin ("onion") reported Auto Reconcile showing a totally blank
  screen even after a hard refresh — traced to **Step 4 of the v13.8 SQL
  rollout never actually being applied** (`list_unlinked_expenses()` and
  `list_open_statement_line_items()` didn't exist; confirmed via
  `SELECT proname FROM pg_proc WHERE proname IN (...)` returning 0 rows — that
  query is worth keeping as a general diagnostic for "new RPC branch returns
  nothing"). Also closed a real architectural gap while investigating: **there
  was no React error boundary anywhere in this app**, so any future
  render-time exception (including the classic stale-lazy-chunk-after-deploy
  failure) would blank the entire page with zero signal — added
  `src/components/ErrorBoundary.tsx`, wraps the root in `main.tsx`, and
  auto-reloads once on the specific "Failed to fetch dynamically imported
  module" error text. (2) New feature: `AddExpense.tsx` gained an inline
  "Possible card charge" panel (`StatementMatchPanel.tsx`) that live-scores
  against `list_open_statement_line_items()` while reviewing a forwarded
  receipt, **before** it's saved — selecting a candidate links it via the
  existing `match_statement_line_item` RPC right after the real save succeeds,
  deliberately NOT via `match_inbox_item_to_line_item` (that RPC builds the
  expense from `email_inbox.prefilled` server-side, which would silently
  discard any correction the user made to the form). Zero new SQL. (3) Bug
  fix: `list_team_activity` and `list_team_member_last_login` both had
  `au.id <> auth.uid()` in the household-admin branch — literally excluding
  the caller's own activity/name from their own report. Full admins never had
  this exclusion; it was an asymmetry, not an intentional rule. Fixed in
  `20260801000000_activity_report_self_inclusion.sql`.
- **v13.11 in one paragraph** (MERGED, PR #91): (1) Clicking an already-matched
  line item in `StatementReconcile.tsx` did nothing — `onClick` explicitly
  skipped `setSelectedId` for matched items (`if (!isMatched) ...`), so the
  right pane stayed on the static "select a line item" placeholder forever.
  Fixed by always setting selection, and adding a real "Matched receipt"
  detail branch (vendor/date/amount/household/submitter + signed-URL image +
  Undo) instead of falling through to the candidate-picker UI. (2) Added a
  circular match-percentage ring around each statement's icon in
  `StatementList.tsx` (gray/amber/emerald by completion) per user request —
  purely cosmetic, no new data needed. (3) An adversarial review pass on the
  whole bundle before merge caught three real bugs, all fixed in this same
  version: **(a)** `AddExpense.tsx`'s "keep adding" flow didn't clear
  `selectedLineItemId` in `resetForm()` — since `match_statement_line_item`
  has no already-matched guard, a second save in the same session could
  silently steal the first save's match and reassign it to the wrong expense,
  with zero error shown. **(b)** the statement-match RPC call in
  `saveExpense()` wasn't in its own try/catch, so a THROWN (not
  `.error`-shaped) rejection would propagate to the outer catch and report the
  whole save as failed even though the expense had already been inserted —
  risking a duplicate resubmission. Both are now isolated so a match-link
  failure can never undo or misreport an already-successful expense save.
  **(c)** `ErrorBoundary.tsx`'s reload-guard used `sessionStorage` directly
  with no protection against it throwing (private-browsing modes), AND once
  the auto-reload had fired once per tab session, ANY subsequent stale-chunk
  crash rendered `null` forever with no fallback — contradicting the
  component's own stated intent. Fixed with safe wrapper functions around
  `sessionStorage` and by keying the "suppress the fallback UI" decision off
  a local per-crash instance flag (reset on every mount) instead of the
  session-persistent guard, plus a 3-second safety-net timer in case
  `window.location.reload()` is silently blocked. Also hardened
  `AutoReconcile.tsx`'s `load()` to build all three RPC results into local
  variables and commit them with `setState` together at the end, so a
  mid-mapping throw can no longer leave `openItems`/`expenses`/`inboxRows` in
  a combination that never existed together on the server. Verified: 30+
  independent Postgres re-verification assertions on the v13.10
  activity-report migration (multi-household admins, admins removed from all
  households — no regressions), typecheck/lint/build clean, i18n parity.
- **v13.12 in one paragraph** (unmerged — new PR needed, see the mistake noted
  above): two fixes landed on the branch AFTER PR #91 had already merged, so
  they need their own version + PR. (1) Found live via a screenshot: a
  GoDaddy receipt already matched to one line item kept showing up as a
  selectable candidate for a completely different charge on the SAME
  statement — `claimedElsewhere` (the cross-statement exclusion) was
  deliberately scoped to exclude the current statement's own matches, and
  nothing else covered that case. Fixed by deriving `matchedOnThisStatement`
  from the already-loaded `lineItems` (no new query) and excluding it
  alongside `claimedElsewhere` in `combinedPool`. (2) Found live via a
  screenshot: a **.docx (Word) attachment forwarded as the actual receipt**
  (a contractor invoice) was silently dropped entirely — it matched no entry
  in `poll_email_inbox.py`'s `ALLOWED_TYPES`, so `attachments` ended up empty
  and the poller's own "no real attachment, render the HTML body to PDF"
  fallback fired on the WRAPPER email text ("Attached please find the
  receipt...") instead, producing a synthetic PDF of the cover note with none
  of the actual receipt content. Fixed by recognizing `.docx` (including when
  a client mislabels it as generic `application/octet-stream` — matched by
  extension as a fallback) and extracting its real text with `python-docx`
  (paragraphs + table cells, since a lot of invoice line-items/totals live in
  a table) directly into `body_text` — no OCR needed at all, since unlike a
  scanned receipt this content is already machine-readable. This also
  naturally prevents the wrong-PDF fallback from firing at all once the docx
  is a real, non-dropped attachment. Old binary `.doc` (not `.docx`) isn't
  handled — `python-docx` only reads the OOXML format. Two matching frontend
  fixes: `EmailInboxPanel.tsx`'s generic attachment tile was hardcoded to
  label everything "PDF"; now derives the label from the real extension.
  `AddExpense.tsx`'s inbox-attachment preview rendered ANYTHING that wasn't
  literally `application/pdf` as an `<img>` — a `.docx` would show a broken
  image icon; inverted to image-first (renders the generic file tile for
  anything non-image), and the auto-OCR-on-open call is now gated to
  image/PDF types only so a `.docx` never gets sent into a scan that can't
  read it. **Zero new SQL for any of v13.12.** Verified: typecheck/lint/build
  clean, i18n parity, plus 16 assertions on the docx extraction path (real
  generated .docx via python-docx, mislabeled content-type recognition,
  missing-dependency degradation, corrupt-file handling).
- **✅ v13.9 manual steps — ALL DONE as of 2026-08-10** (step 2 sat undone for
  ~2 weeks; see below). Verified in production with
  `SELECT prefilled FROM email_inbox ORDER BY received_at DESC LIMIT 1;`
  returning a populated `total_amount` (`{"vendor_name":"OpenRouter, Inc",
  "total_amount":11.45,"transaction_date":"2026-08-05",...}`) — the first
  non-empty `prefilled` since the bug landed. **Lesson: a "pending manual
  step" bullet is not a reminder anybody sees.** Step 1 (VPS) was done in the
  v13.10–v13.13 deploy session and step 2 (the edge function) was silently
  skipped, so the rasterized PNG the poller had been sending since July was
  landing in a function that still filtered for PDFs. Nothing surfaced the
  gap — the silent `return {}` was the whole point of the bug. It was only
  caught when the owner pasted the live copy for an unrelated reason
  (v13.20's date fix) and it got diffed. **When a release needs a dashboard
  paste, verify it landed in the same session, or it will not land.**
  Historical detail kept below.
- **Pending manual steps for v13.9 (PDF receipts never got OCR'd)**:
  1. **`/opt/ledgerx/venv/bin/pip install pymupdf` on the VPS — NOT system
     pip3/apt.** Confirmed 2026-07-25: cron runs
     `/opt/ledgerx/venv/bin/python3` (with `. /opt/ledgerx/env` sourced first
     for env vars), not `/usr/bin/python3` as QUICK_START previously and
     wrongly documented (now fixed). `apt install python3-fitz` installs
     system-wide and is invisible to that venv — wasted effort, caught live
     during this deploy. weasyprint likewise only exists in the venv. Then
     copy the updated `scripts/poll_email_inbox.py` to `/opt/ledgerx/`.
     Without the wheel the poller still runs — the import is guarded — it
     just doesn't rasterize, i.e. today's behaviour.
  2. ✅ **DONE 2026-08-10** — Redeploy `inbound-email`. (The old warning here
     said the live copy had drifted and must not be wholesale-replaced; that
     was checked and disproved — see open item #3.) The two changes: drop
     `|| a.content_type === "application/pdf"` from the `ocrTarget` filter,
     and route the four `if (!resp.ok) return {}` sites through the new
     `logOcrFailure()` helper. Shipped together with v13.20's
     `forceMisreadYear` in one full-file paste.
  3. Verify: forward a Lowe's-style receipt, wait one poll cycle (≤5 min), then
     `SELECT prefilled FROM email_inbox ORDER BY received_at DESC LIMIT 1;`
     — expect a populated `total_amount`.
- **The v13.9 bug, for the record** (found while deploying v13.8): production
  had **23 pending expense receipts, 0 with an OCR'd amount**, every one a PDF.
  Two independent defects stacked:
  1. `inbound-email` passed PDFs to OpenAI's vision endpoint as a
     `data:application/pdf;base64,…` URL. That endpoint takes JPEG/PNG/WEBP/GIF
     only — it 400s — and `if (!resp.ok) return {}` swallowed it silently. The
     `ocrTarget` filter directly contradicted `isOcrSupportedImage`'s own doc
     comment two definitions above it.
  2. The poller, when it rendered an HTML body to PDF, **nulled out
     `body_text`/`body_html`** on the reasoning that the PDF superseded them.
     So the inline-body fallback had nothing left to read either. Both paths
     dead → `prefilled` was literally `{}` rather than a set of nulls.
  Fix rasterizes page 1 to PNG in the poller and inserts it **ahead of** the
  PDF, which matters: `inbound-email` scans for the *first* OCR-compatible
  attachment, so the fix works against the currently-deployed function even
  before step 2 lands. **Already-pending rows do not self-heal** — a backfill
  script would be needed if those 23 should be prefilled.
- **Generalizable lesson**: a bare `return {}` on a non-OK HTTP response is
  indistinguishable from "found nothing". Both OCR paths failed for months with
  zero log output. Log the status.
- **✅ v13.7 is DEPLOYED and confirmed working.** The user ran
  `20260730000000_activity_email_pending.sql` on 2026-07-25 and the pending
  rows appeared. The earlier "options show but no data" report was simply the
  migration not having been run — the frontend had already shipped, and
  `EVENT_TYPES` is client-side, so the filter option renders regardless of what
  the DB knows. **Diagnostic worth reusing** for any "new RPC branch returns
  nothing" report:
  `SELECT count(*) FROM pg_proc WHERE proname='<fn>' AND prosrc LIKE '%<marker>%';`
  — `0` means the migration never ran, and no amount of frontend debugging will
  help.
- **⚠️ Pending manual steps for v13.8 (review queue + global Auto Reconcile)**:
  1. Run migration **`20260731000000_review_queue_and_auto_reconcile.sql`**.
  2. Deploy the new edge function **`send-review-reminder`** (paste into the
     dashboard — no CLI linked on this project).
  3. Schedule the cron using the session-`SET` + `cron.schedule` single-Run
     pattern from deploy gotcha #9, then verify with
     `SELECT jobname, schedule FROM cron.job;`. **While you're there, check
     whether `ledgerx-inactivity-reminders-daily` actually exists** — per
     gotcha #9 its GUC was never set on this project, so it may never have
     fired since v10.1.
  4. Rebuild + rsync the frontend (`deploy-ledgerx`). No new secrets —
     `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL`, `APP_URL`, `CRON_SECRET` are
     all already set.
  5. Optional smoke test before scheduling cron: POST to the function with
     `{"dry_run": true}` and the `X-Cron-Secret` header — it returns exactly who
     *would* be emailed without sending anything or writing `notification_log`.
- **🔒 Security fix folded into v13.8 — read this.** Writing
  `list_review_reminder_recipients` surfaced a project-wide privilege trap.
  Every backend-only RPC here is declared as
  `REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO service_role;`
  which *reads* as "service role only" but isn't: Supabase's platform default
  privileges grant EXECUTE on each new public-schema function directly to
  `anon` and `authenticated`, and revoking PUBLIC does not remove an explicit
  role grant. Several of the affected functions return **real contact email
  addresses**; two are mutations. Reproduced in plain Postgres 16 and confirmed
  both directions. The migration adds a hardening block that revokes
  `anon`/`authenticated` by name from 13 such functions (verified first that
  none are called from `src/` — the only two textual hits are a code comment
  and a generated type). `20260525000000_harden_last_activity_fn.sql` had
  already done this by hand for one function, so the intent was established.
  **Going forward: for any service-role-only function, revoke the roles by
  name — `REVOKE ... FROM PUBLIC` is not sufficient.**
- **✅ v13.7 details (shipped)**:
  1. Migration **`20260730000000_activity_email_pending.sql`** — full
     `CREATE OR REPLACE` of `list_team_activity`, preserving all existing
     branches verbatim, adding one new UNION sourcing `email_inbox`
     WHERE `status='pending'`. **Applied 2026-07-25.**
  2. **Follow-up from the v13.6 email incident**: once the mailbox issue
     resolved, a user asked why 19 successfully-processed forwarded receipts
     weren't showing in the Activity report for that team member. Diagnosis
     (confirmed correct-by-design, not a bug): `list_team_activity`'s
     "Submitted receipt" event is a live `SELECT` off `expenses` — it only
     exists once a human opens the pending `email_inbox` card and hits Save
     (the same action that both creates the `expenses` row and flips the
     inbox row to `'accepted'`). A forwarded email sitting unreviewed has no
     `expenses` row yet, so there was nothing to show — expected behavior.
  3. Rather than leave that gap, added a new, distinct event type
     **`email_pending`** sourced directly from `email_inbox` pending rows.
     Two things that make it behave differently from every other event type
     in this report, both intentional (see the migration's header comment):
     - **Transient, not historical** — it's a live snapshot of current
       pending state, not a permanent log. Once an item is reviewed
       (accepted or discarded), it naturally drops out of the feed on the
       next query, since `status` is no longer `'pending'`. Re-querying a
       past date range after review won't show it anymore — by design.
     - **`household_id` is always NULL** — email_inbox has no household
       until the item is accepted into a real expense. Filtering the report
       to one specific household correctly excludes these rows; only "All
       households" surfaces them.
  4. Frontend (`ActivityReport.tsx`): new event type renders with an amber
     `Mail` icon/badge, no click-to-open (nothing to open yet), and shows
     the OCR-guessed vendor/subject in the household column instead of a
     blank dash.
  5. Tested against a full migration replay on local Postgres 16 (custom
     minimal scaffold covering `expenses`/`contractor_invoices`/`estimates`/
     `email_inbox`/household scoping) — 7 assertions: full admin sees both
     the historical expense + the new pending events; household admin scoping
     matches every other event type exactly (sees own household's pending
     item, not another household's); household-filter correctly excludes
     pending rows; event-type filter isolates `email_pending`; an accepted
     item disappears from the feed on the next query; existing
     `expense_created` unaffected (regression check).
- **⚠️ Pending manual steps for v13.6 (bug fixes: household sort order + receipt-date reset)**:
  1. **One edge function redeploy** (`inbound-email`), **plus VPS rsync for the frontend**.
     No SQL migration, no new secrets.
  2. **Root incident that surfaced these**: a user reported a forwarded receipt
     wasn't showing up. Investigation found the inbound-email pipeline itself
     was healthy (VPS cron running every 5 min, IMAP connecting fine) — the
     mailbox (`receipts@90ten.life`) had simply stopped receiving new mail
     entirely since Jul 17 (confirmed: last message in the mailbox, `\Seen`
     and all, was Jul 17). That's a Hostinger/DNS-side issue outside the
     app — MX records were confirmed correct; user was checking mailbox
     quota/hPanel status separately. Not something this repo can fix.
  3. **Real bug #1 — household dropdowns in arbitrary order**: `households.id`
     is a random uuid, so any query without an explicit `ORDER BY` returns
     rows in undefined order. `loadAllHouseholds()` (admin path) already had
     `.order('name')`; **7 other call sites didn't**: `loadUserHouseholds()`
     in `src/lib/queries.ts`, plus independent duplicate `household_members`
     queries in `useExpenses.ts`, `useLabsAccess.ts`, `useInvoices.ts`,
     `InvoiceForm.tsx`, `EstimateForm.tsx` (non-admin branch), `ExportData.tsx`.
     Fixed by sorting client-side (`.sort((a,b) => a.name.localeCompare(b.name))`)
     after each fetch rather than relying on PostgREST nested-order syntax.
  4. **Real bug #2 — receipt/invoice date silently reset to today on inbox review**:
     `AddExpense.tsx`/`InvoiceForm.tsx` only re-ran client-side OCR on mount
     when *no* field at all had a server-side prefill (`hasPrefill = vendor ||
     total || date`). If the inbound-email edge function's OCR pass found
     vendor/total but missed the date (common — dates are the hardest field),
     the retry was skipped entirely and the form fell back to today's date
     with no visual cue anything was wrong. Fixed: the gate now checks
     specifically for the date (`hasDate = !!initialData?.expense_date`),
     so a retry fires whenever the date is the field that's missing,
     regardless of what else came through. Verified safe: `applyReceiptDataToForm`
     / `applyOCRData` merge field-by-field and never clobber an already-good
     value, so retrying when vendor/total are already set is harmless.
  5. **Related fixes caught during the same investigation**: (a)
     `src/lib/receiptScanner.ts` was sending the client's "today" to
     `extract-receipt` as UTC (`new Date().toISOString().slice(0,10)`)
     instead of local time (`todayDateString()`), skewing the server-side
     year-plausibility check by up to a day depending on the user's UTC
     offset. (b) `supabase/functions/inbound-email/index.ts`'s
     `repairImplausibleYear()` had drifted from `extract-receipt`'s — it was
     still "fixing" (rewriting the year of) any receipt dated **more than 13
     months in the past**, contradicting this feature's whole purpose
     (reconciling old statements/receipts) and the explicit past decision to
     only ever correct *future*-dated OCR misreads. Now matches
     `extract-receipt` exactly (day-diff check, future-only) — verified with
     a standalone script: a 10-year-old date passes through untouched, a
     1-year-future misread gets pulled back a year. **This is the edge
     function that needs redeploying.**
- **⚠️ Pending manual steps for v13.5 (Reconciliation promoted out of Labs + UI/IA cleanup)**:
  1. **No SQL migration, no edge function, no secrets.** Frontend-only — just VPS rsync.
  2. **Credit Card Reconciliation graduated out of "Labs"** into a first-class
     feature. It's now a normal nav item + admin-home "Review" tile, gated on
     `hasFlag('labs_cc_reconciliation')` (NOT `hasAnyLabsFlag`). **The DB access
     model is untouched** — the per-household `labs_cc_reconciliation` flag,
     `statement_households`, and every `is_labs_eligible(...)`/`can_act_on_expense`
     policy/function stay exactly as-is. This was purely nav/branding: deleted
     `LabsHome.tsx` + `LabsBadge.tsx`, `AdminLayout` renders
     `CreditCardReconciliation` directly under `activeView==='reconciliation'`
     (was `'labs'`), the `statement_line_item` notification deep-link now targets
     that view, violet "Labs" accent recolored → emerald across the CC screens.
     The `labs.cc.*` i18n key NAMES were deliberately left as-is (internal ids);
     only user-visible values changed. Dead keys `labs.badge`/`labs.home.*`/
     `labs.experimentalNotice` remain (harmless). `useLabsAccess().hasAnyLabsFlag`
     is now unused but left in place.
  3. **Existing statements can be re-tagged to households** (was upload-only):
     new `StatementHouseholdsModal` + a `Building2` button per row in
     `StatementList`; `CreditCardReconciliation.handleEditHouseholds` does
     delete-all-then-insert on `statement_households` (direct client writes,
     admin RLS allows it).
  4. **UI/IA cleanup**: admin home split into Quick Actions / Review / Insights /
     Configuration; mobile menus consolidated (account actions moved into the
     hamburger drawer, avatar `UserMenu` is now `hidden lg:block` so there's one
     menu button on mobile); label fixes via shared i18n values — "Submit
     Estimate" (was "Submit an estimate"), "Inbox" (was "Email Inbox"), "Estimate
     Report", and the Manage-Households feature checkbox is now just "Credit Card
     Reconciliation" (flag key unchanged). These shared-key edits also flow to the
     non-admin Dashboard automatically.
- **⚠️ Pending manual steps for v13.4 (scope a statement to specific households)**:
  1. SQL editor: run **`20260729000000_statement_household_scoping.sql`**
     (idempotent; replayed against local Postgres 16 — scaffold + full
     `…722`→`…729` chain — 5 assertions: scoped statement includes its
     household's expenses + any category-NULL expense regardless of
     household, excludes another household's categorized expense; unscoped
     legacy statement and `NULL`/zero-arg calls all fall back to the full
     broad pool unchanged; household admin sees the same scoping within
     their own visibility). Adds `statement_households` junction table
     (admin-write, Labs-eligible-read) and **replaces**
     `list_reconciliation_candidates()` with a 1-arg version
     (`p_statement_id uuid DEFAULT NULL`) — old zero-arg calls still resolve
     (tested explicitly) since the old signature is dropped first, not left
     ambiguously overloaded.
  2. **No edge function, no new secrets.** VPS rsync for the frontend.
  3. Why: the prior broad "every Labs-flagged household at once" pool was
     genuinely suppressing automatic matching — two properties' charges at
     an identical amount are indistinguishable to the matcher, which quietly
     kills the high-confidence auto-match bar for both. Tagging a statement
     with its actual household(s) at upload (optional — `StatementUpload.tsx`
     gained a multi-select of Labs-flagged households) narrows the pool and
     makes auto-match meaningfully more decisive, without changing anything
     for a statement left untagged (today's exact behavior, unchanged).
  4. Deliberate exception: ANY expense with no category yet (`category IS
     NULL`) always appears as a candidate regardless of household or
     scoping — it's likely misfiled/unresolved data that could belong to
     this statement even if it landed in the wrong household or none.
     `can_act_on_expense()` was deliberately left untouched (still the
     broader, unscoped authorization check) — the narrowing only affects
     what's *suggested*, not what a Labs-eligible admin is *authorized* to
     act on, so there's no risk of the narrower suggestion list silently
     blocking a legitimate manual match found via search.
  5. `candidateExpenses` loading moved from "once at the `CreditCardReconciliation`
     parent, regardless of which statement is open" to "per open statement" —
     `useReconciliationCandidates` gained a `statementId` param threaded from
     `view.reconcile.id`. A statement's assigned households (if any) now
     surface as a small "Scoped to: ..." label in both `StatementList` and
     `StatementReconcile`'s header, loaded via a `statement_households` join
     in `CreditCardReconciliation.loadStatements()` — this is deliberately
     visible so a scoped statement never silently hides receipts without
     explanation.
- **⚠️ Pending manual steps for v13.3 (auto-match against email inbox + in-flow categorize)**:
  1. SQL editor: run **`20260728000000_labs_inbox_matching.sql`** (idempotent;
     replayed against local Postgres 16 — scaffold + `expense_images` +
     `email_inbox` + the full `…722`→`…728` CC-reconciliation chain — 12
     assertions across all 3 new RPCs, including an atomic-rollback case).
     Adds `list_reconciliation_inbox_candidates()`, `match_inbox_item_to_line_item()`,
     `set_expense_category()`.
  2. **No edge function, no new secrets.** VPS rsync for the frontend.
  3. **Scope decision**: inbox-sourced matching is **full-admin only** — `email_inbox`
     has no household_id and no existing RLS precedent for household-admin
     visibility, so this deliberately doesn't extend the way plain expense
     matching does. Categorizing a candidate (`set_expense_category`) IS open to
     household admins too, gated by the same `can_act_on_expense()` already
     backing match/unmatch.
  4. UX: inbox candidates merge into the existing Suggested/browse lists (amber
     "Inbox" badge) and into the auto-match preview (expense-sourced pairs stay
     a true one-click bulk confirm via `bulk_match_statement_line_items`;
     inbox-sourced ones each get their own inline household+category mini-form
     since a brand-new expense can't have its household guessed). Confirming an
     inbox match downloads the attachment from the email-inbox storage path and
     re-uploads it under the chosen household (mirrors `AddExpense.tsx`'s own
     inbox-to-expense path — Postgres can't move storage bytes itself), then
     the RPC atomically creates the expense + `expense_images` rows, flips the
     inbox row to `accepted`, and matches the line item. Any candidate (inbox-
     or expense-sourced) missing a category gets an inline picker that saves
     immediately via `set_expense_category`, independent of match timing.
  5. New files: `src/hooks/useReconciliationInboxCandidates.ts`,
     `src/components/labs/InboxCandidateMatchForm.tsx`,
     `src/components/labs/CategoryQuickPicker.tsx`. `useReconciliationCandidates`
     and the new inbox hook both gained a `refreshKey` param — bumped after an
     inbox match so the parent's candidate pool (and Undo/vendor UI on the
     freshly-matched line item) picks up the brand-new expense without a remount.
- **⚠️ Pending manual steps for v13.2 (manual edit of statement line items)**:
  1. SQL editor: run **`20260727000000_admin_edit_statement_line_item.sql`**
     (idempotent; tested against a full migration replay on local Postgres 16 —
     scaffold + all `…722` through `…727` migrations, covering non-admin reject,
     household-admin reject, full-admin edit, blank-description no-op, negative-
     amount reject, missing-row reject, and editing a matched item without
     disturbing the match). Adds `admin_update_statement_line_item(p_line_item_id,
     p_line_date, p_description, p_amount)` RPC.
  2. **No edge function, no new secrets.** VPS rsync for the frontend.
  3. Full-admin only (matches the existing statement-management convention —
     upload/rename/delete are all full-admin-only; household admins can view/
     match but not edit the raw OCR'd fields). Reason for the feature: OCR on
     card statements is sometimes wrong (misread digits, garbled names) — this
     was the exact fix for the Lowe's `2023` vs `2026` year-misread the user hit
     testing v12.3. Tap **Edit** on any line item (matched or unmatched) in
     `StatementReconcile.tsx` to fix date/description/amount inline.
  4. **Separately unstarted**: a plan exists (from an earlier plan-mode session,
     not yet approved) to fix the *root cause* of that same year-misread bug —
     widen `statementMatching.ts`'s date-exclusion window 5→7 days, add a
     deterministic `statementDateRepair.ts` pass keyed off the statement's
     billing period, thread period hints into `extract-statement`'s OCR prompt,
     and stop `extract-receipt`'s `repairImplausibleYear` from "fixing" *past*
     dates (only future dates should ever be auto-corrected). This session's
     manual-edit feature is the stopgap the user asked for instead; the
     deeper fix is still worth doing but needs the user's go-ahead first.
- **⚠️ Pending manual steps for v13.1 (CC reconciliation comments + report)**:
  1. SQL editor: run **`20260726000000_labs_reconciliation_comments_and_report.sql`**
     (idempotent; tested locally). Adds `statement_line_item_comments` table +
     RLS, `list_line_item_comments` / `reconciliation_mentionable` /
     `reconciliation_mention_recipients` / `list_reconciliation_report` RPCs, a
     comment→notification trigger, and ALTERs the `notifications` kind +
     entity_type CHECKs (adds `reconcile_mention` / `statement_line_item`).
  2. Dashboard: create the **`send-reconcile-mention`** edge function (paste from
     repo; Verify JWT ON, reuses `RESEND_API_KEY` / `APP_URL` / `NOTIFICATION_FROM_EMAIL`
     — no new secrets). Bell + WhatsApp are automatic via the DB trigger; this
     is email only.
  3. VPS rsync for the frontend.
  4. Comments/report are super-admin + household-admin (report is full-admin only);
     no per-household config beyond the existing Labs flag.
- **⚠️ Pending manual steps for v13.0 (household-admin candidate creator scope)**:
  1. SQL editor: run **`20260725000000_labs_candidate_creator_scope.sql`**
     (idempotent; tested locally). CREATE OR REPLACEs `list_reconciliation_candidates()`
     + `can_act_on_expense()` to hide receipts submitted by OTHER household admins or
     full admins from a household admin's candidate list (they still see own + regular
     users + contractors). Full admins unchanged. **SQL-only — no frontend change**, but
     rsync the v13.0 build for the version bump.
  2. No What's New entry (access-scoping refinement, nothing to announce — same call as v12.6).
- **⚠️ Pending manual steps for v12.9 (cross-household reconciliation candidates)**:
  1. SQL editor: run **`20260724000000_labs_reconciliation_cross_household.sql`**
     (idempotent; tested locally). Adds `list_reconciliation_candidates()` RPC +
     loosens `can_act_on_expense()` so any Labs-eligible admin can match across
     all Labs-flagged properties.
  2. **Turn ON the Labs flag for every property whose receipts should be
     matchable** (Admin → Manage Households → <house> → Features). A property's
     expenses only appear as candidates once it's enrolled. This is the actual
     cause of the "$806.26 HomeAve receipt missing" report — the reconciler was
     a household admin, and HomeAve wasn't in their flagged set / wasn't flagged.
  3. VPS rsync for the frontend.
- **v12.8 (amount-only matching)** and **v12.7 (pool fix + browse)** merged +
  presumed deployed; footer confirmed v12.8 live during testing.
- **Branch**: `claude/add-setup-for-all-users-ZsXaT` (rolling; reused every session).
  Before starting: `git fetch origin main && git log origin/main..HEAD` — if empty,
  `git checkout -B <branch> origin/main` to start fresh on top of merged work.
  **The remote branch auto-deletes when its PR merges** — see deploy gotcha #6.
- **v12.3–v12.5 (LedgerX Labs + OCR year-misread fix + rename/badge)**: fully
  deployed and user-confirmed working (PRs #73/#74/#75 merged).
- **v12.6 (Labs access restricted to admins/household-admins)**: PR #76 merged;
  migration `…723` must be run in SQL editor if not yet done.
- **⚠️ Pending manual steps for v12.7 (CC Reconciliation matching fix + browse-all)**:
  1. VPS rsync for the frontend. **No migration, no edge function, no secrets** —
     pure frontend (new `useReconciliationCandidates` hook + reconcile-screen UI).
  2. Root cause of the reported "obvious match not detected" bug: the candidate
     pool came from `useExpenses()`, which is scoped to households the RECONCILING
     user is personally a member of — so a full admin reconciling a statement that
     covers a household they don't belong to never saw those expenses. Fix loads
     the pool per-role (full admin → all expenses via RLS's `is_admin()` bypass;
     household admin → their flagged households). Also added a searchable "browse
     all receipts" fallback in the right pane, and rounded the match score to fix
     a float-dust issue where an exact amount+date pair scored 0.8999… and missed
     the 0.9 auto-match threshold.
- **📋 Full edge-function + cron deploy audit, 2026-08-10.** Prompted by the
  v13.9 discovery: if one "pending manual step" bullet sat undone for weeks,
  the rest deserved checking. **Result: only ONE real gap existed
  (`inbound-email`, now fixed). Everything else this file called pending was
  already done.** Confirmed live by diffing dashboard copies against the repo:
  `inbound-email` ✅ (pasted today), `send-reconcile-mention` ✅ (identical),
  `send-invoice-notification` ✅ (identical), `send-submission-notification`
  ✅ (identical), `send-review-reminder` ✅ (implied by its cron existing),
  plus `send-mention-notification` / `send-household-activity` ✅ (same commit
  as the two identical ones), plus all three cron jobs present and active.
  **Every edge function in the project is now accounted for.**
  **Genuinely stale, and harmless:** the three `extract-*` copies of v13.20's
  date rule — `src/lib/ocrYearFix.ts` already corrects their output
  client-side before it reaches a form, so they change no behaviour.
  **Resource finding**: the WhatsApp drain was the single biggest caller in
  the system — 1,440 calls/day, every one failing, roughly 5× all other
  traffic combined. See below. The frontend does no polling at all (no
  `setInterval`, no realtime subscriptions); the 5-minute IMAP poll is the
  email feature working as designed.
- **🔴 WhatsApp is MUCH further deployed than this file claimed — corrected
  2026-08-10.** Everything below said the v12.2 SQL was never run. It was.
  Production evidence:
  - `SELECT jobname, schedule, active FROM cron.job;` returns
    **`ledgerx-whatsapp-outbox-drain` / `* * * * *` / active** — that job only
    exists if the migration ran *with* `app.supabase_url` + `app.cron_secret`
    set, so step 1 (including the gotcha #9 session-`SET`) was done correctly.
  - `whatsapp-send` **exists as a deployed function**. The drain has been
    calling it every minute and getting **HTTP 401**: 120 responses in a
    2-hour window in `net._http_response`, exactly 60/hour.
  - `whatsapp_outbox` holds **2 pending** rows — nothing has ever drained,
    but the backlog is tiny, so no rush and no data at risk.

  **So WhatsApp isn't unbuilt or unscheduled — it's one broken auth handshake
  away from live.** The 401 has exactly two possible sources and the response
  body distinguishes them:
  ```sql
  SELECT status_code, content FROM net._http_response
   WHERE status_code = 401 ORDER BY created DESC LIMIT 1;
  ```
  - Body like `{"code":401,"message":"Missing authorization header"}` → the
    **Supabase platform JWT gate**. `config.toml` sets `verify_jwt = false`
    for `whatsapp-send`, but **that file only applies to CLI deploys and this
    project has no CLI linked** — the dashboard toggle is still ON. Fix: Edge
    Functions → `whatsapp-send` → Settings → turn **Verify JWT off**. Same for
    `whatsapp-inbound`.
  - Body `{"error":"Unauthorized"}` → the function's **own** check at
    `whatsapp-send/index.ts:191` (`req.headers.get("X-Cron-Secret") !==
    cronSecret`). Means the `CRON_SECRET` edge secret doesn't match the
    `app.cron_secret` that was baked into the cron command by `format(…%L…)`
    when the migration ran. Fix: reconcile the two.
    ⚠️ **`cron.job.command` contains that secret in plaintext.** Compare it
    yourself — never paste it into a chat or an issue.

  **Generalizable**: `config.toml`'s `verify_jwt` is decorative on this
  project. Every dashboard-created function needs the toggle set by hand, and
  nothing warns you — it just 401s forever into `net._http_response`, which
  nobody reads. This is the same silent-failure family as the v13.9 bug and
  the unscheduled-drain trap in gotcha #9.

  ⏸️ **PARKED by the owner 2026-08-10** — "ignore whatsapp at the moment."
  Do not resume without them asking. Recorded here only so the diagnosis
  doesn't have to be redone.

  ✅ **The drain was unscheduled 2026-08-10** —
  `SELECT cron.unschedule('ledgerx-whatsapp-outbox-drain');` returned `true`.
  That stopped 1,440 failing calls a day. Nothing is lost: the 2 `pending`
  rows stay in `whatsapp_outbox`, and re-running
  `20260717000000_whatsapp_integration.sql` (with the gotcha #9 session
  `SET`s) recreates the job.
  **⚠️ So `cron.job` no longer lists the drain — that is now the intended
  state, NOT the gotcha #9 failure it looks like.** Anyone reviving WhatsApp
  must (a) re-run the migration to restore the job, and (b) fix the 401
  first, or it just resumes failing once a minute.

- **⚠️ Remaining manual steps for v12.2 (WhatsApp).** The *code* has been on
  `origin/main` since 2026-07-06 (`287a4b2`, `37d0a25`, `d3d6b31`, `442a0f8`)
  and has shipped with every frontend deploy since. Steps 1 and 2 are now
  known-done (see above); what's left is the auth fix, the Twilio secrets, and
  the sender. Steps, as originally written:
  1. SQL editor: run **`20260717000000_whatsapp_integration.sql`** (idempotent).
     ⚠️ Prefix the paste with the two session-level `SET`s from the migration
     header **in the same Run** — see gotcha #9. Without them the file still
     reports success but the drain is never scheduled and the outbox silently
     fills. As of v13.19 that path RAISEs a loud WARNING instead of a NOTICE.
  1b. ⚠️ **v13.20 also touched `whatsapp-inbound` and `inbound-email`** (the
     2023→2026 OCR rule), so those two need re-pasting regardless of WhatsApp.
     ✅ `inbound-email` **done 2026-08-10**. `whatsapp-inbound` is still
     pending but moot — the function isn't deployed at all yet, so pasting
     the current repo copy at step 2 covers it.
  2. Dashboard: create **`whatsapp-inbound`** + **`whatsapp-send`** edge functions
     (paste from repo; **Verify JWT OFF** for both — config.toml has the entries).
  3. Re-paste the patched send fns. **Corrected again 2026-08-10 — the count
     was 6, the real number is 4, and "channel gating" undersells them:**
     - `send-reconcile-mention` (v13.1) and `send-review-reminder` (v13.8)
       both post-date the gating commit `d3791c1`, so they shipped with
       gating already in them. `send-reconcile-mention`'s live copy was
       diffed 2026-08-10 and is **identical to the repo** but for a six-line
       security doc-comment. Neither needs anything. ✅
     - The **4** that `d3791c1` actually patched —
       `send-submission-notification`, `send-invoice-notification`,
       `send-mention-notification`, `send-household-activity` — are
       **NOT WhatsApp-inert**, which the old wording implied. That commit was
       "address adversarial review findings", and it carries fixes that bite
       today with WhatsApp switched off:
       - `send-submission-notification`: replaces `token === serviceKey` with
         a constant-time `timingSafeEqual()` — a timing side channel on the
         service-role key check.
       - `send-invoice-notification`: `invoice_created` email was fanning out
         to **all** full admins while the bell row only targets household
         members, so admins got email about households they aren't in. Also
         adds `suppressSubmitterEmail` so the submitter doesn't get their own
         invoice_paid mail twice.
       ✅ **RESOLVED 2026-08-10 — `d3791c1` was deployed. Nothing to do.**
       Two of the four were diffed live against the repo and are identical:
       `send-invoice-notification` (`adminIds` / `adminMembers` / `memberIds`
       / `phoneIds` / `suppressSubmitterEmail` all present) and
       `send-submission-notification` (`timingSafeEqual` at line 41, the
       service-key check at 174, membership scoping at 348-359, the
       `kind !== "expense"` recipient filter at 398-401 — every marker
       matching). Since all four functions shipped in that one commit and two
       are confirmed byte-identical, `send-mention-notification` and
       `send-household-activity` are current as well. **This whole step is
       closed — do not re-open it.**
  4. Edge secrets: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
     `TWILIO_WHATSAPP_FROM`, `TWILIO_WEBHOOK_URL` (+ later `TWILIO_TEMPLATE_SID`).
  5. Twilio: sandbox join + webhook URL → whatsapp-inbound.
  6. VPS rsync for the frontend.
  After step 1, `supabase/tests/whatsapp_{harness,tests}.sql` (new in v13.19)
  is the fastest way to confirm the schema landed — 12 assertion blocks over a
  throwaway local Postgres 16.
- **v12.1 (`…716`)**: user confirmed merged; SQL run on live not yet explicitly
  confirmed — verify before relying on payment_method/delete_notifications.
- **Verified live earlier (v12.0)**: `…715 chat_mentions.sql` ran + `send-mention-notification`
  edge fn deployed (user confirmed). v11.9 `…714` re-run + v11.8 `…712` assumed applied.

## Environment (no CLI — everything manual via dashboard)

- **Supabase** project ref `bkxccrbfjoqtxbtekrgw`. **No CLI linked.** Schema changes:
  paste full SQL into the **SQL editor**. Edge functions: paste into the dashboard
  **Edge Functions** editor → Deploy. Always hand the user the full SQL/code.
- **Deploy frontend** (Hostinger VPS `72.62.174.193`, repo at `/opt/LedgerX`, Traefik):
  `cd /opt/LedgerX && git pull origin main && npm ci && npm run build && sudo rsync -avz --delete dist/ /var/www/ledger.90ten.life/`
  Prod: `https://ledger.90ten.life` (old `ledger.phillyshah.com` 301s to it).
- **Email**: `receipts@90ten.life` (Hostinger mailbox) → VPS IMAP cron → `inbound-email`
  edge fn (shared `INBOUND_EMAIL_SECRET`); forwards command subjects (`help`/`estimates`/
  `invoices`/`pending`/`todo`/`activity`) to `email-command`. Outbound via **Resend**
  (`RESEND_API_KEY`); domain `90ten.life` DKIM/SPF/MX-verified in Resend.
- **WhatsApp (v12.2)**: Twilio. Inbound: Twilio webhook → `whatsapp-inbound`
  (X-Twilio-Signature over the **pinned `TWILIO_WEBHOOK_URL`**, never req.url).
  Outbound: `notifications` INSERT trigger → `whatsapp_outbox` → pg_cron
  (`ledgerx-whatsapp-outbox-drain`, every minute, X-Cron-Secret) → `whatsapp-send`
  → Twilio REST. Free-form only within 24h of the user's last inbound
  (`user_phone_numbers.last_inbound_at`, 23h margin); else `TWILIO_TEMPLATE_SID`
  content template; else row marked `skipped`. Phone→user allow-list =
  `user_phone_numbers` (admin-managed, globally unique E.164).
- Edge secrets set: `OPENAI_API_KEY`, `INBOUND_EMAIL_SECRET`, `RESEND_API_KEY`,
  `NOTIFICATION_FROM_EMAIL`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `CRON_SECRET`. **New for v12.2**: the four `TWILIO_*` secrets above.

## Features shipped (recent sessions, v11.5–v12.6)

| Ver | What | Key files |
|---|---|---|
| v11.5 | **Notifications bell** (chat / estimate+invoice created / status / paid) | `…710 notifications.sql`, `useNotifications.ts`, `NotificationBell.tsx` |
| v11.7 | **Notification deep-linking** (`openId`/`onOpenHandled`; `CollapsibleSection.expandSignal`) | `NotificationBell.tsx`, `Dashboard.tsx`, the 4 lists |
| v11.8 | **Email commands `pending` + `activity`** (read-only, admin/HA; `todo`=alias) | `…712`, `email-command`, `inbound-email` |
| v11.9 | **Add photos to existing invoice/estimate** + document image compression | `…714`, `AttachmentAdder.tsx`, `imageCompression.ts` |
| v12.0 | **@mention chat → email + `chat_mention` bell**, deep-linked | `…715`, `send-mention-notification`, `EstimateChat.tsx`, `useInitialDeepLink.ts` |
| v12.1 | **Admin edits invoice/estimate fields**; **payment method on mark-paid**; **delete notifications** | `…716`, `AdminInvoices.tsx`, `AdminEstimates.tsx`, `NotificationBell.tsx` |
| v12.2 | **WhatsApp**: text the bot to create expense/invoice/estimate (NL via OpenAI, YES-confirm), add photos to existing, keyword reports; **notifications to WhatsApp** per user channel pref (email/whatsapp/both); admin phone mgmt | `…717 whatsapp_integration.sql`, `whatsapp-inbound`, `whatsapp-send`, **6** patched send-*, `useWhatsApp.ts`, `ManageUsers.tsx`, `UserSettings.tsx` |
| v12.3 | **LedgerX Labs** (new experimental-features area) + first experiment **Credit Card Reconciliation**: admin uploads a statement (CSV, or PDF/photo OCR'd via a new edge fn), members match line items to their own receipts (client-side scoring, bulk auto-match, reverse "Match to card statement" entry point on the expense list) | `…722 labs_cc_statement_reconciliation.sql`, `extract-statement`, `src/components/labs/*`, `statementMatching.ts`, `statementCsv.ts`, `statementScanner.ts`, `useLabsAccess.ts` |
| v12.4 | **Fix**: statement OCR year-misread (no digit-repair, unlike receipt OCR) broke matching; added period-based repair + loosened `extract-receipt`'s over-aggressive year "fix" | `statementDateRepair.ts`, `extract-statement`, `extract-receipt` |
| v12.5 | Rename an uploaded statement (admin); small "Matched" badge on matched transactions; announced the whole Labs CC feature via What's New (skipped at v12.3 launch) | `StatementList.tsx`, `useMatchedCardLabels.ts`, `releaseNotes.ts` |
| v12.6 | **Restricted Labs access to full admins + household admins only** (was: any non-contractor member) — RLS + `can_act_on_expense()` + `useLabsAccess.ts` all tightened; dead Labs UI removed from `Dashboard.tsx` | `…723 labs_household_admin_only.sql`, `useLabsAccess.ts`, `Dashboard.tsx` |

## Decisions (don't re-litigate)

- **WhatsApp (v12.2)**: **Twilio** (user's pick; sandbox now, production sender +
  approved UTILITY template later). **Natural language** parsing (gpt-4o-mini,
  temp 0, JSON-only) but **code is the authority** — every field re-validated,
  households matched code-side against the user's memberships, required-field
  sets enforced in code, and **nothing is written until the user replies YES**
  (atomic session-state claim kills double-YES). Phone linking is **admin-only**
  (`user_phone_numbers`, globally-unique E.164 — deliberate divergence from the
  owner-managed `user_sender_emails`). Unknown numbers get ONE generic bilingual
  decline (no info leak). Bot = service role ⇒ **re-implements permission checks
  in code** (mirrors RLS: invoice needs contractor/HA/admin + household member;
  estimate needs ≥1 attachment; add_photos mirrors v11.9 visibility). Media
  staged under `whatsapp-staging/<digits>/` (invisible to users — not a household
  uuid) and **moved into the household folder only on YES**. Notifications ride
  the existing `notifications` triggers via an outbox (retry/backoff/lease) —
  chose outbox+cron over trigger-direct pg_net (no retries) and over per-sender
  Twilio calls (N call sites). **Channel pref gates each email sender**, EXCEPT
  expense-related emails which ignore the pref (no bell/WhatsApp equivalent —
  they'd black-hole). `send-inactivity-reminder` stays email-only.
- **Notifications**: chat + estimate/invoice created + status changes (not receipts).
  Recipients mirror `household_activity_recipients` (never actor; contractors only
  hear about own items; creator hears outcomes).
- **@mentions (v12.0)**: plain `@text`; email actor = JWT caller, never body.
- **Admin edits + payment method + notif delete (v12.1)**: full-admin only RPCs;
  estimates have no amount; `delete_notifications` only touches the caller's bell.
- **i18n**: all UI labels/aria in en+pt-BR; chat *message content* is NOT translated.
- **Email-command auth** = `resolve_sender_email` over `user_sender_emails`;
  unknown senders silently dropped; RPCs take explicit `p_user_id` (service role).
- **LedgerX Labs / CC Reconciliation — current state (v12.3–v12.6), condensed:**
  first use of `features_enabled` with an actual visual identity (violet accent,
  `LabsBadge`) instead of a silent `if (!flag) return null`. Per-experiment flags
  (`labs_*` prefix, e.g. `labs_cc_reconciliation`), no umbrella `labs` column.
  **Access is full-admin + household-admin only** (v12.6 correction — originally
  shipped as "any non-contractor member," tightened on request); enforced at
  *both* layers: `useLabsAccess.ts` gates the UI on `isAdmin || isHouseholdAdmin`,
  and — the layer that actually matters — RLS SELECT policies + the
  `can_act_on_expense()` SECURITY DEFINER function (the sole gate behind all 3
  matching RPCs) independently require the same role, so a direct RPC call
  can't bypass a hidden button. **Statements are admin-only and NOT
  household-scoped** (one card can cover multiple properties) —
  `credit_card_statements` carries no `household_id`. Matching/unmatching is
  **RPC-only** (`match_statement_line_item` / `unmatch_statement_line_item` /
  `bulk_match_statement_line_items`), never a client UPDATE, since "can this
  caller touch the target *expense*" isn't a clean RLS predicate on
  `statement_line_items` alone. Matching scoring (`statementMatching.ts`) is
  **client-side, no AI call** (amount dominant + date decay + vendor
  text-overlap tiebreaker). OCR (`extract-statement`) uses `detail:"high"`
  (unlike the "low" on receipt/invoice OCR — statements are dense, misreads
  costly) capped at 10 pages, and cross-checks extracted line-item years
  against the uploader-entered statement period (`statementDateRepair.ts`) to
  catch digit misreads — `extract-receipt`'s separate year-repair heuristic was
  also loosened to never "fix" a merely-old past date, only an impossible
  future one. No global "What's New" entry at v12.3 launch (household-gated,
  felt out of place in a global changelog); added retroactively at v12.5 once
  that felt wrong. v12.6 (this restriction) intentionally has **no** What's New
  entry — pure access-control correction, nothing new to announce.

## Deploy gotchas (learned the hard way)

1. **PR can lag your last push.** Always `git log origin/main..HEAD` before saying
   "deployed"; check the PR head SHA.
2. **Migrations don't self-apply** — a repo file means nothing until run in the SQL
   editor. When unsure of live state, give the user a `pg_policy`/`information_schema` query.
3. **Edge server-to-server auth**: for bot-to-bot, service-role key as Bearer + a
   shared secret (or explicit actor_id) in the body; for frontend-invoked functions,
   derive the actor from the caller's JWT. **Twilio webhooks**: validate
   X-Twilio-Signature against the **pinned public URL secret** — req.url is rewritten
   by the platform proxy and will never match.
4. **New Resend domain silently 403s** until DKIM/SPF/MX verified.
5. **RLS-referenced-table trap**: a table with RLS on but no policy for an op silently
   denies it — including inside another policy's EXISTS. Service role bypasses RLS
   entirely ⇒ every bot write needs code-side permission re-checks.
6. **Remote branch auto-deletes on PR merge** → `git remote prune origin` then plain
   `git push -u`. **Verify origin/main actually contains your review-fix commits after
   a merge** (the #68/#69 merges landed early commits only).
7. **email-command = 3 pieces**: SQL RPCs + `email-command` + a `KNOWN_COMMANDS` line
   in the LIVE `inbound-email` (don't wholesale-paste inbound-email — live copy drifted).
8. **WhatsApp sandbox limits**: participants re-join every 72h; business-initiated
   messages outside the 24h window are impossible without an approved template ⇒
   outbox rows go `skipped` (visible in `whatsapp_outbox` under admin SELECT).
   jsr.io is blocked in the cloud dev container — `deno check` needs an import map
   stubbing `jsr:@supabase/functions-js/edge-runtime.d.ts` (npm registry works).
9. **`ALTER DATABASE postgres SET app.* = ...` fails on hosted Supabase** — the
   SQL-editor role isn't the DB owner, so this 403s with `permission denied to
   set parameter`. This blocked BOTH the v12.2 WhatsApp cron and the older
   inactivity-reminder cron (neither GUC was ever actually set on this
   project). **Fix**: use a plain session-level `SET` (no special privileges
   needed for custom `class.name` GUCs) immediately followed by the
   `cron.schedule(...)` DO block, **in the same SQL-editor "Run"** — the cron
   job bakes the literal URL/secret into its stored command text via
   `format(...,%L,...)`, so the GUC only needs to exist for that one script
   execution, not persistently. Confirmed working on this project 2026-07-07.

## Migrations (in `supabase/migrations/`, chronological tail)

`…712 email_pending_activity` · `…714 attachment_inserts` ·
`…715 chat_mentions` (v12.0, applied) ·
**`…716 admin_edit_and_payment_method` ← confirm applied (v12.1)** ·
**`…717 whatsapp_integration` ← RUN THIS (v12.2)** ·
`…722 labs_cc_statement_reconciliation` (v12.3, applied) ·
**`…723 labs_household_admin_only` ← RUN THIS (v12.6)**

## Open items

1. **v12.2 manual deploy** (top of file) — **still the #1 blocker.** After SQL:
   verify the cron exists —
   `SELECT jobname FROM cron.job WHERE jobname = 'ledgerx-whatsapp-outbox-drain';`
   Zero rows means the drain was skipped and WhatsApp will never send, however
   green the migration looked. v13.19 added the loud WARNING for exactly this.
   Owner confirmed a verified Twilio account on 2026-07-31 but had **not yet
   set up a sender** — so establish sandbox-vs-production first.
2. **Production WhatsApp sender**: register via Twilio (Meta business verification),
   create UTILITY template `LedgerX: {{1}}` → approval → set `TWILIO_TEMPLATE_SID`,
   update `TWILIO_WHATSAPP_FROM` + webhook + `TWILIO_WEBHOOK_URL`.
3. ~~**`inbound-email` drift**~~ — **RESOLVED 2026-08-10.** The live copy was
   dumped and diffed line-by-line against the repo: the repo is a **strict
   superset**, nothing existed only in the dashboard (the `KNOWN_COMMANDS`
   patch was already committed). Live was wholesale-replaced with the repo
   copy at `fb9d0e4` and verified. **The "diff before pasting, never
   wholesale-replace" warning no longer applies to this function.**
4. **v12.2 known minors**: bot leaves image width/height null (app tolerates);
   invoice `category_id` not set by bot (admin reassigns later — same as email
   inbox); expense-related emails ignore the channel pref (documented, by design);
   sandbox notifications outside the 24h window are `skipped` until a template exists.
5. **`ashesh.shah@gmail.com` = Andy's sender email?** — confirm intentional.
6. **`.claude/ARCHITECTURE.md` stale** (predates contractors/invoices/estimates/
   notifications/email-commands/mentions/WhatsApp).

## Resume checklist

1. Read CLAUDE.md (auto) + this file.
2. `git fetch origin main && git log origin/main --oneline -8`; check open PRs.
3. Confirm live version at `https://ledger.90ten.life` footer.
4. Work on branch `claude/add-setup-for-all-users-ZsXaT`; follow version-bump /
   i18n(en+pt-BR) / README×2 / releaseNotes+emoji rules in CLAUDE.md; push via PR.
