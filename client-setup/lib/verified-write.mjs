/**
 * verified-write.mjs — the write verb that verifies.
 *
 * Owner: act:350304af. Evidence: gap-ledger rows F-3, F-4, F-18, F-19
 * (docs/cowork-capabilities.md).
 *
 * WHY THIS EXISTS. This platform returns success for writes that did not
 * happen. Five confirmed instances: the connector's delete flag returned
 * SUCCESS and did nothing (F-3); view-configuration writes silently drop
 * clauses and keys they don't support (F-1's discovery evidence, and the
 * REST view PATCH); PATCH /v1/blocks/{id} with a new parent returns 200
 * and no-ops (F-18); the same on workspace-level pages (F-19); and the
 * scheduled-task disable call's response cannot be trusted at face value.
 * F-4 is the sibling hazard on the READ side: a page-render fetch echoed a
 * just-made write over a stale render, so even a read-back must be an
 * independent, live read — never the surface that just accepted the write.
 * The near-miss that motivates the whole family: a run once claimed a
 * confidentiality write it never performed.
 *
 * Until now every script did its own read-backs by hand, so every script
 * could forget one. This module moves the discipline from guidance to
 * structure (.claude/rules/enforcement-pipeline.md): scripts write through
 * these verbs, and these verbs verify — an unverified write becomes hard
 * to express rather than easy to forget. Precedent for the shared-lib
 * shape: scripts/gap-ledger-lib.mjs (one parser, two consumers).
 *
 * THE CONTRACT.
 *  - verifiedWrite() performs the write, then an INDEPENDENT re-read, then
 *    checks what actually landed against what was asked for, and THROWS on
 *    mismatch. It returns the read-back — never the write's own response.
 *    The write's response may ADDRESS the read (a created id says where to
 *    look); it never ANSWERS it (a 200 says nothing about effect).
 *  - createWriteBatch() is the budget-shaped variant (F-17: the Free plan
 *    allows exactly 10 direct queries per hour window). Many writes, ONE
 *    verification read covering all of them — the daily-run skill's batch
 *    arithmetic, as code. Per-row read-backs are the other failure mode:
 *    a run starved by its own diligence.
 *  - unverifiedWrite() is the explicit escape hatch. Some writes are not
 *    worth a read (selection criterion, Oren 2026-07-29: verify when a
 *    false success would be expensive or invisible — confidentiality
 *    strips, clearing verdicts, deletions, the heartbeat stamp). Skipping
 *    is allowed; skipping SILENTLY is not, so the hatch demands a reason.
 *
 * TWO FAILURES, TWO ERRORS — the distinction matters downstream:
 *  - VerificationError: the read succeeded and DISAGREES. The lie is
 *    caught; the state is known-bad.
 *  - UnverifiedStateError: the verification read itself failed. The write
 *    may or may not have landed; the state is UNKNOWN, which must never be
 *    reported as success (this mirrors the extender's handling).
 *
 * ON COMPARISON — why there is a toolkit instead of a deep-equal. Notion
 * normalizes values on store: property names become ids (and schema reads
 * return those ids URL-encoded — "r%60Mk" — while stored filters carry the
 * raw form — "r`Mk"); ids come back dashed where undashed went in; object
 * key order is not preserved; icons are rehomed into native icon objects.
 * A naive deep-equal against the request body false-alarms on all of these,
 * and a guard that cries wolf gets disabled by the first person it blocks.
 * So the caller states an EXPECTATION about the read-back (a predicate),
 * built from the normalization-aware comparators below — all of them
 * transcribed from read-back logic already proven live in
 * scripts/build-home-surface.mjs and scripts/convert-views-to-relative.mjs.
 */

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class VerificationError extends Error {
  constructor(label, detail) {
    super(
      `VERIFICATION FAILED — ${label}: the write claimed success but an ` +
      `independent read disagrees. ${detail} Do not report this operation as done.`,
    );
    this.name = 'VerificationError';
    this.label = label;
    this.detail = detail;
  }
}

export class UnverifiedStateError extends Error {
  constructor(label, cause) {
    super(
      `UNVERIFIED — ${label}: the write may have landed, but the independent ` +
      `verification read failed (${cause?.message ?? cause}). The state is ` +
      `unknown; check by hand and do not report this operation as done.`,
    );
    this.name = 'UnverifiedStateError';
    this.label = label;
    this.cause = cause;
  }
}

// ---------------------------------------------------------------------------
// The write verbs
// ---------------------------------------------------------------------------

/**
 * Perform one write and verify it by an independent read.
 *
 * @param {object} spec
 * @param {string}   spec.label  What is being written, for failure messages.
 * @param {Function} spec.write  () => Promise — performs the write. A thrown
 *   write propagates untouched: a loud failure needs no help from us.
 * @param {Function} spec.read   (writeResponse) => Promise — the INDEPENDENT
 *   read. Receives the write's response for ADDRESSING only (a created id
 *   says where to look); never treat it as evidence of effect. Must not be
 *   the render/surface that just accepted the write (F-4).
 * @param {Function} spec.expect (readBack) => true | string — returns exactly
 *   `true` when the read-back shows what was asked for, or a string saying
 *   what is wrong. ANY other return fails: a predicate that forgets to
 *   return must fail loud on its first run, not pass silently forever.
 * @returns the read-back — the only evidence this function ever returns.
 * @throws {VerificationError}   read succeeded, disagreed (or expect threw).
 * @throws {UnverifiedStateError} the verification read itself failed.
 */
export async function verifiedWrite({ label, write, read, expect }) {
  if (typeof label !== 'string' || !label.trim()) {
    throw new TypeError('verifiedWrite requires a label — a failure must name what it was verifying.');
  }
  if (typeof write !== 'function' || typeof read !== 'function' || typeof expect !== 'function') {
    throw new TypeError(`verifiedWrite("${label}"): write, read, and expect must all be functions.`);
  }
  const response = await write();
  let readBack;
  try {
    readBack = await read(response);
  } catch (err) {
    throw new UnverifiedStateError(label, err);
  }
  let verdict;
  try {
    verdict = await expect(readBack);
  } catch (err) {
    verdict = `the expectation itself threw: ${err?.message ?? err}`;
  }
  if (verdict !== true) {
    throw new VerificationError(
      label,
      typeof verdict === 'string'
        ? verdict
        : `the read-back did not meet the expectation (expect() returned ${JSON.stringify(verdict)} — return exactly true to pass).`,
    );
  }
  return readBack;
}

/**
 * Many writes, one verification read (F-17: direct queries are budgeted at
 * ten per hour window on the Free plan, so per-row verification starves the
 * run — the daily run's batch arithmetic is the model).
 *
 * Usage:
 *   const batch = createWriteBatch('cleared ticks');
 *   for (const row of rows) {
 *     await batch.write({
 *       key: row.id,
 *       write: () => api('PATCH', `/pages/${row.id}`, {...}),
 *       expect: (subject) => subject?.properties?.Cleared?.checkbox === true
 *         || 'Cleared did not read back ticked',
 *     });
 *   }
 *   await batch.verify(() => listAll(`/data_sources/${ds}/query`, {}));
 *
 * verify(read, {find}) performs the ONE read, locates each item's subject in
 * the returned collection (by default: Map.get, or array lookup by Notion id
 * dash-insensitively, or plain property access), and runs every expectation.
 * A subject that is ABSENT is passed as undefined — which is exactly what a
 * trash/deletion expectation wants to see, so predicates decide what absence
 * means. All failures are collected into one VerificationError.
 *
 * assertVerified() is the end-of-run backstop: a batch with writes recorded
 * and no completed verify() throws, so a script cannot drift into "wrote,
 * forgot to check" without a loud exit.
 */
export function createWriteBatch(batchLabel) {
  if (typeof batchLabel !== 'string' || !batchLabel.trim()) {
    throw new TypeError('createWriteBatch requires a label.');
  }
  const items = [];
  let verified = true; // an empty batch has nothing to verify

  return {
    get size() { return items.length; },

    async write({ key, label, write, expect }) {
      if (key === undefined || key === null) {
        throw new TypeError(`batch "${batchLabel}": every write needs a key so its subject can be found in the verification read.`);
      }
      if (typeof write !== 'function' || typeof expect !== 'function') {
        throw new TypeError(`batch "${batchLabel}", key ${String(key)}: write and expect must be functions.`);
      }
      const response = await write();
      items.push({ key, label: label ?? `item ${String(key)}`, expect });
      verified = false;
      return response; // addressing only — never evidence
    },

    async verify(read, { find } = {}) {
      let collection;
      try {
        collection = await read();
      } catch (err) {
        throw new UnverifiedStateError(batchLabel, err);
      }
      const failures = [];
      for (const item of items) {
        const subject = (find ?? defaultFind)(collection, item.key);
        let verdict;
        try {
          verdict = await item.expect(subject, collection);
        } catch (err) {
          verdict = `the expectation itself threw: ${err?.message ?? err}`;
        }
        if (verdict !== true) {
          failures.push(`${item.label}: ${typeof verdict === 'string' ? verdict : 'the read-back did not meet the expectation'}`);
        }
      }
      if (failures.length) {
        throw new VerificationError(
          batchLabel,
          `${failures.length} of ${items.length} write(s) failed verification — ${failures.join(' · ')}`,
        );
      }
      verified = true;
      return collection;
    },

    assertVerified() {
      if (!verified) {
        throw new UnverifiedStateError(
          batchLabel,
          new Error(`${items.length} write(s) were recorded but verify() never ran to completion`),
        );
      }
    },
  };
}

/**
 * The explicit escape hatch: perform a write WITHOUT verification, on the
 * record. Refuses to run without a stated reason, so the decision that a
 * write is not worth a read is always visible at the call site and in the
 * result — never an omission someone has to notice.
 */
export async function unverifiedWrite({ label, write, reason }) {
  if (typeof label !== 'string' || !label.trim()) {
    throw new TypeError('unverifiedWrite requires a label.');
  }
  if (typeof reason !== 'string' || !reason.trim()) {
    throw new TypeError(
      `unverifiedWrite("${label}") requires a reason — skipping verification is allowed, skipping it silently is not. ` +
      'Say why a false success here would be cheap and visible (the selection criterion), or use verifiedWrite.',
    );
  }
  if (typeof write !== 'function') {
    throw new TypeError(`unverifiedWrite("${label}"): write must be a function.`);
  }
  const response = await write();
  return { unverified: true, label, reason, response };
}

// ---------------------------------------------------------------------------
// Comparison toolkit — normalization-aware, transcribed from read-back logic
// proven live in build-home-surface.mjs and convert-views-to-relative.mjs.
// ---------------------------------------------------------------------------

/** Notion ids compare dash-insensitively and case-insensitively: the same id
 *  routinely comes back dashed where undashed went in. */
export const canonId = (id) => String(id).replace(/-/g, '').toLowerCase();

export const looksLikeId = (s) =>
  typeof s === 'string' && /^[0-9a-fA-F]{32}$/.test(s.replace(/-/g, ''));

export const sameId = (a, b) =>
  a != null && b != null && canonId(a) === canonId(b);

/** Order-insensitive structural fingerprint: Notion does not preserve object
 *  key order on store, so equality must not depend on it. */
export function deepSortedStringify(node) {
  if (Array.isArray(node)) return '[' + node.map(deepSortedStringify).join(',') + ']';
  if (node && typeof node === 'object') {
    return '{' + Object.keys(node).sort().map((k) => JSON.stringify(k) + ':' + deepSortedStringify(node[k])).join(',') + '}';
  }
  return JSON.stringify(node);
}

export const semanticallyEqual = (a, b) => deepSortedStringify(a) === deepSortedStringify(b);

/**
 * Property-id → property-name map from a data-source schema. Two traps this
 * absorbs (both observed live): schema reads return property ids URL-encoded
 * ("r%60Mk") while stored filters/sorts carry the raw form ("r`Mk"), so both
 * spellings map; and the title property is referred to in stored filters by
 * the literal id "title", whatever its display name is.
 */
export function idToNameMap(schemaProperties) {
  const map = {};
  for (const [name, p] of Object.entries(schemaProperties ?? {})) {
    if (!p || typeof p.id !== 'string') continue;
    map[p.id] = name;
    try { map[decodeURIComponent(p.id)] = name; } catch { /* id was not URL-encoded */ }
    if (p.type === 'title') map.title = name;
  }
  return map;
}

/** Rewrite every `property` reference in a filter/sorts tree through the map,
 *  leaving everything else untouched. */
export function nameifyFilter(node, map) {
  if (Array.isArray(node)) return node.map((n) => nameifyFilter(n, map));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = k === 'property' && typeof v === 'string' ? (map[v] ?? v) : nameifyFilter(v, map);
    }
    return out;
  }
  return node;
}

/** Semantic filter equality: stored (id-based, any key order) vs spec
 *  (name-based) — both sides nameified, then order-insensitively compared. */
export function filtersSemanticallyEqual(stored, spec, schemaProperties) {
  const map = idToNameMap(schemaProperties);
  return semanticallyEqual(nameifyFilter(stored ?? null, map), nameifyFilter(spec ?? null, map));
}

/** Every literal yyyy-mm-dd value anywhere in a filter tree. A converted
 *  relative-date view must show NONE — a half-converted nested filter is
 *  worse than an unconverted one (convert-views-to-relative's rule). */
export function literalDatesIn(node) {
  const s = JSON.stringify(node ?? null);
  return [...s.matchAll(/"(\d{4}-\d{2}-\d{2}[^"]*)"/g)].map((m) => m[1]);
}

/** Does the filter tree contain the given relative token ("today",
 *  "one_month_from_now", "one_week_ago", …) as a stored value? */
export function containsRelativeToken(node, token) {
  return JSON.stringify(node ?? null).includes(`"${token}"`);
}

/**
 * Subset match: every key the caller ASKED FOR must be present and
 * semantically equal in what LANDED; everything Notion added on store (ids,
 * timestamps, annotations, defaults) is ignored. Id-shaped strings compare
 * dash-insensitively. Arrays compare elementwise at equal length.
 */
export function matchesSubset(actual, expected) {
  if (expected === null || typeof expected !== 'object') {
    if (looksLikeId(expected) && looksLikeId(actual)) return sameId(actual, expected);
    return actual === expected;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return false;
    return expected.every((e, i) => matchesSubset(actual[i], e));
  }
  if (actual === null || typeof actual !== 'object' || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([k, v]) => matchesSubset(actual[k], v));
}

/**
 * A comparable identity for an icon, tolerant of Notion's store-time
 * normalization (a written icon URL comes back rehomed as a native icon
 * object — lesson_notion_connector_render_facts). Emoji compare by the
 * character; URLs compare by pathname basename, which survives rehosting.
 * Anything unrecognizable gets an opaque fingerprint, so a genuinely
 * different icon still fails loud rather than matching by accident.
 */
export function iconIdentity(icon) {
  if (icon == null) return null;
  if (typeof icon === 'string') {
    return /^https?:\/\//.test(icon) ? `url:${urlBasename(icon)}` : `emoji:${icon}`;
  }
  if (typeof icon.emoji === 'string') return `emoji:${icon.emoji}`;
  const url = icon.external?.url ?? icon.file?.url ?? icon.custom_emoji?.url;
  if (typeof url === 'string') return `url:${urlBasename(url)}`;
  return `opaque:${deepSortedStringify(icon)}`;
}

function urlBasename(url) {
  try {
    return new URL(url).pathname.split('/').pop();
  } catch {
    return String(url).split(/[?#]/)[0].split('/').pop();
  }
}

function defaultFind(collection, key) {
  if (collection instanceof Map) return collection.get(key);
  if (Array.isArray(collection)) {
    return collection.find((item) => item && typeof item === 'object' && item.id != null && sameId(item.id, key));
  }
  if (collection && typeof collection === 'object') return collection[key];
  return undefined;
}
