#!/usr/bin/env node
/**
 * build-home-surface.mjs — the client build path for the home surface (Lily's
 * every-morning page).
 *
 * Owner: act:896ded69. Specification: docs/skin/home-build-record.md (the page as
 * built on the reference build, every block and view); design of record:
 * docs/skin/skin-spec.md. Run at the build sitting with the client's PAT, the way
 * scripts/convert-views-to-relative.mjs is.
 *
 * WHAT AND WHY. The home surface was hand-assembled once on the reference build
 * (2026-07-27); nothing could reproduce it for a client. This script is that
 * reproduction — the REST pass of a deliberately TWO-PHASE build:
 *
 *   Phase 1 (this script): everything Notion's public REST API can do — the
 *     filing-room move (all six databases, System pulse included, and the
 *     Someday / Maybe page), the page skeleton, the Weekly Review page placed
 *     in the footer, the Weekly Review page's own dress (a "ready when you
 *     are" twin at its top, the door intro, eight numbered folded steps, the
 *     "Last time" toggle at its foot), all twelve linked views (relative-token
 *     filters included; the staleness sentinel and both review cards as
 *     title-less gallery cards), mechanical Surfaced seeding, the icon —
 *     finishing in the named state REST-COMPLETE. The System pulse database
 *     itself is SETUP's to create (core v0.1.15, act:ac728379, extending
 *     act:f4057d14's ownership rule); this script verifies its schema and
 *     stops if it is missing.
 *   Phase 2 (a conversation in the client's Claude app — "Cowork" before the
 *     2026-09-16 merge — driven by the handover file this script emits):
 *     the one thing REST still cannot do — put a linked view INSIDE a toggle
 *     (create_database accepts only a page parent and only an after_block
 *     position on that page; a block re-parent PATCH is a silent no-op; gap
 *     ledger F-18, re-probed 2026-11-06). So the home page's seven toggle
 *     views are STAGED at the page bottom, the review page's views wait beside
 *     their numbered steps, and the connector's update_content tucks them in.
 *     Then the hand pass (docs/skin/ui-authoring-playbook.md) finishes it.
 *
 *   ★ What changed 2026-11-06 (first live run, act:13ad004c): three things the
 *     2026-07-29 probes recorded as impossible work over REST today, each
 *     executed on a scratch page and read back — a page MOVES with the
 *     dedicated `POST /pages/{id}/move` (the old probe used `PATCH parent`,
 *     which still no-ops; a moved page lands at the END of its new parent),
 *     a block append accepts `position: start` and `position: after_block`
 *     (so blocks can be prepended and inserted mid-page), and a `link_to_page`
 *     block can be created inside a toggle. So the two page-link moves that
 *     used to be unproven connector steps are now REST writes, verified here.
 *
 * Do not "fix" the two-phase shape by trusting a green write on a block
 * re-parent: this codebase has caught FIVE silent-success no-ops on this
 * platform. Every write below is verified by an independent read (F-4).
 *
 * WHERE THE VERIFYING LIVES (changed 2026-07-29, act:5502f21b). Those read-backs
 * used to be hand-rolled here; this script's logic was in fact the working
 * reference the shared write-then-verify verb was designed against
 * (scripts/lib/verified-write.mjs, act:350304af). They now run THROUGH that
 * verb, so there is ONE verification implementation instead of two. Note
 * carefully what the lib does and does not answer: it answers "did this write
 * LAND", which is narrower than "is this view's membership CORRECT". The
 * three-way count below answers the second question, independently, and stays.
 *
 * HARD RULES ENCODED HERE (do not remove):
 *  - This script NEVER creates a workspace-level page. Workspace-root pages can
 *    be neither archived nor re-parented via the API — a mistake there is
 *    permanent. Everything is created under --page, so the whole run stays
 *    reversible (archive the created children, done). The filing-room creation
 *    VERIFIES its own parent before any database is moved into it, so F-19's
 *    rule is mechanical here and not merely written down.
 *  - Verification is by independent re-read, never by the write's response, and
 *    it goes through the shared verb — an unverified write should be hard to
 *    express here, not merely discouraged.
 *  - Row and block writes verify in ONE batched read (createWriteBatch), never
 *    one read per item. Two batches cover this build: the Surfaced seeding
 *    (verified by a query this script already had to make) and the whole page
 *    structure (verified by the children fetch the self-check already had to
 *    make) — so the batching costs zero extra round-trips and removes one per
 *    seeded row. ⚠ The famous ten-per-hour ceiling (ledger row F-17) is
 *    measured on the CONNECTOR's query tools, not on this channel — that row
 *    says plain fetch is unmetered — so do not justify the batching by F-17
 *    here. It is the daily run, not this script, that faces that wall; the
 *    reason here is round-trips against REST's own rate limit and one shared
 *    idiom for verification.
 *  - The 2-day staleness threshold is encoded twice ON PURPOSE (sentinel view
 *    filter + Pulse message formula): one designed threshold, two enforcing
 *    layers — change both together. The review card's 7-day appear threshold
 *    follows the same pattern (card view filter + Review pulse formula's
 *    silence boundary) — change both together there too. The card's 14-day
 *    wording shift is formula-only by design (it changes what the card says,
 *    never whether it shows).
 *  - The three-way count check derives each view's membership three independent
 *    ways (stored view filter / literal-date query re-derived from the spec /
 *    client-side predicate over raw rows). The redundancy IS the check — do not
 *    DRY it into one derivation.
 *
 * Usage:
 *   node scripts/build-home-surface.mjs --page <my-system-page-id> --name <ClientFirstName>
 *        [--dry-run] [--handover <path>] [--client-run]
 *
 * --client-run forces the client's Terminal tail (no file paths, no "next step"
 * line — the launcher prints its own). It is also chosen by itself when the
 * script runs from a copy with no repo beside it, which is how the launcher
 * runs it (see IN_WORKSHOP below).
 *
 * Token: $NOTION_TOKEN, else ~/.notion-pat-token. Treat it as a full-workspace key;
 * on a client build it is the client's PAT and never leaves their machine.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  verifiedWrite,
  createWriteBatch,
  VerificationError,
  UnverifiedStateError,
  sameId,
  iconIdentity,
  idToNameMap,
  nameifyFilter,
  filtersSemanticallyEqual,
  semanticallyEqual,
  literalDatesIn,
} from './lib/verified-write.mjs';

const NOTION = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';

// ---------- CLI ----------
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const dryRun = args.includes('--dry-run');
const PAGE = flag('--page');
const NAME = flag('--name');
const today = new Date();
const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
const TODAY = iso(today);
const HANDOVER_PATH = flag('--handover') ?? `home-surface-handover-${TODAY}.md`;
// WHO IS READING THE TERMINAL. In the workshop (this repo, Oren at the keyboard)
// the closing lines name the handover file and the playbook. Under the client
// launcher (scripts/client-setup.sh) the script runs from a copy in a temporary
// folder with nothing of the repo beside it, the client reads every line, the
// handover file is deleted moments later, and the launcher prints its own last
// lines (bench 2026-12-05, act:d748079b). The repo's own UI playbook sitting
// beside the script is the tell; --client-run forces the client tail anyway.
const IN_WORKSHOP = !args.includes('--client-run')
  && existsSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'skin', 'ui-authoring-playbook.md'));
// Under the launcher an unexpected error (an HTTP failure, a dropped network)
// would otherwise end in Node's stack trace, which prints the temporary folder
// and the script's own file names to the client (refute read, 2026-12-05). The
// message alone is enough for whoever helps; the launcher says the rest.
if (!IN_WORKSHOP) {
  const quiet = (err) => {
    console.error(`✗ stopped: ${err?.message ?? err}`);
    process.exit(1);
  };
  process.on('uncaughtException', quiet);
  process.on('unhandledRejection', quiet);
}

if (!PAGE || !NAME) {
  console.error('Usage: build-home-surface.mjs --page <my-system-page-id> --name <ClientFirstName> [--dry-run] [--handover <path>] [--client-run]');
  console.error('--page is required: everything is created UNDER it (never at workspace root).');
  process.exit(1);
}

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
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${NOTION}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 429 && attempt < 4) {
      const wait = Number(res.headers.get('retry-after') ?? 1) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json).slice(0, 400)}`);
    return json;
  }
}

async function listAll(path, body) {
  const results = [];
  let cursor;
  do {
    const page = body !== undefined
      ? await api('POST', path, { ...body, start_cursor: cursor })
      : await api('GET', `${path}${path.includes('?') ? '&' : '?'}page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    results.push(...(page.results ?? []));
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return results;
}

// ---------- verification: the lib verifies, this decides how a failure sounds ----------
// The write-then-verify logic lives in the lib; the only local decision is what a
// verification failure DOES here. During the build phases it stops the run — the
// same "✗ … Stopping." these sites printed when they rolled their own read-backs
// — because a half-built page must never reach the connector pass. (Inside the
// self-check the policy differs: see drillWrite, which records instead of exits,
// so every self-check line is reported before the verdict.)
function stopOnVerificationFailure(err) {
  if (err instanceof VerificationError || err instanceof UnverifiedStateError) {
    console.error(`✗ ${err.message}`);
    console.error('  Stopping. The page is in an unverified state — do NOT run the connector pass on it.');
    process.exit(1);
  }
  throw err; // a thrown WRITE (HTTP 400, network) is already loud; don't dress it up
}
const mustWrite = (spec) => verifiedWrite(spec).catch(stopOnVerificationFailure);
const mustVerifyBatch = (batch, read, opts) => batch.verify(read, opts).catch(stopOnVerificationFailure);

// ---------- content constants (transcribed from the reference build, 2026-07-27/28) ----------
const rt = (content, annotations) => ({ type: 'text', text: { content }, ...(annotations ? { annotations } : {}) });
const bold = { bold: true };
// A section label: the noun in default weight, its scent (the counts) in a gray
// run on the same line (mock change 11, 2026-11-06). The daily run rewrites the
// same two runs.
const labelRuns = ({ noun, scent }) => (scent ? [rt(noun), rt(` · ${scent}`, { color: 'gray' })] : [rt(noun)]);
const labelText = ({ noun, scent }) => (scent ? `${noun} · ${scent}` : noun);

// ★ A block's TEXT, not just its type (act:86a34002) — the plain text of its
// rich_text runs, or null for a block that carries none. Defined up here because
// preflight reads the Weekly Review page's headings with it.
const blockText = (block) => {
  const body = block && block.type ? block[block.type] : null;
  const runs = body && Array.isArray(body.rich_text) ? body.rich_text : null;
  return runs ? runs.map((r) => r.plain_text ?? r.text?.content ?? '').join('') : null;
};

const monthAdd = (dt, n) => { const d2 = new Date(dt); d2.setMonth(d2.getMonth() + n); return d2; };
const dayAdd = (dt, n) => { const d2 = new Date(dt); d2.setDate(d2.getDate() + n); return d2; };
const ONE_MONTH_FROM_NOW = iso(monthAdd(today, 1));

// No time of day and no date line on the page (Oren, 2026-11-06): a 5 AM "Good
// morning" is wrong every evening, and a bare date reads as "today" exactly when
// the runs have stopped. The status note dates itself; the greeting is static.
const WEEKDAY = today.toLocaleDateString('en-US', { weekday: 'long' });

// The capture card only INVITES. "Claude will sort these" was a future promise in
// fixed text, and fixed text outlives a stopped Claude (usability seat, 2026-11-06).
const CAPTURE_CALLOUT = [
  rt('Catch a thought', bold),
  rt('\nTap the button, or just tell Claude. It\'s safe the moment it\'s in.', { color: 'gray' }),
];
const SIGNPOST = 'Looking for something? Tap 🔍 and search in your own words — I keep what you originally wrote.';

// The Weekly Review page's dress (decided 2026-11-06: the page is a COMPANION to
// the review conversation, and the weekly-review skill names each step the way
// its heading reads here, number included — change both together).
const REVIEW_DOOR = [
  rt('Your review is a conversation.', bold),
  rt(' Open Claude and say "let\'s do my review". About fifteen minutes, one step at a time, and we start with what got done.'),
];
const REVIEW_STEPS = [
  { n: 1, label: '1 · What got done', scent: 'this past week' },
  { n: 2, label: '2 · Still in your inbox' },
  { n: 3, label: '3 · Projects with no next step' },
  { n: 4, label: '4 · Your projects' },
  { n: 5, label: '5 · Waiting on other people' },
  { n: 6, label: '6 · Coming up', scent: 'due soon, and things coming back' },
  { n: 7, label: '7 · Someday — anything ripe?' },
  { n: 8, label: '8 · Plans that slipped, and one question' },
];
// Which step each of setup's linked views belongs under, by the view's name
// (docs/notion-structure.md, Views — complete). The connector pass moves each
// view into its step; this map is the handover's instruction, not a REST write.
const REVIEW_VIEW_STEP = {
  'Done (recently)': 1, 'To process': 2, '⚠ These need a next step': 3, 'Stalled': 3, '⚠ Stalled — needs a next action': 3,
  'Active projects': 4, 'Waiting for': 5, 'Due soon': 6, 'Later (scheduled to return)': 6,
  'Someday — actions': 7, 'Someday — projects': 7,
};
// The kill switch's card (docs/plans/scheduled-task-delivery.md, layer 3; built
// 2026-11-06). Folded in the footer, not beside the check-in card: a standing
// note on the first screen would ask nothing of her on every healthy day. Static
// on purpose — it names the one task every build has and the platform's own
// switch ("Scheduled" in the left sidebar — help centre, read 2026-11-06), so no
// run has to keep it true. ⚑ The exact clicks are documentation until the bench
// sees them (act:2cfd8079).
const PAUSE_LABEL = 'What runs by itself — and how to pause it';
const PAUSE_LINES = [
  'Every morning Claude tidies up on its own: it files what you\'ve caught, brings back what\'s due, and rewrites the note at the top of this page. It runs even with your computer shut.',
  'To pause it: open Claude, click Scheduled in the sidebar, choose Daily tidy-up, and pause it. The same place turns it back on. Pausing never loses anything — what you catch waits in your Inbox until it runs again.',
  'Not sure it\'s running? If Claude ever goes two days without checking in, the top of this page says so, with a way to tell whoever looks after your system.',
];
const LAST_TIME_LABEL = 'Last time — no review yet';
const LAST_TIME_BODY = 'After each review, Claude leaves a short note here of what changed and what you wanted to make sure happened, so next week starts from it.';
// The button's place, INSIDE the capture card (Oren put the button there at the
// 2026-12-05 bench, and it reads better than under it). The client can see this
// line between the build and the hand pass, so it is in her words (the voice
// skill's floor), not the builder's — it used to name "Job 1 in the UI playbook".
const PLACEHOLDER = 'The button arrives in a minute. Until then, just tell Claude.';
const STAGING_MARKER = '⚙ Staging — the lists below this line get tucked into their sections by the connector pass (see the handover file). Nothing below here is lost; it is waiting to be moved.';

// The System pulse's two formulas (Pulse message, Review pulse) are CREATED BY
// SETUP — literal strings live in docs/notion-structure.md's Build specification
// (core v0.1.15+). This script verifies the properties exist and proves the
// BEHAVIOR by drilling both formulas in the self-check; it never compares stored
// expressions (the platform compiles prop() refs to internal ids on store, so a
// string comparison would always false-fail).

// ---------- the eleven views ----------
// Each spec carries THREE independent derivations of membership (see header).
// viewFilter uses live relative tokens (the whole point — F-9's REST-side answer);
// queryFilter uses literal dates computed at check time; predicate reads raw rows.
//
// The statuses that mean "not on her plate right now." `Done` is the finished
// one; `Someday` and `On hold` arrived with the object model (D23, 2026-08-01)
// and are the reason the carried view needs an explicit exclusion at all.
const PARKED_OR_DONE = ['Done', 'Someday', 'On hold'];
// ⚠ There is no inbox list on the home page any more (Oren, 2026-11-06). It showed
// rows waiting for Claude, which ask nothing of her, plus rows Claude could not
// read, which the status note now names and links to directly. The instant
// receipt is the page the capture button opens.
//
// `layout: 'gallery'` with Name left out of `visible` is the title-less card
// (accepted and read back over REST 2026-11-06; how an EMPTY gallery renders on a
// phone is eyes-on owed — act:13ad004c). `page: 'review'` builds the view on the
// Weekly Review page instead of the home page.
const VIEW_SPECS = [
  {
    // Directly under the greeting: empty on a healthy day, and when it fires it
    // outranks everything below it. The second card property is the maintainer
    // mailto link — a formula, so it works when Claude has stopped.
    key: 'sentinel', name: 'in case I go quiet', source: 'pulse', staged: false, anchor: 'greeting', layout: 'gallery',
    viewFilter: { property: 'Last checked', date: { before: 'yesterday' } },
    sorts: null,
    visible: ['Pulse message', 'Send a note'],
    queryFilter: () => ({ property: 'Last checked', date: { before: iso(dayAdd(today, -1)) } }),
    predicate: (r) => { const d = dateVal(r, 'Last checked'); return !!d && d < iso(dayAdd(today, -1)); },
  },
  {
    // ⚠ The parked exclusions are here for the same reason they are on `carried`
    // (D23, 2026-08-01), and they close a window the daily run cannot: the run
    // sets `Surfaced` once and clears it on the rows it did not pick, so a row
    // surfaced this morning and parked at noon keeps its tick until TOMORROW's
    // run. Nothing unticks it in between, and "Right now" is the one list on the
    // page that claims to be current. The filter costs nothing and makes the
    // invariant structural instead of dependent on a run happening.
    key: 'right_now', name: 'Right now', source: 'na', staged: false, anchor: 'lead',
    viewFilter: {
      and: [
        { property: 'Surfaced', checkbox: { equals: true } },
        { property: 'Done?', checkbox: { equals: false } },
        ...PARKED_OR_DONE.map((s) => ({ property: 'Status', select: { does_not_equal: s } })),
      ],
    },
    sorts: [{ property: 'Context', direction: 'ascending' }],
    visible: ['Name', 'Context', 'Due'],
    queryFilter: () => ({
      and: [
        { property: 'Surfaced', checkbox: { equals: true } },
        { property: 'Done?', checkbox: { equals: false } },
        ...PARKED_OR_DONE.map((s) => ({ property: 'Status', select: { does_not_equal: s } })),
      ],
    }),
    predicate: (r) => checkbox(r, 'Surfaced') && !checkbox(r, 'Done?') && !PARKED_OR_DONE.includes(sel(r, 'Status')),
  },
  {
    key: 'held_back', name: "The rest of your actions", source: 'na', staged: true, toggle: 'held',
    viewFilter: {
      and: [
        { property: 'Status', select: { equals: 'Active' } },
        { property: 'Surfaced', checkbox: { equals: false } },
        { property: 'Done?', checkbox: { equals: false } },
        { or: [{ property: 'Defer', date: { is_empty: true } }, { property: 'Defer', date: { on_or_before: 'today' } }] },
      ],
    },
    sorts: [{ property: 'Due', direction: 'ascending' }],
    visible: ['Name', 'Context', 'Due'],
    queryFilter: () => ({
      and: [
        { property: 'Status', select: { equals: 'Active' } },
        { property: 'Surfaced', checkbox: { equals: false } },
        { property: 'Done?', checkbox: { equals: false } },
        { or: [{ property: 'Defer', date: { is_empty: true } }, { property: 'Defer', date: { on_or_before: TODAY } }] },
      ],
    }),
    predicate: (r) => sel(r, 'Status') === 'Active' && !checkbox(r, 'Surfaced') && !checkbox(r, 'Done?') && (!dateVal(r, 'Defer') || dateVal(r, 'Defer') <= TODAY),
  },
  {
    // ⚠ The three status exclusions are one rule, not three: a carried item is a
    // plan of HERS that slipped, so a step she has since parked must not reappear
    // on the front page wearing that word. Before the object model gave Actions a
    // parked status (2026-08-01) `Status ≠ Done` was the whole of it, because Done
    // was the only way out — now `Someday` and `On hold` are two more, and a
    // someday action still carrying last month's Planned date would otherwise read
    // as "you meant to do this and didn't." Keep this in step with the daily run's
    // own parked-status exclusion (core/skills/daily-run/SKILL.md, the carried
    // definition) — they are the same rule stated in two places by necessity.
    key: 'carried', name: 'Planned for an earlier day', source: 'na', staged: true, toggle: 'carried',
    viewFilter: {
      and: [
        { property: 'Planned', date: { before: 'today' } },
        { property: 'Status', select: { does_not_equal: 'Done' } },
        { property: 'Status', select: { does_not_equal: 'Someday' } },
        { property: 'Status', select: { does_not_equal: 'On hold' } },
        { property: 'Done?', checkbox: { equals: false } },
      ],
    },
    sorts: [{ property: 'Planned', direction: 'ascending' }],
    visible: ['Name', 'Planned'],
    queryFilter: () => ({
      and: [
        { property: 'Planned', date: { before: TODAY } },
        { property: 'Status', select: { does_not_equal: 'Done' } },
        { property: 'Status', select: { does_not_equal: 'Someday' } },
        { property: 'Status', select: { does_not_equal: 'On hold' } },
        { property: 'Done?', checkbox: { equals: false } },
      ],
    }),
    predicate: (r) => { const p = dateVal(r, 'Planned'); return !!p && p < TODAY && !PARKED_OR_DONE.includes(sel(r, 'Status')) && !checkbox(r, 'Done?'); },
  },
  {
    key: 'in_motion', name: 'In motion', source: 'projects', staged: true, toggle: 'inmotion',
    viewFilter: { property: 'Status', select: { equals: 'Active' } },
    sorts: [{ property: 'Name', direction: 'ascending' }],
    visible: ['Name', 'Due'],
    queryFilter: () => ({ property: 'Status', select: { equals: 'Active' } }),
    predicate: (r) => sel(r, 'Status') === 'Active',
  },
  {
    key: 'due_soon', name: 'Due soon', source: 'na', staged: true, toggle: 'coming',
    viewFilter: { and: [{ property: 'Due', date: { on_or_before: 'one_month_from_now' } }, { property: 'Status', select: { does_not_equal: 'Done' } }] },
    sorts: [{ property: 'Due', direction: 'ascending' }],
    visible: ['Name', 'Due', 'Context', 'Project'],
    queryFilter: () => ({ and: [{ property: 'Due', date: { on_or_before: ONE_MONTH_FROM_NOW } }, { property: 'Status', select: { does_not_equal: 'Done' } }] }),
    predicate: (r) => { const d = dateVal(r, 'Due'); return !!d && d <= ONE_MONTH_FROM_NOW && sel(r, 'Status') !== 'Done'; },
  },
  {
    key: 'coming_back', name: 'Later (scheduled to return)', source: 'na', staged: true, toggle: 'coming',
    viewFilter: { property: 'Defer', date: { after: 'today' } },
    sorts: [{ property: 'Defer', direction: 'ascending' }],
    visible: ['Name', 'Defer', 'Project'],
    queryFilter: () => ({ property: 'Defer', date: { after: TODAY } }),
    predicate: (r) => { const d = dateVal(r, 'Defer'); return !!d && d > TODAY; },
  },
  {
    key: 'waiting', name: 'Waiting on others', source: 'na', staged: true, toggle: 'coming',
    viewFilter: { property: 'Status', select: { equals: 'Waiting' } },
    sorts: [{ property: 'Notes', direction: 'ascending' }],
    visible: ['Name', 'Notes', 'Project'],
    queryFilter: () => ({ property: 'Status', select: { equals: 'Waiting' } }),
    predicate: (r) => sel(r, 'Status') === 'Waiting',
  },
  {
    // Groceries — the one list that earns a place on the home page, because the
    // moment it is used is one-handed in a shop and a scroll past a reading list
    // is the failure (D23 §7). The other three lists live on the Lists database
    // in the filing room. `Done?` is deliberately NOT a visible column: ticking
    // happens on the row and the row leaves the view, and a checkbox column here
    // would make a grocery list read like a task list.
    key: 'groceries', name: 'Groceries', source: 'lists', staged: true, toggle: 'groceries',
    viewFilter: {
      and: [
        { property: 'List', select: { equals: 'Groceries' } },
        { property: 'Done?', checkbox: { equals: false } },
      ],
    },
    sorts: [{ property: 'Added', direction: 'ascending' }],
    visible: ['Name', 'Notes'],
    queryFilter: () => ({
      and: [
        { property: 'List', select: { equals: 'Groceries' } },
        { property: 'Done?', checkbox: { equals: false } },
      ],
    }),
    predicate: (r) => sel(r, 'List') === 'Groceries' && !checkbox(r, 'Done?'),
  },
  {
    // The review card — "ready when you are" (act:ac728379; design of record:
    // docs/skin/skin-spec.md, review-trigger section). Invisible for a week
    // after each review; the Review pulse formula carries the ripening text.
    // Sits directly above the Weekly Review page link (the connector pass
    // moves that link in under it).
    key: 'review_card', name: 'ready when you are', source: 'pulse', staged: false, anchor: 'divider', layout: 'gallery',
    viewFilter: { property: 'Last reviewed', date: { on_or_before: 'one_week_ago' } },
    sorts: null,
    visible: ['Review pulse'],
    queryFilter: () => ({ property: 'Last reviewed', date: { on_or_before: iso(dayAdd(today, -7)) } }),
    predicate: (r) => { const d = dateVal(r, 'Last reviewed'); return !!d && d <= iso(dayAdd(today, -7)); },
  },
  {
    // The card's twin at the top of the Weekly Review page — same row, same
    // filter, same formula, so the two can never disagree. Placed by the review
    // page pass (REST cannot create a view at a page's start; see reviewPagePass).
    key: 'review_card_twin', name: 'ready when you are', source: 'pulse', page: 'review', layout: 'gallery',
    viewFilter: { property: 'Last reviewed', date: { on_or_before: 'one_week_ago' } },
    sorts: null,
    visible: ['Review pulse'],
    queryFilter: () => ({ property: 'Last reviewed', date: { on_or_before: iso(dayAdd(today, -7)) } }),
    predicate: (r) => { const d = dateVal(r, 'Last reviewed'); return !!d && d <= iso(dayAdd(today, -7)); },
  },
  {
    // Step 8's list: the home page's carried view, twinned, so the step that used
    // to be only a question now shows the plans that slipped. Same filter as
    // `carried` — keep the two in step.
    key: 'carried_twin', name: 'Planned for an earlier day', source: 'na', page: 'review', staged: true, step: 8,
    viewFilter: {
      and: [
        { property: 'Planned', date: { before: 'today' } },
        ...PARKED_OR_DONE.map((s) => ({ property: 'Status', select: { does_not_equal: s } })),
        { property: 'Done?', checkbox: { equals: false } },
      ],
    },
    sorts: [{ property: 'Planned', direction: 'ascending' }],
    visible: ['Name', 'Planned'],
    queryFilter: () => ({
      and: [
        { property: 'Planned', date: { before: TODAY } },
        ...PARKED_OR_DONE.map((s) => ({ property: 'Status', select: { does_not_equal: s } })),
        { property: 'Done?', checkbox: { equals: false } },
      ],
    }),
    predicate: (r) => { const p = dateVal(r, 'Planned'); return !!p && p < TODAY && !PARKED_OR_DONE.includes(sel(r, 'Status')) && !checkbox(r, 'Done?'); },
  },
];
const HOME_VIEWS = VIEW_SPECS.filter((s) => s.page !== 'review');

// row-property readers for the client-side predicate leg
const prop = (r, n) => r.properties?.[n];
const checkbox = (r, n) => prop(r, n)?.checkbox === true;
const sel = (r, n) => prop(r, n)?.select?.name ?? null;
const dateVal = (r, n) => prop(r, n)?.date?.start?.slice(0, 10) ?? null;
const titleOf = (r) => (prop(r, 'Name')?.title ?? []).map((t) => t.plain_text).join('');

// ---------- preflight ----------
console.log(`build-home-surface — page ${PAGE}, client "${NAME}"${dryRun ? ' (DRY RUN)' : ''}`);

const page = await api('GET', `/pages/${PAGE}`);
const preBlocks = await listAll(`/blocks/${PAGE}/children`);

// The five databases plus the plumbing one, by their exact titles (schema of
// record: docs/notion-structure.md, "Naming — pinned"). `na` keeps its short key
// — it is threaded through every view spec — but the database it names is now
// `Actions`; a build that still shows `Next Actions` predates 2026-07-31 and is
// caught by the missing-database stop below, which is the honest outcome: the
// rename belongs to the setup skill's migration, not to this script.
const DB_TITLES = { inbox: 'Inbox', na: 'Actions', projects: 'Projects', lists: 'Lists', reference: 'Reference', pulse: 'System pulse' };
const norm = (s) => (s ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/').trim();

// refuse to double-build — FIRST, before anything else is judged. A finished page
// has its databases inside the filing room, so the missing-database stop below
// would otherwise answer a second run with "run setup first", which is false and
// points at the wrong fix (found by the second-run test, 2026-12-05).
if (preBlocks.some((b) => b.type === 'child_page' && norm(b.child_page.title) === 'the filing room')) {
  console.error('✗ preflight: a "The filing room" child page already exists — this page looks already built (or half-built). Not double-building. To retry, archive the previous run\'s blocks first (everything it made is under this page).');
  process.exit(1);
}

const dbs = {}; // key -> { blockId, dbId, dsId, schema, propId(name) }
for (const b of preBlocks) {
  if (b.type !== 'child_database') continue;
  for (const [key, title] of Object.entries(DB_TITLES)) {
    if (norm(b.child_database.title) === norm(title)) dbs[key] = { blockId: b.id };
  }
}
const missingDbs = Object.keys(DB_TITLES).filter((k) => !dbs[k]);
if (missingDbs.length) {
  console.error(`✗ preflight: page is missing child database(s): ${missingDbs.map((k) => DB_TITLES[k]).join(', ')}. Run the setup skill first; this script only builds the home surface on top of an existing system.`);
  if (missingDbs.includes('pulse')) console.error('   (System pulse ships with core v0.1.15 — an older structure needs a setup run to catch it up. Deliberately not created here: setup owns schema, this script verifies and stops — act:f4057d14, act:ac728379.)');
  process.exit(1);
}
// The two client-facing child pages setup builds (docs/notion-structure.md, "The
// two pages"). Both are found here rather than treated as strays, and both are
// relocated by the connector pass — REST cannot move a page at all (silent
// no-op, probed twice).
const weeklyReview = preBlocks.find((b) => b.type === 'child_page' && norm(b.child_page.title) === 'weekly review');
const somedayPage = preBlocks.find((b) => b.type === 'child_page' && norm(b.child_page.title) === norm('Someday / Maybe'));
if (!somedayPage) {
  console.error('✗ preflight: no "Someday / Maybe" child page under --page.');
  console.error('   Someday is a STATUS on actions and projects, and that page is the place it can be looked at');
  console.error('   (D23, 2026-07-31). The home page\'s Someday section points at it, so without the page that');
  console.error('   section would open onto nothing. The page is created by the SETUP skill, never here —');
  console.error('   run setup to catch the structure up, then re-run this build.');
  process.exit(1);
}

// What setup leaves on a fresh system that is not a database (bench 2026-12-05,
// act:d748079b). Both used to stay ABOVE "Hi, <name>" as strays "for the sitting
// to judge"; on a from-scratch build there is nothing to judge.
//  · The Filing corrections page. Setup puts it with the plumbing — inside the
//    filing room when there is one, else directly under the system page, which
//    is where it is on a fresh build because the filing room does not exist yet.
//    Every skill finds it by the address in her settings, and failing that by
//    name in either place (setup, cleanup, corrections, capture, daily-run,
//    weekly-review), so moving it keeps its address and loses nothing.
//  · Setup's status callout (Step 6: "a callout near the top"). This build writes
//    the status note the daily run rewrites from now on, in its place in the
//    sightline; two callouts would be the "system arguing with itself" the daily
//    run's closing check forbids. Only when there is exactly ONE callout is it
//    taken for setup's — two or more are left alone and reported, because a
//    callout this script cannot tell apart from one she made is hers.
const filingCorrections = preBlocks.find((b) => b.type === 'child_page' && norm(b.child_page.title) === 'filing corrections');
//    And it must look like setup's: no blocks inside it (setup's is one line of
//    text) and above the first list (setup puts it "near the top"). A callout
//    that fails either test is left where it is and reported (refute read,
//    2026-12-05: "exactly one" alone would trash a callout she made).
const preCallouts = preBlocks.filter((b) => b.type === 'callout');
const firstDbAt = preBlocks.findIndex((b) => b.type === 'child_database');
const setupStatus = preCallouts.length === 1 && !preCallouts[0].has_children
  && (firstDbAt === -1 || preBlocks.indexOf(preCallouts[0]) < firstDbAt) ? preCallouts[0] : null;

for (const key of Object.keys(dbs)) {
  const db = await api('GET', `/databases/${dbs[key].blockId}`);
  dbs[key].dbId = db.id;
  dbs[key].dsId = db.data_sources?.[0]?.id;
  dbs[key].schema = await api('GET', `/data_sources/${dbs[key].dsId}`);
}

// schema validation: fail loudly on anything the views/seeding need
const REQUIRED = {
  inbox: { Name: 'title', Notes: 'rich_text', Captured: 'created_time', Cleared: 'checkbox' },
  na: { Name: 'title', Status: 'select', Context: 'select', Due: 'date', Defer: 'date', Planned: 'date', Notes: 'rich_text', Project: 'relation' },
  projects: { Name: 'title', Status: 'select', Due: 'date' },
  // ⚠ Lists is NOT the old Someday database renamed — it is a different shape.
  // `List` is the plumbing select the four named views filter on, and `Done?` is
  // how a row leaves. A build missing either has the retired schema underneath a
  // new title, which is exactly the failure the loud stop below exists for.
  lists: { Name: 'title', List: 'select', 'Done?': 'checkbox', Notes: 'rich_text', Added: 'created_time' },
  // Email, Looked after by and Send a note arrived 2026-11-06 (act:13ad004c): the
  // sentinel card's way out — a formula link that opens an email to whoever looks
  // after the system, which works precisely because no run has to write it.
  pulse: {
    Name: 'title', 'Last checked': 'date', 'Pulse message': 'formula', 'Last reviewed': 'date', 'Review pulse': 'formula',
    Email: 'email', 'Looked after by': 'rich_text', 'Send a note': 'formula',
  },
};
const schemaGaps = [];
for (const [key, reqs] of Object.entries(REQUIRED)) {
  for (const [pn, pt] of Object.entries(reqs)) {
    const p = dbs[key].schema.properties[pn];
    if (!p) schemaGaps.push(`${DB_TITLES[key]}: missing property "${pn}" (${pt})`);
    else if (p.type !== pt) schemaGaps.push(`${DB_TITLES[key]}: property "${pn}" is ${p.type}, expected ${pt}`);
  }
}
// ★ Select OPTION VALUES, not just property presence and type (act:86a34002).
// Verified live: a view filter naming an option that does not exist returns
// HTTP 400 — it does NOT silently return zero rows, which is the good half. The
// bad half is WHERE it fires. Without this check a build missing `Groceries` or
// `Active` passes preflight, appends the 15-block skeleton, creates the filing
// room, moves six databases into it, and only then dies on an unhandled 400:
// no handover, none of this script's own "do NOT run the connector pass"
// guidance, and the double-build guard then refuses the retry until someone
// hand-archives the previous run. Everything needed to catch it was already in
// hand at this point in the script.
//
// The required values are DERIVED from the view specs rather than listed here.
// A hand-maintained list is the same unindexed-file failure the maintainability
// rule names: add a view naming a new option and the list silently stops
// covering it. Walk the filters instead, and coverage follows the specs.
const collectSelectNeeds = (node, out) => {
  if (Array.isArray(node)) { node.forEach((n) => collectSelectNeeds(n, out)); return out; }
  if (node && typeof node === 'object') {
    if (node.select && typeof node.select === 'object' && typeof node.property === 'string') {
      for (const v of Object.values(node.select)) if (typeof v === 'string') out.push({ property: node.property, value: v });
    }
    for (const v of Object.values(node)) collectSelectNeeds(v, out);
  }
  return out;
};
for (const spec of VIEW_SPECS) {
  const db = dbs[spec.source];
  if (!db?.schema) continue; // a missing database is already a gap above
  for (const { property, value } of collectSelectNeeds(spec.viewFilter, [])) {
    const p = db.schema.properties[property];
    if (!p || p.type !== 'select') continue; // property-level gaps are reported above
    const options = (p.select?.options ?? []).map((o) => o.name);
    if (!options.includes(value)) {
      schemaGaps.push(`${DB_TITLES[spec.source]}: property "${property}" has no option "${value}" — needed by the "${spec.name}" view (has: ${options.join(', ') || 'none'})`);
    }
  }
}

if (schemaGaps.length) {
  console.error('✗ preflight: schema does not match the client build this script expects (core v0.1.15+ — Planned/Cleared ship with v0.1.12; System pulse\'s four properties with v0.1.15; its Email, Looked after by and Send a note with the 2026-11-06 home polish):');
  for (const g of schemaGaps) console.error('   - ' + g);
  console.error('   Schema is created by the SETUP skill, never patched here (act:f4057d14, act:ac728379). Run setup to catch the structure up, then re-run this build.');
  process.exit(1);
}

const naHasSkinProps = { done: !!dbs.na.schema.properties['Done?'], surfaced: !!dbs.na.schema.properties['Surfaced'] };
const strayBlocks = preBlocks.filter((b) => b.type !== 'child_database' && b.id !== weeklyReview?.id && b.id !== somedayPage.id
  && b.id !== filingCorrections?.id && b.id !== setupStatus?.id);

// The Weekly Review page's existing children, read now so the dress pass can be
// planned (and refused) before anything is written.
const reviewPre = weeklyReview ? await listAll(`/blocks/${weeklyReview.id}/children`) : [];
const reviewAlreadyDressed = reviewPre.some((b) => /^1 · /.test(blockText(b) ?? ''));

console.log(`  preflight OK: six databases found (System pulse included — setup-owned), schemas valid.`);
console.log(`  Weekly Review page: ${weeklyReview ? `${weeklyReview.id} (${reviewPre.length} blocks${reviewAlreadyDressed ? '; already carries numbered steps — its dress is left alone' : ''})` : 'NOT PRESENT (the review-page pass is skipped)'}`);
console.log(`  Someday / Maybe page: ${somedayPage.id}`);
console.log(`  Filing corrections page: ${filingCorrections ? `${filingCorrections.id} (moves into the filing room with the plumbing)` : 'not on this page (nothing to move)'}`);
if (setupStatus) console.log(`  setup's status note found (${setupStatus.id}) — replaced by the home page's own status note once that is written.`);
else if (preCallouts.length) console.log(`  ${preCallouts.length} note(s) found on the page that may not be setup's — left where they are, for the sitting to judge.`);
console.log(`  Actions skin properties (owned by setup): Done? ${naHasSkinProps.done ? 'present' : 'MISSING — run setup'}, Surfaced ${naHasSkinProps.surfaced ? 'present' : 'MISSING — run setup'}`);
if (strayBlocks.length) console.log(`  ⚠ ${strayBlocks.length} pre-existing non-database block(s) will remain ABOVE the new surface (listed in the handover for the sitting to judge).`);

// ---------- phase: skin properties on Actions — VERIFY, never create ----------
// Ownership decided 2026-07-29 (act:f4057d14): the SETUP SKILL owns Done? and
// Surfaced. They ship with core v0.1.12 and appear in the build specification's
// property table. This script used to create them too, which put one schema write
// in two places — and a property's type cannot be changed once set, so a
// disagreement between two creators would be permanent per workspace.
// So we verify and stop. A missing property here means the client's structure
// predates v0.1.12, and the fix is a setup run, not a quiet patch from the skin
// build — the same "a setup sitting will catch the structure up" posture the
// daily run takes.
//
// It runs BEFORE the dry-run exit (act:116621d6). It used to sit after it, so a
// practice run passed a structure the real run then refused — and the client
// launcher had by then really run the view converter. Reads only; no write moves.
{
  const missingSkinProps = [];
  if (!naHasSkinProps.done) missingSkinProps.push('Done?');
  if (!naHasSkinProps.surfaced) missingSkinProps.push('Surfaced');
  if (missingSkinProps.length) {
    console.error(`✗ preflight: Actions is missing ${missingSkinProps.join(' and ')}.`);
    console.error('   These are created by the SETUP skill (core v0.1.12+), not by this script.');
    console.error('   The structure predates them. Run setup to catch it up, then re-run this build.');
    console.error('   Deliberately not patched here: two creators for one property is how a permanent');
    console.error('   type disagreement gets into a client workspace (act:f4057d14).');
    process.exit(1);
  }
  console.log('  Actions skin properties verified present (owned by setup): Done?, Surfaced');
}

if (dryRun) {
  console.log(`\nDRY RUN — Done?/Surfaced verified present. Would now: seed Surfaced (guaranteed tier); append the skeleton; create 3 page-level views (sentinel and review card as title-less gallery cards); move Weekly Review to the footer; create The filing room; move the six databases, the Someday / Maybe page${filingCorrections ? ' and the Filing corrections page' : ''} into it;${setupStatus ? " replace setup's status note with the home page's own;" : ''} re-stamp the heartbeat; create 7 staged views; ${weeklyReview && !reviewAlreadyDressed ? 'dress the Weekly Review page (card twin, door, eight numbered steps, Last time toggle, step-8 view; old headings removed); ' : ''}set the icon and drop any cover; run the self-check (sentinel + review-card drills, maintainer link); emit the handover. Nothing written.`);
  process.exit(0);
}

// ---------- phase: mechanical Surfaced seeding (guaranteed tier only) ----------
// Due ≤ today, Defer arrives today, Planned = today, or carried (Planned < today,
// not done). Status Active only — the judgment tier is the daily run's job, not a
// script's. The seed exists so "Right now" isn't a lie until the run's first pass.
// The `Active` test is also what keeps a parked action off the front page: a
// `Someday` or `On hold` row with a stale Planned date fails here before any date
// arithmetic runs, so the guaranteed tier needs no separate parked exclusion.
const naRows = await listAll(`/data_sources/${dbs.na.dsId}/query`, {});
const guaranteed = naRows.filter((r) => {
  if (sel(r, 'Status') !== 'Active' || checkbox(r, 'Done?')) return false;
  const due = dateVal(r, 'Due'), defer = dateVal(r, 'Defer'), planned = dateVal(r, 'Planned');
  return (!!due && due <= TODAY) || defer === TODAY || planned === TODAY || (!!planned && planned < TODAY);
});
// Many writes, ONE verification read. The read that proves the whole seeding is
// the same Actions query the label counts need in the next phase anyway, so
// verifying costs nothing and the per-row read-back is gone.
const surfacedBatch = createWriteBatch('Surfaced seeding (guaranteed tier)');
for (const r of guaranteed) {
  if (checkbox(r, 'Surfaced')) continue;
  await surfacedBatch.write({
    key: r.id,
    label: `Surfaced on "${titleOf(r) || '(untitled)'}" (${r.id})`,
    write: () => api('PATCH', `/pages/${r.id}`, { properties: { Surfaced: { checkbox: true } } }),
    expect: (row) => {
      if (!row) return 'the row is absent from the verification read';
      return checkbox(row, 'Surfaced') || 'Surfaced reads back unticked — the write claimed success and did not land';
    },
  });
}

// ---------- counts for labels (computed before the prose is written, so day one is honest) ----------
const rowsCache = { na: await mustVerifyBatch(surfacedBatch, () => listAll(`/data_sources/${dbs.na.dsId}/query`, {})) };
console.log(`  Surfaced seeded on ${guaranteed.length} guaranteed-tier row(s) — ${surfacedBatch.size} write(s), all verified by ONE independent read.`);
rowsCache.inbox = await listAll(`/data_sources/${dbs.inbox.dsId}/query`, {});
rowsCache.projects = await listAll(`/data_sources/${dbs.projects.dsId}/query`, {});
const countOf = (key) => { const s = VIEW_SPECS.find((v) => v.key === key); return rowsCache[s.source].filter((r) => s.predicate(r)).length; };
const N = Object.fromEntries(['right_now', 'held_back', 'carried', 'due_soon', 'coming_back', 'waiting', 'in_motion'].map((k) => [k, countOf(k)]));
// The someday count has no view of its own on this page any more — the Someday
// section is a door onto the Someday / Maybe page, not an embed. It is still
// named in the trust line and on the section's own label, and it now costs
// nothing: someday is a STATUS, so the number falls out of the two lists this
// script (and every daily run after it) already holds in memory. That is the
// staleness defect §1 of the redesign was written to close — the old count came
// from a database the daily run never read, so it was right on build day and
// wrong every day after.
const somedayActions = rowsCache.na.filter((r) => sel(r, 'Status') === 'Someday').length;
const somedayProjects = rowsCache.projects.filter((r) => sel(r, 'Status') === 'Someday').length;
N.someday = somedayActions + somedayProjects;

// stalled scan for the In motion scent line (client-side; rollups are not assumed)
const activeProjects = rowsCache.projects.filter((r) => sel(r, 'Status') === 'Active');
const liveByProject = new Set();
for (const r of rowsCache.na) {
  if (!['Active', 'Waiting'].includes(sel(r, 'Status'))) continue;
  for (const rel of prop(r, 'Project')?.relation ?? []) liveByProject.add(rel.id);
}
const stalled = activeProjects.filter((p) => !liveByProject.has(p.id)).length;

const plural = (n, s, p) => (n === 1 ? s : p ?? s + 's');
const LABELS = {
  held: N.held_back > 0 ? `${N.held_back} more waiting — they're safe here` : `Nothing held back right now — anything beyond a calm few waits here`,
  carried: N.carried > 0
    ? `Carried — ${N.carried} ${plural(N.carried, 'plan')} from earlier; the day slipped, ${N.carried === 1 ? "it's" : "they're"} still here, nothing lost`
    : `Carried — nothing carried right now; if a planned day slips, it waits here, nothing lost`,
  // The four section headings are {noun, scent} pairs: the noun in default
  // weight, the counts as a gray run beside it (labelRuns).
  inmotion: N.in_motion > 0
    ? { noun: 'In motion', scent: `${N.in_motion} ${plural(N.in_motion, 'project')}${stalled === 0 ? ' · every one has a live next step' : ` · ${stalled} ${plural(stalled, 'needs', 'need')} a next step`}` }
    : { noun: 'In motion', scent: 'nothing on the go yet; projects will live here' },
  coming: { noun: 'Coming up & later', scent: `${N.due_soon > 0 ? `${N.due_soon} due this month` : 'nothing due this month'} · ${N.coming_back > 0 ? `${N.coming_back} scheduled to come back` : 'nothing scheduled to come back'} · ${N.waiting > 0 ? `${N.waiting} waiting on others` : 'nothing waiting on others'}` },
  someday: N.someday > 0 ? { noun: 'Someday', scent: `${N.someday} ${plural(N.someday, 'idea')} resting here, safe for later` } : { noun: 'Someday', scent: "a resting place for ideas; nothing here yet, and that's fine" },
  // ⚠ Also static on purpose: the daily run owns this label and the groups inside
  // the toggle from its first run onward (act:e758f4c7, learning-loop design §3).
  // The build has filed nothing, so the only honest label is the empty one.
  ledger: 'What I filed — nothing yet; this fills in as the daily tidy-up files things',
  // ⚠ Static on purpose, and it is the one label on this page that carries no
  // number. Every other label states a count because the daily run reads the list
  // behind it every single run and can rewrite it honestly. The run deliberately
  // does NOT read Lists — Lists belongs to the weekly sweep over the quiet lists
  // — so a count here would be true on build day and stale six days out of seven,
  // with nothing on the page to say so. A stale line is worse than no line.
  groceries: { noun: 'Groceries', scent: 'for next time you\'re out' },
};
const labelOf = (key) => (typeof LABELS[key] === 'string' ? LABELS[key] : labelText(LABELS[key]));

const surfacedRows = rowsCache.na.filter((r) => checkbox(r, 'Surfaced') && !checkbox(r, 'Done?'));
const leadRow = surfacedRows.slice().sort((a, b) => (dateVal(a, 'Due') ?? '9999').localeCompare(dateVal(b, 'Due') ?? '9999'))[0];
const LEAD = leadRow
  ? `If you've got ten minutes: ${(prop(leadRow, 'Name')?.title ?? []).map((t) => t.plain_text).join('') || 'the first thing on the list below'}.`
  : `Nothing needs you right now — anything you catch will show up here.`;


// The build-day status note: one self-dated sentence and nothing under it. That
// is the best state the page can have, so it looks like one — and it wears green,
// which must only ever mean "skip safely". The colour IS the page's state: the
// daily run turns it warm (yellow_background) only on a day "Waiting on you" has
// something in it (skin spec, View 2; daily-run wording, 2026-11-06).
const TRUST = [
  rt(`All good as of ${WEEKDAY}`, bold),
  rt(` — I just built this page and read every list on the way through. ${N.right_now === 0 ? 'Nothing needs you yet; anything you catch is sorted by the next morning.' : `Right now holds a calm ${N.right_now} for you.`} I check in every morning and rewrite this note each time.`),
];

// ---------- phase: skeleton (15 non-view blocks, one ordered append) ----------
// Appended at the END of the page; pre-existing child pages are MOVED below
// (POST /pages/{id}/move, 2026-11-06), so the finished page has nothing above
// the greeting but any stray blocks the script found and left alone.
const gray = (text) => ({ type: 'paragraph', paragraph: { rich_text: [rt(text)], color: 'gray' } });
const toggleHeading = (label, children) => ({
  type: 'heading_3',
  heading_3: { rich_text: labelRuns(label), is_toggleable: true, ...(children ? { children } : {}) },
});
const skeletonDefs = [
  // "Hi, <name>" — no time of day, no date line (see WEEKDAY above). Static: the
  // daily run never rewrites it on a build of this shape.
  { key: 'greeting', block: { type: 'heading_2', heading_2: { rich_text: [rt(`Hi, ${NAME}`)] } } },
  // (the sentinel card lands here, directly under the greeting)
  // The placeholder rides INSIDE the card: the hand pass turns it into the button
  // where it stands (playbook Job 1), so the button lands in the card.
  { key: 'capture', block: { type: 'callout', callout: { rich_text: CAPTURE_CALLOUT, icon: { type: 'external', external: { url: 'https://www.notion.so/icons/drafts_orange.svg' } }, color: 'default', children: [gray(PLACEHOLDER)] } } },
  { key: 'trust', block: { type: 'callout', callout: { rich_text: TRUST, icon: { type: 'external', external: { url: 'https://www.notion.so/icons/leaf_green.svg' } }, color: 'green_background' } } },
  // The "What I filed" ledger (act:e758f4c7), directly under the status note.
  { key: 'ledger', block: { type: 'toggle', toggle: { rich_text: [rt(LABELS.ledger)], color: 'gray', children: [gray("Nothing filed yet. Once the daily tidy-up starts filing your captures, each day's filings appear here — where each thing went, in your own words — for a week, so you can open any of them or tell Claude if one landed wrong.")] } } },
  { key: 'rightnow_h3', block: { type: 'heading_3', heading_3: { rich_text: [rt('Right now')] } } },
  { key: 'lead', block: gray(LEAD) },
  { key: 'held', block: { type: 'toggle', toggle: { rich_text: [rt(LABELS.held)], color: 'gray' } } },
  { key: 'carried', block: { type: 'toggle', toggle: { rich_text: [rt(LABELS.carried)], color: 'gray' } } },
  { key: 'inmotion', block: toggleHeading(LABELS.inmotion) },
  { key: 'coming', block: toggleHeading(LABELS.coming) },
  { key: 'groceries', block: toggleHeading(LABELS.groceries) },
  // ONE door onto Someday: a link inside the toggle, while the page itself moves
  // into the filing room below. A child page cannot live inside a toggle, and a
  // child page left on this page is the second door the live reference grew.
  { key: 'someday', block: toggleHeading(LABELS.someday, [{ type: 'link_to_page', link_to_page: { type: 'page_id', page_id: somedayPage.id } }]) },
  { key: 'divider', block: { type: 'divider', divider: {} } },
];
// Every block-producing write on this page records into ONE batch, verified by a
// single children fetch at self-check time — the fetch the block-sequence check
// already had to make. Presence and order stay deliberately separate questions:
// the batch answers "did each write land", the sequence check answers "is the
// page in REST-COMPLETE order".
const pageStructure = createWriteBatch('page structure (skeleton, linked views, signpost, staging marker)');
const builtBlocks = {}; // batch key -> [{ id, type?, text? }]: what each write claims it created
const findBuilt = (children, key) => (builtBlocks[key] ?? []).map((want) => children.find((b) => sameId(b.id, want.id)));

const expectAllBuilt = (key) => (found) => {
  const wanted = builtBlocks[key] ?? [];
  if (!wanted.length) return `nothing was recorded as built under "${key}" — the write's own bookkeeping is broken`;
  const problems = wanted.map((want, i) => {
    const got = found[i];
    if (!got) return `block ${want.id}${want.type ? ` (${want.type})` : ''} is absent from the page's children`;
    if (want.type && got.type !== want.type) return `block ${want.id} reads back as ${got.type}, expected ${want.type}`;
    if (want.text != null) {
      const back = blockText(got);
      if (back !== want.text) {
        return `block ${want.id} (${got.type}) reads back with different text.\n        wrote: ${JSON.stringify(want.text).slice(0, 160)}\n        read:  ${JSON.stringify(back)?.slice(0, 160)}`;
      }
    }
    return null;
  }).filter(Boolean);
  return problems.length === 0 || problems.join('; ');
};

// One ordered append of plain blocks, recorded into a batch. `position` places
// the run (start / after_block); omitted, it lands at the end of `parent`.
async function appendInto(batch, key, parent, defs, position) {
  const ids = {};
  await batch.write({
    key,
    label: `${key} (${defs.length} block${defs.length === 1 ? '' : 's'})`,
    write: async () => {
      const appended = await api('PATCH', `/blocks/${parent}/children`, { children: defs.map((s) => s.block), ...(position ? { position } : {}) });
      defs.forEach((s, i) => { ids[s.key] = appended.results[i].id; });
      builtBlocks[key] = defs.map((s, i) => ({ id: appended.results[i].id, type: s.block.type, text: blockText(s.block) }));
      return appended;
    },
    expect: expectAllBuilt(key),
  });
  return ids;
}

const blockIds = await appendInto(pageStructure, 'skeleton', PAGE, skeletonDefs);
console.log(`  skeleton appended: ${skeletonDefs.length} blocks (verified with the rest of the structure in one read).`);


// ---------- views ----------
// configuration demands property_id (property NAMES are rejected there — probed
// 2026-07-29; filters and sorts do accept names). Every property is enumerated
// explicitly so nothing hidden (Cleared, Surfaced, Done?, plumbing) can leak in —
// and on a gallery, leaving Name out of `visible` is what makes the card
// title-less.
const configFor = (spec) => {
  const schema = dbs[spec.source].schema;
  const idOf = (n) => { const p = schema.properties[n]; if (!p) throw new Error(`no property "${n}" on ${spec.source}`); return p.id; };
  const props = [];
  for (const n of spec.visible) props.push({ property_id: idOf(n), visible: true });
  for (const [n, p] of Object.entries(schema.properties)) {
    if (!spec.visible.includes(n)) props.push({ property_id: p.id, visible: false });
  }
  return { type: spec.layout ?? 'table', properties: props };
};

const createdViews = {}; // key -> { viewId, wrapperId, spec, parentPage }
async function createView(spec, afterBlockId, { parentPage = PAGE, batch = pageStructure } = {}) {
  const body = {
    name: spec.name,
    type: spec.layout ?? 'table',
    data_source_id: dbs[spec.source].dsId,
    create_database: { parent: { type: 'page_id', page_id: parentPage }, position: { type: 'after_block', block_id: afterBlockId } },
    configuration: configFor(spec),
  };
  if (spec.viewFilter) body.filter = spec.viewFilter;
  if (spec.sorts) body.sorts = spec.sorts;
  const key = `view:${spec.key}`;
  await batch.write({
    key,
    label: `linked view "${spec.name}"${parentPage === PAGE ? '' : ' (Weekly Review page)'}`,
    write: async () => {
      const v = await api('POST', '/views', body);
      createdViews[spec.key] = { viewId: v.id, wrapperId: v.parent.database_id, spec, parentPage };
      // Only the wrapper block's PRESENCE is asserted — a linked view's block type
      // is the platform's business, not something this script gets to assume. What
      // is IN the view (filter, sorts, columns, membership) is the per-view check.
      builtBlocks[key] = [{ id: v.parent.database_id }];
      return v;
    },
    expect: expectAllBuilt(key),
  });
  return createdViews[spec.key].wrapperId;
}

for (const spec of HOME_VIEWS.filter((s) => !s.staged)) {
  await createView(spec, blockIds[spec.anchor]);
}
console.log('  page-level views created: the sentinel card (under the greeting), Right now, the review card ("ready when you are").');

// ---------- phase: page moves (POST /pages/{id}/move — verified by an independent read) ----------
// A moved page lands at the END of its new parent (position is ignored — probed
// 2026-11-06). That is what places the Weekly Review link directly under the
// review card: out to a temporary parent and straight back, BEFORE the filing
// room exists, so it lands between the card and the filing room.
async function movePage(pageId, toParent, label) {
  return mustWrite({
    label,
    write: () => api('POST', `/pages/${pageId}/move`, { parent: { type: 'page_id', page_id: toParent } }),
    read: () => api('GET', `/pages/${pageId}`),
    expect: (back) => sameId(back?.parent?.page_id, toParent)
      || `its parent reads back as ${JSON.stringify(back?.parent ?? null)} — the move returned success and did not land`,
  });
}
if (weeklyReview) {
  await movePage(weeklyReview.id, somedayPage.id, '"Weekly Review" parked for a moment under "Someday / Maybe" (so it can land in the footer)');
  await movePage(weeklyReview.id, PAGE, '"Weekly Review" moved back under the home page — it lands in the footer, under the review card');
  console.log('  Weekly Review moved into the footer (two verified moves; if this run dies between them, it is under Someday / Maybe — move it back).');
}

// ---------- phase: the filing room + database moves + System pulse ----------
// This one write is verified IMMEDIATELY rather than with the block batch: its
// hazard is F-19, and F-19 is only cheap to catch before six databases have been
// moved into a page that turned out to live at workspace root. Its POSITION on
// the page is still checked with everything else by the sequence check below.
const filingRoom = await mustWrite({
  label: '"The filing room" page created UNDER --page',
  write: () => api('POST', '/pages', {
    parent: { type: 'page_id', page_id: PAGE },
    properties: { title: { title: [{ text: { content: 'The filing room' } }] } },
  }),
  read: (created) => api('GET', `/pages/${created.id}`), // the response ADDRESSES the read; it never answers it
  expect: (back) => sameId(back?.parent?.page_id, PAGE)
    || `its parent reads back as ${JSON.stringify(back?.parent ?? null)}, not --page. Nothing may be moved into it: a page at workspace root can be neither archived nor re-parented through the API (F-19), so that mistake is permanent.`,
});
blockIds.filingRoom = filingRoom.id;

for (const key of Object.keys(dbs)) {
  await mustWrite({
    label: `database "${DB_TITLES[key]}" moved into the filing room`,
    write: () => api('PATCH', `/databases/${dbs[key].dbId}`, { parent: { type: 'page_id', page_id: filingRoom.id } }),
    read: () => api('GET', `/databases/${dbs[key].dbId}`), // independent read — this exact call has lied for pages
    expect: (back) => sameId(back?.parent?.page_id, filingRoom.id)
      || `read-back parent is ${JSON.stringify(back?.parent ?? null)}`,
  });
}
// The Someday page goes with the lists: its one door on the home page is the link
// inside the Someday toggle (and step 7 on the review page links it too).
await movePage(somedayPage.id, filingRoom.id, '"Someday / Maybe" moved into the filing room (its door is the link in the Someday section)');
if (filingCorrections) await movePage(filingCorrections.id, filingRoom.id, '"Filing corrections" moved into the filing room (its address does not change)');

// Setup's status callout goes now: the page's own status note exists, and so does
// the filing room, so if this write fails the double-build guard stops a re-run
// from appending a second page on top (refute read, 2026-12-05 — done earlier, a
// failure here left two status notes and a half-built page a re-run built over).
// Its words are kept in the handover manifest.
if (setupStatus) {
  await mustWrite({
    label: "setup's placeholder status note removed (the home page's status note replaces it)",
    write: () => api('DELETE', `/blocks/${setupStatus.id}`),
    read: () => api('GET', `/blocks/${setupStatus.id}`),
    expect: (back) => (back?.in_trash === true || back?.archived === true) || 'the block still reads back live',
  });
  console.log("  setup's status note replaced by the home page's own (read-back verified).");
}
console.log(`  filing room created (parent verified); six databases and the Someday / Maybe page${filingCorrections ? ' and Filing corrections' : ''} moved in (each verified by an independent read).`);

// System pulse is SETUP's creation (core v0.1.15, act:ac728379) — preflight
// verified its schema, and it moved into the filing room with the other five.
// Here: find the heartbeat row, re-stamp Last checked (honest — this run reads
// every list), and record Last reviewed for the card drill's restore leg. The
// row, like the schema, is never created here: missing means run setup.
const pulseRows = await listAll(`/data_sources/${dbs.pulse.dsId}/query`, {});
const heartbeat = pulseRows.find((r) => titleOf(r).trim().toLowerCase() === 'heartbeat');
if (!heartbeat) {
  console.error('✗ System pulse has no row titled "heartbeat". The row is created by the SETUP skill (core v0.1.15+), never here — run setup to repair, then re-run this build.');
  process.exit(1);
}
if (pulseRows.length > 1) console.log(`  ⚠ System pulse holds ${pulseRows.length} rows (expected 1); using the "heartbeat" row and leaving the rest for a setup sitting to judge.`);
const REVIEWED_ORIGINAL = dateVal(heartbeat, 'Last reviewed'); // restored after the card drill
const MAINTAINER_EMAIL = prop(heartbeat, 'Email')?.email ?? null;
const MAINTAINER_NAME = (prop(heartbeat, 'Looked after by')?.rich_text ?? []).map((t) => t.plain_text).join('').trim();
// The heartbeat stamp is on the lib's named list of writes that must be verified:
// a false success here would make the page claim it had been checked when it had not.
await mustWrite({
  label: `heartbeat "Last checked" stamped ${TODAY}`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last checked': { date: { start: TODAY } } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last checked') === TODAY
    || `Last checked reads back ${dateVal(back, 'Last checked') ?? '(empty)'}`,
});
console.log(`  System pulse verified (setup-owned schema + heartbeat row); Last checked re-stamped ${TODAY} (read-back verified); Last reviewed = ${REVIEWED_ORIGINAL ?? '(empty)'} — left alone.`);

// ---------- phase: footer signpost, staging marker, staged views ----------
Object.assign(blockIds, await appendInto(pageStructure, 'signpost', PAGE, [
  { key: 'signpost', block: gray(SIGNPOST) },
  { key: 'pause', block: { type: 'toggle', toggle: { rich_text: [rt(PAUSE_LABEL)], color: 'gray', children: PAUSE_LINES.map(gray) } } },
]));
Object.assign(blockIds, await appendInto(pageStructure, 'stagingMarker', PAGE, [{ key: 'stagingMarker', block: gray(STAGING_MARKER) }]));
let stagingAnchor = blockIds.stagingMarker;
for (const spec of HOME_VIEWS.filter((s) => s.staged)) {
  stagingAnchor = await createView(spec, stagingAnchor);
}
console.log(`  staged views created below the staging marker: ${HOME_VIEWS.filter((s) => s.staged).length}.`);

// ---------- phase: the Weekly Review page's dress ----------
// Target, top to bottom: the "ready when you are" twin · the door intro · eight
// numbered folded steps in her words (step 7 holding a link to Someday / Maybe) ·
// setup's linked views, waiting for the connector to tuck each into its step ·
// the "Last time" toggle the weekly-review skill rewrites · a staging marker and
// step 8's new view. setup's old headings and intro paragraph are removed (the
// stray "=Done (recently)" heading among them).
//
// REST can create a view only AFTER a block, never at a page's start, so the card
// goes in after a temporary first block that is then deleted.
const review = { built: false, stepIds: {}, deleted: [], oldViews: [], strays: [] };
const reviewStructure = createWriteBatch('Weekly Review page dress');
if (weeklyReview && !reviewAlreadyDressed) {
  const WR = weeklyReview.id;
  // Verified on its own rather than in the batch: it is deleted two writes later.
  const tmp = await mustWrite({
    label: 'temporary first line placed at the top of the Weekly Review page',
    write: () => api('PATCH', `/blocks/${WR}/children`, { children: [gray('⚙ temporary — the build removes this line in a moment')], position: { type: 'start' } }),
    read: async (resp) => { const kids = await listAll(`/blocks/${WR}/children`); return { first: kids[0], wrote: resp?.results?.[0]?.id }; },
    expect: (back) => (back?.first && sameId(back.first.id, back.wrote)) || `the page's first block is ${back?.first?.id ?? '(none)'}, not the line just written — a start-position append did not land at the start`,
  });
  const tmpId = tmp.wrote;
  await createView(VIEW_SPECS.find((s) => s.key === 'review_card_twin'), tmpId, { parentPage: WR, batch: reviewStructure });
  await mustWrite({
    label: 'temporary first line on the Weekly Review page removed',
    write: () => api('DELETE', `/blocks/${tmpId}`),
    read: () => api('GET', `/blocks/${tmpId}`),
    expect: (back) => (back?.in_trash === true || back?.archived === true) || 'the block still reads back live',
  });
  const stepDefs = REVIEW_STEPS.map((s) => ({
    key: `step${s.n}`,
    block: toggleHeading({ noun: s.label, scent: s.scent }, s.n === 7 ? [{ type: 'link_to_page', link_to_page: { type: 'page_id', page_id: somedayPage.id } }] : undefined),
  }));
  const dress = await appendInto(reviewStructure, 'review:dress', WR, [
    { key: 'door', block: { type: 'callout', callout: { rich_text: REVIEW_DOOR, icon: { type: 'emoji', emoji: '💬' }, color: 'default' } } },
    ...stepDefs,
  ], { type: 'after_block', after_block: { id: createdViews.review_card_twin.wrapperId } });
  review.doorId = dress.door;
  for (const s of REVIEW_STEPS) review.stepIds[s.n] = dress[`step${s.n}`];
  const foot = await appendInto(reviewStructure, 'review:foot', WR, [
    { key: 'lastTime', block: { type: 'toggle', toggle: { rich_text: [rt(LAST_TIME_LABEL)], color: 'gray', children: [gray(LAST_TIME_BODY)] } } },
    { key: 'staging', block: gray(STAGING_MARKER) },
  ]);
  review.lastTimeId = foot.lastTime;
  review.stagingId = foot.staging;
  await createView(VIEW_SPECS.find((s) => s.key === 'carried_twin'), foot.staging, { parentPage: WR, batch: reviewStructure });

  // setup's old dress: its headings, its old Someday link, and the intro
  // paragraph(s) above the first view. Never a view, a page, or anything after the
  // first view that is not a heading — those are listed for the sitting instead.
  const firstViewAt = reviewPre.findIndex((b) => b.type === 'child_database');
  for (const [i, b] of reviewPre.entries()) {
    const isOldDress = /^heading_[123]$/.test(b.type) || b.type === 'link_to_page' || (b.type === 'paragraph' && (firstViewAt === -1 || i < firstViewAt));
    if (b.type === 'child_database') review.oldViews.push(b);
    else if (isOldDress) {
      await mustWrite({
        label: `old Weekly Review ${b.type} "${(blockText(b) ?? '').slice(0, 40)}" removed`,
        write: () => api('DELETE', `/blocks/${b.id}`),
        read: () => api('GET', `/blocks/${b.id}`),
        expect: (back) => (back?.in_trash === true || back?.archived === true) || 'the block still reads back live',
      });
      review.deleted.push({ id: b.id, type: b.type, text: blockText(b) ?? '' });
    } else review.strays.push(b);
  }
  // The old views' names, for the handover's "which step" line. A linked view's
  // wrapper carries a title; the view's own name needs the views list.
  // The listing returns ids only; each view's name is one more GET (2026-11-06).
  for (const v of review.oldViews) {
    let name = null;
    try {
      const first = ((await api('GET', `/views?database_id=${v.id}`)).results ?? [])[0];
      if (first?.id) name = (await api('GET', `/views/${first.id}`)).name ?? null;
    } catch { /* listing unavailable — the handover falls back to "match it by name" */ }
    v.label = name ?? v.child_database?.title ?? '(untitled)';
    v.step = REVIEW_VIEW_STEP[v.label] ?? null;
  }
  review.built = true;
  console.log(`  Weekly Review dressed: card twin at the top, door, 8 numbered steps, Last time toggle; ${review.deleted.length} old heading/intro block(s) removed; ${review.oldViews.length} existing view(s) wait for the connector to tuck them into their steps.`);
}

// ---------- phase: hide every linked view's database title ----------
// A linked view shows its source database's name above it ("Actions", or
// "Untitled") unless the block's "show database title" is off. That switch is
// `show_data_source_title` on the wrapper, and it is writable over REST (probed
// 2026-11-06 — it used to be a hand-pass job). Every view this script made, the
// review page's existing views, and the two views on the Someday / Maybe page.
// ⚑ That the app honours the flag is eyes-on owed (act:13ad004c).
const titleTargets = [
  ...Object.values(createdViews).map((v) => ({ id: v.wrapperId, label: `"${v.spec.name}"` })),
  ...review.oldViews.map((v) => ({ id: v.id, label: `Weekly Review's "${v.label}"` })),
  ...(await listAll(`/blocks/${somedayPage.id}/children`)).filter((b) => b.type === 'child_database').map((b) => ({ id: b.id, label: 'a Someday / Maybe view' })),
];
for (const t of titleTargets) {
  await mustWrite({
    label: `database title hidden on ${t.label}`,
    write: () => api('PATCH', `/databases/${t.id}`, { show_data_source_title: false }),
    read: () => api('GET', `/databases/${t.id}`),
    expect: (back) => back?.show_data_source_title === false || `show_data_source_title reads back ${JSON.stringify(back?.show_data_source_title)}`,
  });
}
console.log(`  database titles hidden on ${titleTargets.length} linked view(s) (each read back).`);

// ---------- phase: icon, and no cover ----------
// No cover image (mock change 1, 2026-11-06): it is the largest thing above the
// fold on a phone and carries no information. Deliberately NO page lock here: the
// connector relocation pass and the hand pass both come after this script; the
// hand pass closes with the re-lock (playbook, Close step 1).
await mustWrite({
  label: 'page icon 🌿, cover removed',
  write: () => api('PATCH', `/pages/${PAGE}`, { icon: { type: 'emoji', emoji: '🌿' }, cover: null }),
  read: () => api('GET', `/pages/${PAGE}`),
  // iconIdentity absorbs the platform's store-time normalization (a written icon
  // comes back rehomed as a native icon object) without going blind to a
  // genuinely different icon.
  expect: (back) => {
    if (iconIdentity(back?.icon) !== iconIdentity('🌿')) return `icon reads back as ${JSON.stringify(back?.icon ?? null)}`;
    if (back?.cover) return `a cover still reads back: ${JSON.stringify(back.cover)}`;
    return true;
  },
});
console.log('  page icon 🌿 set, no cover (read-back verified).');

// ---------- SELF-CHECK: the QA drain, run by the build itself ----------
console.log('\n— self-check (the 2026-07-28 QA-drain bar, run fresh) —');
const failures = [];
const warnings = [];
const check = (ok, label, detail) => {
  console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(label + (detail ? ` (${detail})` : ''));
};
const warn = (label) => { console.log(`  ⚠ ${label}`); warnings.push(label); };

// A verification failure INSIDE the self-check is recorded, not fatal: every line
// is reported before the verdict, and a drill whose own setup write never landed
// must be distinguishable from a drill whose view or formula misbehaved.
async function drillWrite(spec) {
  try {
    return await verifiedWrite(spec);
  } catch (err) {
    if (!(err instanceof VerificationError || err instanceof UnverifiedStateError)) throw err;
    check(false, `${spec.label}: the drill's own setup write did not land`, err.message);
    return {}; // downstream reads degrade to empty rather than crash; their checks fail too
  }
}
async function verifyBatch(batch, parent, label) {
  let children = null;
  try {
    await batch.verify(async () => (children = await listAll(`/blocks/${parent}/children`)), { find: findBuilt });
    check(true, `${label}: ${batch.size} write(s) confirmed by one independent read of the page's children`);
  } catch (err) {
    if (!(err instanceof VerificationError || err instanceof UnverifiedStateError)) throw err;
    check(false, `${label} (independent read of the page's children)`, err.message);
  }
  return children;
}
const seqCheck = (children, expected, label) => {
  if (children === null) { check(false, `${label}: could not be checked at all`, "the page's children fetch failed"); return; }
  const ids = children.map((b) => b.id);
  const tail = ids.slice(-expected.length);
  const ok = expected.every((id, i) => sameId(tail[i], id));
  check(ok, `${label}: ${expected.length} blocks in exact order`, ok ? undefined : `first divergence at position ${expected.findIndex((id, i) => !sameId(tail[i], id))}`);
  return ids.length - expected.length;
};

// 1. Home page: did every block-producing write land (ONE read), and is the page
//    in exact REST-COMPLETE ORDER — which a presence check cannot answer.
const finalBlocks = await verifyBatch(pageStructure, PAGE, 'every built block landed');
const expectedTail = [
  blockIds.greeting, createdViews.sentinel.wrapperId, blockIds.capture,
  blockIds.trust, blockIds.ledger, blockIds.rightnow_h3, blockIds.lead, createdViews.right_now.wrapperId,
  blockIds.held, blockIds.carried, blockIds.inmotion, blockIds.coming, blockIds.groceries, blockIds.someday,
  blockIds.divider, createdViews.review_card.wrapperId, ...(weeklyReview ? [weeklyReview.id] : []),
  blockIds.filingRoom, blockIds.signpost, blockIds.pause, blockIds.stagingMarker,
  ...HOME_VIEWS.filter((s) => s.staged).map((s) => createdViews[s.key].wrapperId),
];
const aboveCount = seqCheck(finalBlocks, expectedTail, 'block sequence (REST-COMPLETE order)');
if (finalBlocks) {
  // Nothing of the build's sits above the greeting any more: both child pages
  // moved. Only strays the script found and left alone may be there.
  check(aboveCount === strayBlocks.length, `blocks above the greeting: ${aboveCount}`, strayBlocks.length ? `${strayBlocks.length} pre-existing stray block(s), left for the sitting to judge` : 'expected none');
}
// The one Someday door: the toggle holds exactly a link to the page, and the page
// is no longer a child of the home page.
{
  const inside = await listAll(`/blocks/${blockIds.someday}/children`);
  const ok = inside.length === 1 && inside[0].type === 'link_to_page' && sameId(inside[0].link_to_page?.page_id, somedayPage.id);
  check(ok, 'Someday section: one door — a link to the Someday / Maybe page inside the toggle', ok ? undefined : `toggle holds ${inside.map((b) => b.type).join(', ') || 'nothing'}`);
  check(!(finalBlocks ?? []).some((b) => sameId(b.id, somedayPage.id)), 'Someday / Maybe is no longer a child page on the home page (it lives in the filing room)');
}
// Setup's two leftovers (act:d748079b): neither may still be on the home page.
if (filingCorrections) {
  const back = await api('GET', `/pages/${filingCorrections.id}`);
  const ok = sameId(back?.parent?.page_id, blockIds.filingRoom) && !(finalBlocks ?? []).some((b) => sameId(b.id, filingCorrections.id));
  check(ok, 'Filing corrections lives in The filing room, not on the home page', ok ? undefined : `its parent reads ${JSON.stringify(back?.parent ?? null)}`);
}
if (setupStatus) {
  const gone = !(finalBlocks ?? []).some((b) => sameId(b.id, setupStatus.id));
  const callouts = (finalBlocks ?? []).filter((b) => b.type === 'callout').length;
  check(gone, "setup's placeholder status note is gone; the home page's status note is the one the daily tidy-up rewrites", gone ? `${callouts} callout(s) on the page: the capture card and the status note` : 'it is still on the page');
}
// The capture card holds the button's place, in plain words, as its one child.
{
  const inside = await listAll(`/blocks/${blockIds.capture}/children`);
  const ok = inside.length === 1 && blockText(inside[0]) === PLACEHOLDER;
  check(ok, 'the capture card holds one plain line where the button goes', ok ? undefined : `the card holds ${inside.map((b) => `${b.type} "${blockText(b) ?? ''}"`).join(', ') || 'nothing'}`);
}

// 2. The Weekly Review page, same two questions.
if (review.built) {
  const WR = weeklyReview.id;
  const reviewBlocks = await verifyBatch(reviewStructure, WR, 'every Weekly Review block landed');
  if (reviewBlocks) {
    const ids = reviewBlocks.map((b) => b.id);
    const head = [createdViews.review_card_twin.wrapperId, review.doorId, ...REVIEW_STEPS.map((s) => review.stepIds[s.n])];
    const headOk = head.every((id, i) => sameId(ids[i], id));
    check(headOk, 'Weekly Review top: the card twin, then the door, then steps 1–8 in order', headOk ? undefined : `first divergence at position ${head.findIndex((id, i) => !sameId(ids[i], id))}`);
    const foot = [review.lastTimeId, review.stagingId, createdViews.carried_twin.wrapperId];
    const footOk = foot.every((id, i) => sameId(ids[ids.length - foot.length + i], id));
    check(footOk, 'Weekly Review foot: the Last time toggle, the staging marker, step 8\'s view');
    const lingering = review.deleted.filter((d) => ids.some((id) => sameId(id, d.id)));
    check(lingering.length === 0, `old headings and intro gone from the Weekly Review page (${review.deleted.length} removed)`, lingering.length ? `still present: ${lingering.map((d) => d.text).join(' | ')}` : undefined);
  }
  const step7 = await listAll(`/blocks/${review.stepIds[7]}/children`);
  check(step7.length === 1 && step7[0].type === 'link_to_page' && sameId(step7[0].link_to_page?.page_id, somedayPage.id), 'step 7 holds a link to the Someday / Maybe page');
} else if (weeklyReview) {
  warn('the Weekly Review page already carries numbered steps — its dress was left alone and is not checked here');
}

// 3. Per-view: type, filter (semantic, ids→names), relative tokens, zero literal
//    dates, sorts, visible columns — then the three-way count.
// The normalization-aware comparators come from the lib (they were transcribed
// FROM these lines when it was written, so this is the duplicate going away, not a
// new dependency): schema property ids read back URL-encoded ("r%60Mk") while
// stored filters and sorts carry the raw form ("r`Mk"), and key order is not
// preserved on store — filtersSemanticallyEqual absorbs both. A stored view's
// columns may come back without names (a gallery did, 2026-11-06), so names are
// taken from the schema by id.
for (const spec of VIEW_SPECS) {
  if (!createdViews[spec.key]) continue; // a review-page view on a run that skipped that page
  const { viewId } = createdViews[spec.key];
  const stored = await api('GET', `/views/${viewId}`);
  const schemaProps = dbs[spec.source].schema.properties;
  const names = idToNameMap(schemaProps);
  const wantType = spec.layout ?? 'table';
  const okType = stored.type === wantType;
  const okFilter = filtersSemanticallyEqual(stored.filter ?? null, spec.viewFilter ?? null, schemaProps);
  const residualDates = literalDatesIn(stored.filter);
  const okNoLiterals = residualDates.length === 0;
  const okSorts = semanticallyEqual(nameifyFilter(stored.sorts ?? null, names), spec.sorts ?? null);
  const visibleStored = (stored.configuration?.properties ?? []).filter((p) => p.visible).map((p) => p.property_name ?? names[p.property_id] ?? p.property_id);
  const okCols = JSON.stringify(visibleStored) === JSON.stringify(spec.visible);

  // three-way count: (A) the view's own stored filter, server-evaluated
  const a = (await listAll(`/views/${viewId}/queries`, {})).length;
  // (B) a literal-date filter re-derived from the spec prose, server-evaluated
  const qf = spec.queryFilter();
  const b = (await listAll(`/data_sources/${dbs[spec.source].dsId}/query`, qf ? { filter: qf } : {})).length;
  // (C) a client-side predicate over the raw, unfiltered rows
  const raw = await listAll(`/data_sources/${dbs[spec.source].dsId}/query`, {});
  const c = raw.filter((r) => spec.predicate(r)).length;
  const okCounts = a === b && b === c;

  check(okType && okFilter && okNoLiterals && okSorts && okCols, `view "${spec.name}"${spec.page === 'review' ? ' (review page)' : ''}: ${wantType}, filter/sorts/columns match spec, zero literal dates`,
    okType && okFilter && okNoLiterals && okSorts && okCols ? undefined
      : [okType ? '' : 'type=' + stored.type, okFilter ? '' : 'filter≠spec', okNoLiterals ? '' : `LITERAL DATE in filter: ${residualDates.join(', ')}`, okSorts ? '' : 'sorts≠spec', okCols ? '' : `cols=[${visibleStored}]`].filter(Boolean).join('; '));
  check(okCounts, `view "${spec.name}"${spec.page === 'review' ? ' (review page)' : ''}: three-way count agreement`, `stored=${a} / re-derived=${b} / predicate=${c}`);
}

// 4. Sentinel drill, both directions — the same drill the reference build ran. The
//    drill's OWN setup writes are verified too: "the view refused to admit the row"
//    and "the backdating never landed" are different failures and must read
//    differently. The verification read is the page GET the formula needs anyway,
//    so nothing extra is spent — and it is independent of the view query's shape.
const drillDate = iso(dayAdd(today, -3));
const staleHb = await drillWrite({
  label: `sentinel drill setup: heartbeat backdated to ${drillDate}`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last checked': { date: { start: drillDate } } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last checked') === drillDate
    || `Last checked reads back ${dateVal(back, 'Last checked') ?? '(empty)'}`,
});
const staleRows = await listAll(`/views/${createdViews.sentinel.viewId}/queries`, {});
const staleMsg = prop(staleHb, 'Pulse message')?.formula?.string ?? '';
const expectWeekday = dayAdd(today, -3).toLocaleDateString('en-US', { weekday: 'long' });
// Reworded 2026-11-06 (docs/notion-structure.md). The old ending is named, never
// accepted: a check that takes either answer cannot detect the wrong one.
const STALE_SENTENCE = `I haven't checked in since ${expectWeekday} — everything below is as I left it then.`;
const staleIsOld = staleMsg.endsWith('— the lists below may be behind.');
check(staleRows.length === 1 && staleMsg === STALE_SENTENCE,
  'sentinel drill (stale): view admits the row, formula speaks the honest sentence',
  staleIsOld ? `this build's Pulse message predates 2026-11-06 ("…the lists below may be behind") — run setup to rewrite it to the specification's string` : `rows=${staleRows.length}, msg="${staleMsg}"`);
// The way out on that card: the maintainer link. The API reads a link() formula
// back as its plain TEXT only — whether it renders as a tappable mailto is the
// phone pass's to see (act:13ad004c), never this script's to claim.
const noteText = prop(staleHb, 'Send a note')?.formula?.string ?? '';
if (!MAINTAINER_EMAIL) {
  warn('the heartbeat row has no Email — the sentinel card will carry no "Send … a note" link. Setup fills it from "Who looks after this system" in her settings; run setup with that line filled.');
} else {
  check(noteText === `Send ${MAINTAINER_NAME} a note`, 'sentinel card\'s maintainer link: the formula reads "Send <name> a note"', `read "${noteText}"`);
}
const freshBack = await drillWrite({
  label: `sentinel drill restore: heartbeat back to ${TODAY}`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last checked': { date: { start: TODAY } } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last checked') === TODAY
    || `Last checked reads back ${dateVal(back, 'Last checked') ?? '(empty)'}`,
});
const freshRows = await listAll(`/views/${createdViews.sentinel.viewId}/queries`, {});
const freshMsg = prop(freshBack, 'Pulse message')?.formula?.string ?? '';
check(dateVal(freshBack, 'Last checked') === TODAY && freshRows.length === 0 && freshMsg === '',
  'sentinel drill (fresh): heartbeat restored, view empty, message silent', `restored=${dateVal(freshBack, 'Last checked')}, rows=${freshRows.length}`);

// 5. Review-card drill, both formula stages, then restore. Same discipline as the
//    sentinel: backdate the underlying date, read the formula via a direct page
//    GET, read the view's own server-evaluated query — never the write's echo. The
//    review page's twin is asked the same question at every stage: the two cards
//    are one row seen twice, and must never disagree.
const cardRows = async () => {
  const home = (await listAll(`/views/${createdViews.review_card.viewId}/queries`, {})).length;
  const twin = createdViews.review_card_twin ? (await listAll(`/views/${createdViews.review_card_twin.viewId}/queries`, {})).length : home;
  return { home, twin };
};
const RIPE_SENTENCE = "It's been about a week since our last review — fifteen minutes whenever you're ready, and we start with what got done.";
const longDate = dayAdd(today, -15);
const longDateWords = longDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
const LONG_SENTENCE = `We haven't had a review since ${longDateWords} — no rush, and nothing is lost. Whenever you're ready, we'll start with the good part.`;

const ripeHb = await drillWrite({
  label: `review-card drill setup: Last reviewed backdated to ${iso(dayAdd(today, -8))} (ripe)`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last reviewed': { date: { start: iso(dayAdd(today, -8)) } } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last reviewed') === iso(dayAdd(today, -8))
    || `Last reviewed reads back ${dateVal(back, 'Last reviewed') ?? '(empty)'}`,
});
const ripeMsg = prop(ripeHb, 'Review pulse')?.formula?.string ?? '';
const ripe = await cardRows();
check(ripe.home === 1 && ripe.twin === 1 && ripeMsg === RIPE_SENTENCE,
  'review-card drill (ripe, 8 days): both cards admit the row, formula speaks the week-old invitation', `rows=${ripe.home}/${ripe.twin}, msg="${ripeMsg}"`);

const longHb = await drillWrite({
  label: `review-card drill setup: Last reviewed backdated to ${iso(longDate)} (long)`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last reviewed': { date: { start: iso(longDate) } } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last reviewed') === iso(longDate)
    || `Last reviewed reads back ${dateVal(back, 'Last reviewed') ?? '(empty)'}`,
});
const longMsg = prop(longHb, 'Review pulse')?.formula?.string ?? '';
const long = await cardRows();
check(long.home === 1 && long.twin === 1 && longMsg === LONG_SENTENCE,
  'review-card drill (long, 15 days): both cards admit the row, formula names the date without scolding', `rows=${long.home}/${long.twin}, msg="${longMsg}"`);

// restore what setup left there; expected visibility recomputed from that value,
// not assumed hidden (an adopted build may legitimately be past its review week).
const restoredHb = await drillWrite({
  label: `review-card drill restore: Last reviewed back to ${REVIEWED_ORIGINAL ?? '(empty)'}`,
  write: () => api('PATCH', `/pages/${heartbeat.id}`, { properties: { 'Last reviewed': REVIEWED_ORIGINAL ? { date: { start: REVIEWED_ORIGINAL } } : { date: null } } }),
  read: () => api('GET', `/pages/${heartbeat.id}`),
  expect: (back) => dateVal(back, 'Last reviewed') === (REVIEWED_ORIGINAL ?? null)
    || `Last reviewed reads back ${dateVal(back, 'Last reviewed') ?? '(empty)'}, not the value setup left`,
});
const restored = await cardRows();
const expectCardRows = REVIEWED_ORIGINAL && REVIEWED_ORIGINAL <= iso(dayAdd(today, -7)) ? 1 : 0;
check(dateVal(restoredHb, 'Last reviewed') === REVIEWED_ORIGINAL && restored.home === expectCardRows && restored.twin === expectCardRows,
  'review-card drill (restore): Last reviewed back to what setup left, both cards match that date', `restored=${dateVal(restoredHb, 'Last reviewed') ?? '(empty)'}, rows=${restored.home}/${restored.twin} (expected ${expectCardRows})`);

// ---------- handover ----------
const stagedList = HOME_VIEWS.filter((s) => s.staged).map((s) => {
  const cv = createdViews[s.key];
  return {
    view_name: s.name,
    view_id: cv.viewId,
    wrapper_block_id: cv.wrapperId,
    view_url: `https://app.notion.com/p/${cv.wrapperId.replace(/-/g, '')}?v=${cv.viewId.replace(/-/g, '')}`,
    target_toggle_block_id: blockIds[s.toggle],
    target_toggle_label: labelOf(s.toggle) ?? '(see page)',
  };
});
const stepLabel = (n) => REVIEW_STEPS.find((s) => s.n === n)?.label;
const reviewMoves = review.built ? [
  ...review.oldViews.map((v) => ({
    view_label: v.label, wrapper_block_id: v.id,
    target_step: v.step, target_step_label: v.step ? stepLabel(v.step) : null, target_step_block_id: v.step ? review.stepIds[v.step] : null,
  })),
  {
    view_label: VIEW_SPECS.find((s) => s.key === 'carried_twin').name, view_id: createdViews.carried_twin.viewId,
    wrapper_block_id: createdViews.carried_twin.wrapperId, target_step: 8, target_step_label: stepLabel(8), target_step_block_id: review.stepIds[8],
  },
] : [];
const machine = {
  state: 'REST-COMPLETE',
  built: TODAY,
  page_id: PAGE,
  filing_room_page_id: blockIds.filingRoom,
  system_pulse: { database_id: dbs.pulse.dbId, data_source_id: dbs.pulse.dsId, heartbeat_row_id: heartbeat.id },
  sentinel: { view_id: createdViews.sentinel.viewId, wrapper_block_id: createdViews.sentinel.wrapperId },
  review_card: { view_id: createdViews.review_card.viewId, wrapper_block_id: createdViews.review_card.wrapperId },
  staging_marker_block_id: blockIds.stagingMarker,
  weekly_review_page_id: weeklyReview?.id ?? null,
  someday_page_id: somedayPage.id,
  // The client-facing words the build wrote, so the handover (and a test) can see
  // them without re-reading the page.
  labels: {
    greeting: `Hi, ${NAME}`,
    pause: PAUSE_LABEL,
    ...Object.fromEntries(Object.keys(LABELS).map((k) => [k, labelOf(k)])),
    review_steps: REVIEW_STEPS.map((x) => x.label),
  },
  relocations: stagedList,
  weekly_review: review.built ? {
    card_twin: { view_id: createdViews.review_card_twin.viewId, wrapper_block_id: createdViews.review_card_twin.wrapperId },
    step_block_ids: review.stepIds,
    last_time_block_id: review.lastTimeId,
    staging_marker_block_id: review.stagingId,
    relocations: reviewMoves,
    removed_blocks: review.deleted,
    stray_block_ids: review.strays.map((b) => b.id),
  } : null,
  pre_existing_stray_block_ids: strayBlocks.map((b) => b.id),
  filing_corrections_page_id: filingCorrections?.id ?? null,
  replaced_setup_status_note: setupStatus ? { block_id: setupStatus.id, text: blockText(setupStatus) ?? '' } : null,
  warnings,
};

// Top-level blocks the home page should hold once the connector pass is done:
// every built block, minus the staged views that get tucked inside toggles, minus
// the staging marker that gets deleted. Computed rather than written as a number,
// because the last hardcoded count in this sentence went stale the moment a
// section was added.
const expectedTopLevel = expectedTail.length - stagedList.length - 1;
const reviewMoveLines = reviewMoves.map((m, i) => `${stagedList.length + 2 + i}. On the **Weekly Review** page, move the linked view${m.view_label ? ` "${m.view_label}"` : ''} (block \`${m.wrapper_block_id}\`) into ${m.target_step ? `the step headed "${m.target_step_label}" (block \`${m.target_step_block_id}\`)` : 'the numbered step whose list it is — match it by the view\'s name: Done (recently) → 1, To process → 2, ⚠ These need a next step → 3, Active projects → 4, Waiting for → 5, Due soon and Later → 6, the two Someday views → 7 (under the link that is already there)'}.`).join('\n');

// Who the handover speaks to (CLAUDE.md: name the surface in the first line). It
// is pasted into a conversation in the CLIENT's Claude app — the product once
// called Cowork, merged into one app on 2026-09-16 — with no folder given access,
// in her own Notion. It used to open "You're Cowork, running in <name>'s
// workspace", which at the bench read as the old product and the wrong owner.
const handover = `You're Claude, in a conversation in ${NAME}'s Claude app with no folder given access, working in ${NAME}'s own Notion — this is the relocation pass for the home page build. A build script has just finished the REST pass on the "My System" page${review.built ? ' and its Weekly Review page' : ''} and left them in the named state REST-COMPLETE. Your job is the one kind of move the public API cannot perform (probed, not assumed — gap ledger F-18): **putting a linked view inside a toggle.** ${stagedList.length} staged lists go into their toggles on the home page${review.built ? `, and ${reviewMoves.length} lists go into their numbered steps on the Weekly Review page` : ''}; then two staging-marker lines are deleted. Use ONLY the connector's update_content on the pages below. Do not create or delete any list; every view already exists with its filter and columns finished — you are moving them, never rebuilding them. Everything else — both page links, the Someday door, the review page's headings, the sentinel and review cards — is already in place and was verified by the script; leave it alone.

**The home page:** \`${PAGE}\` ("My System")${review.built ? `\n**The Weekly Review page:** \`${weeklyReview.id}\`` : ''}

**The proven move pattern** (from the reference build, 2026-07-28): a linked view relocates with view id and config intact when its \`<database url>\` tag is moved within the page in one atomic two-part edit — the target toggle gains the tag, and the tag's old position is removed, in the same update. Anchor the removal on the line just above the tag's old position — once the copy exists the tag text alone is no longer unique (the full move set ran this way on a scratch build 2026-11-07). **Where each list sits now:** on the home page, every staged list is below the staging marker, so anchor on the marker's closing \`</p>\`. On the Weekly Review page, the lists setup made${review.built ? ` (${review.oldViews.length})` : ''} were never staged: they sit loose between step 8 and the "Last time" toggle${review.strays.length ? `, mixed with ${review.strays.length} other block(s) the build left alone` : ''}, so anchor each one on the block directly above its tag where it is now (step 8's closing \`</toggle>\` for the first). Only step 8's own new list sits under that page's staging marker — anchor it on the marker's closing \`</p>\`. Move ONE view per edit. After each edit, re-fetch the page and confirm the view sits inside its toggle before the next move.

**The moves, in order:**

${stagedList.map((s, i) => `${i + 1}. Move the "${s.view_name}" view (view \`${s.view_id}\`, block \`${s.wrapper_block_id}\`) from the staging area into the toggle labeled "${s.target_toggle_label}" (block \`${s.target_toggle_block_id}\`).`).join('\n')}
${stagedList.length + 1}. Delete the home page's staging-marker line (block \`${blockIds.stagingMarker}\`): "${STAGING_MARKER.slice(0, 60)}…"
${review.built ? `${reviewMoveLines}\n${stagedList.length + 2 + reviewMoves.length}. Delete the Weekly Review page's staging-marker line (block \`${review.stagingId}\`).` : ''}

**Verify when done** (fetch each page fresh; do not trust your own edits' success responses): the home page has exactly ${expectedTopLevel} top-level blocks${strayBlocks.length ? ` after the ${strayBlocks.length} pre-existing stray block(s) the script left untouched (listed below — flag them to the operator at the sitting)` : ''}; each toggle contains its view(s) — Held back, Carried, In motion, then three inside Coming up & later, then Groceries; no staged views remain at the bottom; the staging marker is gone; the page reads greeting → the check-in card → Catch a thought → the status note → What I filed → Right now … → Someday → divider → "ready when you are" → Weekly Review → The filing room → the search line → "What runs by itself — and how to pause it".${review.built ? ' On the Weekly Review page: the card, the door, then steps 1–8 each holding its list(s) (step 7 holds the Someday link and nothing else unless two Someday views were moved in under it), then "Last time" at the foot, and no staging marker.' : ''} Report the block order you actually observed.

**After you're done:** the sitting runs the hand pass from \`docs/skin/ui-authoring-playbook.md\`. What it holds — every item is something no API reaches, or something only eyes can confirm (the button and a page's property visibility are UI-only, gap ledger F-8):
- the capture button, inside the "Catch a thought" card, in place of its gray line "${PLACEHOLDER}";
- look that no list on either page, or on the Someday / Maybe page, shows a database name above it (the script switched every one off over REST — this is the eyes-on half);
- the two colour rules, then re-lock the page;
- ⚠ **open the page the capture button creates and check that the hidden \`Cleared\` checkbox is NOT visible on it** — one accidental tap hides her thought from every list. Hide it (and Notes when empty) in that page's property visibility;
- open "What runs by itself — and how to pause it" in the footer and check its pause clicks against the real Scheduled screen (they come from the help centre, not from the product);
- on a real phone: what the check-in card's EMPTY gallery renders (no "No results" or "+ New" stub), whether the cards show no title, and whether "Send ${MAINTAINER_NAME || '<name>'} a note" opens a ready-written email when tapped (backdate the heartbeat to see it).
The page is deliberately left UNLOCKED until that pass closes.${warnings.length ? `\n\n**⚠ Warnings from the build:**\n${warnings.map((w) => `- ${w}`).join('\n')}` : ''}

<details><summary>Machine-readable manifest</summary>

\`\`\`json
${JSON.stringify(machine, null, 2)}
\`\`\`

</details>
`;

writeFileSync(HANDOVER_PATH, handover);
// In the workshop the path is the point; under the launcher it is a temporary
// file the launcher copies and deletes, and its name means nothing to her.
console.log(IN_WORKSHOP ? `\n  handover written: ${HANDOVER_PATH}` : '\n  handover written (the note for the next step).');

// ---------- verdict ----------
if (failures.length) {
  console.error(`\nFAIL — REST pass finished but ${failures.length} self-check(s) did not pass:`);
  for (const f of failures) console.error('  ✗ ' + f);
  console.error('Fix before handing over. The page is in an unverified state — do NOT run the connector pass on it.');
  process.exit(1);
}
// The lib's end-of-run backstop, on the clean path only: a batch that recorded
// writes and never completed a verification is the "wrote, forgot to check" drift,
// and it must not be able to reach a PASS. (A verification that RAN and disagreed
// is already a recorded failure above, which is why this sits after that exit.)
surfacedBatch.assertVerified();
pageStructure.assertVerified();
if (review.built) reviewStructure.assertVerified();

const viewCount = Object.keys(createdViews).length;
console.log(`\nPASS — REST-COMPLETE. ${expectedTail.length} blocks in order, all ${viewCount} views verified (filters, tokens, columns, three-way counts), ${review.built ? 'the Weekly Review page dressed and checked, ' : ''}sentinel drilled both directions, review card drilled through both ripeness stages and restored, heartbeat stamped ${TODAY}.${warnings.length ? ` ${warnings.length} warning(s) — see above and the handover.` : ''}`);
// The launcher prints its own last lines (where the note went, "Done — you can
// close this window"), so under it this script's tail ends at the verdict.
if (IN_WORKSHOP) console.log(`Next: paste ${HANDOVER_PATH} into a conversation in the client's Claude app (no folder given access) for the relocation pass, then run the hand pass from docs/skin/ui-authoring-playbook.md.`);
