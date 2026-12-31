/**
 * Guards the deploy pipeline.
 *
 * This project's recurring failure has never been bad code — it is a correct
 * fix reaching only some of the places it had to reach, with nothing saying
 * so. v13.9 shipped its VPS half and not its edge half and PDF receipts came
 * back blank for a month; whatsapp-send 401'd once a minute for weeks because
 * a dashboard toggle was never flipped. Both were hand steps. These assertions
 * exist so the automation that replaced them cannot quietly rot.
 */

import { readFileSync } from 'node:fs';
import { test, eq } from './harness';

const WF = readFileSync('.github/workflows/deploy.yml', 'utf8');

/** The body of one top-level job, from its key to the next job key. */
function job(name: string): string {
  const start = WF.indexOf(`\n  ${name}:\n`);
  if (start === -1) throw new Error(`job ${name} not found in deploy.yml`);
  const next = WF.slice(start + 1).search(/\n {2}[a-z][a-z-]*:\n/);
  return next === -1 ? WF.slice(start) : WF.slice(start, start + 1 + next);
}

test('deploy still gates on the verify job and on main', () => {
  // Security review S5: only a push to main that passed verification deploys.
  const d = job('deploy');
  eq(d.includes('needs: verify'), true);
  eq(d.includes("if: github.event_name == 'push' && github.ref == 'refs/heads/main'"), true);
});

test('the edge-function job never runs from a pull request', () => {
  // It holds a deploy token, so a PR from a fork must not be able to reach
  // it. Asserted on intent rather than an exact string, because the gate also
  // allows workflow_dispatch and will keep growing.
  const e = job('edge-functions');
  eq(e.includes('needs: verify'), true);
  const cond = e.slice(e.indexOf('if:'), e.indexOf('runs-on:'));
  if (!cond.includes("refs/heads/main")) {
    throw new Error('edge-functions is no longer restricted to main');
  }
  if (cond.includes('pull_request')) {
    throw new Error('edge-functions can be reached by a pull request — it holds a deploy token');
  }
  // A push that is not to main must not qualify.
  if (!/github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/.test(cond)) {
    throw new Error('the push arm of the gate no longer requires main');
  }
});

test('a manual dispatch can deploy functions but never the frontend', () => {
  // The bootstrap trigger: functions already on main when the automation
  // arrived are never picked up by a diff, so there has to be a way to ask.
  // It must not also re-ship the site, which has its own verified artifact.
  eq(WF.includes('workflow_dispatch:'), true);
  eq(job('edge-functions').includes('workflow_dispatch'), true);
  if (job('deploy').includes('workflow_dispatch')) {
    throw new Error('a manual dispatch would redeploy the frontend — it should only touch edge functions');
  }
});

test('the VPS poller is deployed from the repo, not by hand', () => {
  if (!WF.includes('scripts/poll_email_inbox.py')) {
    throw new Error('deploy.yml no longer copies the poller — it is back to being a hand step');
  }
  // Copying it is not enough: a syntactically broken poller fails silently
  // into a cron log, so the deploy has to prove it imports.
  if (!/py_compile .*poll_email_inbox\.py/.test(WF)) {
    throw new Error('poller is copied but never compile-checked on the VPS');
  }
  // Must use the venv cron runs it under; system python3 lacks PyMuPDF.
  if (!WF.includes('/opt/ledgerx/venv/bin/python3 -m py_compile')) {
    throw new Error('poller compile check must use the venv, not system python3');
  }
});

test('edge functions are deployed and cannot run without their token', () => {
  eq(WF.includes('edge-functions:'), true);
  // Skipping cleanly when the secret is absent is what makes this safe to
  // merge before the token exists.
  if (!WF.includes("secrets.SUPABASE_ACCESS_TOKEN != ''")) {
    throw new Error('edge-functions job does not check for its token — it would fail the deploy when unset');
  }
  if (!/config\\?\.toml/.test(WF)) {
    throw new Error('a config.toml change must redeploy every function — it carries verify_jwt');
  }
});

test('no secret is interpolated directly into a run block', () => {
  // `${{ secrets.X }}` inside `run:` splices the value into the shell. Passing
  // it through `env:` keeps it out of the command line and out of any trace.
  const runBlocks = WF.split(/\n\s+- /).filter((b) => /\n\s+run: \|/.test(b));
  const bad: string[] = [];
  for (const b of runBlocks) {
    const body = b.slice(b.indexOf('run: |'));
    for (const m of body.matchAll(/\$\{\{\s*(secrets\.[A-Z_]+|steps\.[^}]*outputs[^}]*)\s*\}\}/g)) {
      bad.push(m[1]);
    }
  }
  if (bad.length) {
    throw new Error(`interpolated into a shell body instead of passed via env: ${bad.join(', ')}`);
  }
});

test('the pinned host key is still required', () => {
  // Trust-on-first-use was removed deliberately; a missing pin must refuse to
  // deploy rather than silently accept whatever answers on that IP.
  eq(WF.includes('VPS_HOST_KEY'), true);
  eq(WF.includes('StrictHostKeyChecking yes'), true);
});
