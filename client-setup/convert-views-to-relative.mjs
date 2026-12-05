#!/usr/bin/env node
/**
 * convert-views-to-relative.mjs — the one-time upgrade that ends the nightly re-stamp.
 *
 * Owner: act:5b51ecf1. Ledger row F-9 (docs/cowork-capabilities.md).
 *
 * WHAT AND WHY. The first-party Cowork connector can only write literal calendar
 * dates into view filters, so a fresh build's four dated views rot daily unless a
 * run re-stamps them — the system's most fragile mechanism, and the source of a
 * silent-staleness failure class (one view once went ten days stale, undetected).
 * Notion's own REST API, unlike the connector, stores RELATIVE date values
 * ("today", "one_month_from_now", "one_week_ago") and keeps them live — proven by
 * a two-day freeze test, 2026-07-26/27. This script performs the one-time
 * conversion of the four dated views on Actions from absolute to relative.
 * After it runs, the daily run (v0.1.13+) detects the relative values and leaves
 * those views alone, forever.
 *
 * Run it once per build: against the reference build now; against a client's
 * build at onboarding (their token — the same NOTION_TOKEN the extender uses,
 * which never leaves their machine).
 *
 * Usage:
 *   node scripts/convert-views-to-relative.mjs [--db <database_id>] [--dry-run]
 *
 * Token: $NOTION_TOKEN, else ~/.notion-pat-token.
 * Default --db is the reference build's Actions database (id unchanged by the rename).
 *
 * Discipline encoded here (do not remove):
 *  - Every write goes through the shared write-then-verify verb
 *    (scripts/lib/verified-write.mjs, act:350304af): INDEPENDENT re-read of
 *    the stored filter, never the PATCH response (F-4: a write's own echo has
 *    lied before). The helper throws on mismatch; this script catches per
 *    view so all four verdicts are reported before the failing exit.
 *  - The stored filter must contain the expected relative token AND no residual
 *    yyyy-mm-dd anywhere — a half-converted nested filter is worse than none.
 *  - Property IDs are preserved from the live filter, never re-derived by name.
 */

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  verifiedWrite,
  VerificationError,
  UnverifiedStateError,
  containsRelativeToken,
  literalDatesIn,
} from './lib/verified-write.mjs';

const NOTION = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';
// The reference build's Actions database. The id is unchanged by the object
// model's rename (D23, 2026-07-31): the database was renamed from `Next Actions`
// to `Actions` in place — a title write, never a new database — so every
// recorded address for it still resolves. A client build passes --db.
const DEFAULT_DB = 'e5419208-816f-4952-958b-30027a35c2b4'; // reference build — Actions

/** view name → the relative token that replaces every literal date in its filter
 *
 * ⚠ These are exact view names and this script runs at EVERY client build (the
 * setup skill hands off to it). A name that has drifted does not degrade — it
 * prints "view not found", converts the other three, and exits 1, leaving one
 * view rotting on a literal date while the build reads as nearly-done. The
 * rename to `Actions — by context` landed 2026-08-01; the names below and the
 * view table in docs/notion-structure.md are the same list and move together.
 *
 * Deliberately strict about the OLD name: a build still carrying the pre-D23
 * spelling of the by-context board has not been migrated, and this script says
 * so loudly rather than quietly accepting both vocabularies. */
const PLAN = {
  'Actions — by context': 'today',
  'Later (scheduled to return)': 'today',
  'Due soon': 'one_month_from_now',
  'Done (recently)': 'one_week_ago',
};

const ABS_DATE = /^\d{4}-\d{2}-\d{2}/;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const dbFlag = args.indexOf('--db');
const DB = dbFlag !== -1 ? args[dbFlag + 1] : DEFAULT_DB;

function token() {
  if (process.env.NOTION_TOKEN) return process.env.NOTION_TOKEN.trim();
  try {
    return readFileSync(join(homedir(), '.notion-pat-token'), 'utf8').trim();
  } catch {
    console.error('No NOTION_TOKEN env var and no ~/.notion-pat-token file.');
    process.exit(1);
  }
}
const TOKEN = token();

async function api(method, path, body) {
  const res = await fetch(`${NOTION}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  }
  return json;
}

/** Deep-walk a filter; replace literal-date comparator values with the token.
 *  Only touches values inside a `date` comparator that look like yyyy-mm-dd;
 *  is_empty / booleans / selects / property ids all pass through untouched. */
function relativize(node, tokenWord, stats) {
  if (Array.isArray(node)) return node.map((n) => relativize(n, tokenWord, stats));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === 'date' && v && typeof v === 'object') {
        const d = {};
        for (const [op, val] of Object.entries(v)) {
          if (typeof val === 'string' && ABS_DATE.test(val)) {
            d[op] = tokenWord;
            stats.replaced++;
          } else {
            d[op] = val;
          }
        }
        out[k] = d;
      } else {
        out[k] = relativize(v, tokenWord, stats);
      }
    }
    return out;
  }
  return node;
}

const results = [];
let failures = 0;

const list = await api('GET', `/views?database_id=${DB}`);
const views = [];
for (const v of list.results ?? []) {
  const full = await api('GET', `/views/${v.id}`);
  views.push(full);
}

for (const [name, tokenWord] of Object.entries(PLAN)) {
  const view = views.find((v) => v.name === name);
  if (!view) {
    console.error(`✗ view not found on this database: "${name}" — nothing changed for it`);
    failures++;
    continue;
  }
  const before = JSON.stringify(view.filter ?? null);
  const stats = { replaced: 0 };
  const newFilter = relativize(view.filter, tokenWord, stats);

  if (stats.replaced === 0) {
    const alreadyRelative = before.includes(`"${tokenWord}"`);
    results.push({ name, status: alreadyRelative ? 'already-relative' : 'no-literal-dates-found', before });
    if (!alreadyRelative) failures++; // a dated view with neither a date nor the token is a surprise
    continue;
  }

  if (dryRun) {
    results.push({ name, status: `DRY-RUN would replace ${stats.replaced} literal(s) with "${tokenWord}"` });
    continue;
  }

  try {
    await verifiedWrite({
      label: `view "${name}" filter → relative "${tokenWord}"`,
      write: () => api('PATCH', `/views/${view.id}`, { filter: newFilter }),
      read: () => api('GET', `/views/${view.id}`),
      expect: (check) => {
        if (!containsRelativeToken(check.filter, tokenWord)) {
          return `token "${tokenWord}" absent from the stored filter: ${JSON.stringify(check.filter ?? null).slice(0, 200)}`;
        }
        const residual = literalDatesIn(check.filter);
        if (residual.length) return `residual literal date(s) remain: ${residual.join(', ')}`;
        return true;
      },
    });
    const q = await api('POST', `/views/${view.id}/queries`, {});
    const rows = (q.results ?? []).length;
    results.push({ name, status: `CONVERTED — ${stats.replaced} literal(s) → "${tokenWord}", read-back verified, ${rows}${q.has_more ? '+' : ''} row(s)` });
  } catch (err) {
    if (err instanceof VerificationError || err instanceof UnverifiedStateError) {
      failures++;
      results.push({ name, status: `⚠ ${err.message}` });
    } else {
      throw err;
    }
  }
}

console.log(`\nconvert-views-to-relative — db ${DB}${dryRun ? ' (dry run)' : ''}`);
for (const r of results) console.log(`  ${r.name}: ${r.status}`);
if (failures) {
  console.error(`\nFAIL: ${failures} view(s) not cleanly converted. Fix before trusting self-maintenance.`);
  process.exit(1);
}
console.log(dryRun
  ? '\nDry run complete — nothing written. Re-run without --dry-run to convert.'
  : '\nAll four dated views verified. The re-stamp is now a no-op for this build.');
