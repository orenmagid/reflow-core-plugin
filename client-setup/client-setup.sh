#!/bin/bash
# client-setup.sh — the one-paste launcher a CLIENT runs in her own Terminal.
#
# Owner: act:05ca8051. Design of record: B3 in docs/plans/bench-before-lily.md.
# Exercised by the bench's Phase 4 step 3 (act:07ebed7a) — that run, not the test
# suite beside this file, is the proof that it works against Notion.
#
# WHAT IT DOES. Runs the two setup programs against the client's own Notion
# workspace, on her Mac, with her key, without the key ever entering a
# conversation: scripts/convert-views-to-relative.mjs, then
# scripts/build-home-surface.mjs. She pastes one line, answers one hidden
# prompt, and reads one last line.
#
# WHERE SHE GETS IT FROM. Not this repo: the workshop repo is PRIVATE, so a
# client's download of it is a 404 (bench 2026-12-05, act:9175341d). This file
# and the three it downloads are published into the PUBLIC plugin repo,
# orenmagid/reflow-core-plugin, in its client-setup/ folder, by
# scripts/publish-plugin.sh — which copies them from this repo's committed
# copies and refuses to publish if they have drifted. Never edit the plugin
# repo's copies; edit these and publish. The commit on the line is the PLUGIN
# repo's commit, so a change here reaches her only after the next publish.
#
# THE ONE LINE OREN SENDS (by text message; never through a Claude conversation).
# scripts/publish-plugin.sh prints it at the end of every publish. To print it
# again for whatever the plugin repo's main holds now:
#
#   c=$(git ls-remote https://github.com/orenmagid/reflow-core-plugin.git refs/heads/main | cut -f1); [ ${#c} = 40 ] && printf '%s\n' "c=$c; /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/orenmagid/reflow-core-plugin/\$c/client-setup/client-setup.sh)\" setup \$c Lily"
#
# which prints a line of this shape (the commit appears once, at the front):
#
#   c=<40-character commit>; /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/orenmagid/reflow-core-plugin/$c/client-setup/client-setup.sh)" setup $c Lily
#
# ⚠ Send it by PASTING, never by retyping: a phone keyboard turns the straight
# quotes into curly ones and the line stops working. The line deliberately
# contains no double hyphen, which the same keyboards turn into a dash.
#
# Usage (what follows the script text; `setup` is only a label for $0):
#   setup <commit> [first-name] [my-system-page-address]
#     <commit>      REQUIRED. The full 40-character plugin-repo commit this
#                   script came from. The two programs and lib/verified-write.mjs
#                   are downloaded from the SAME commit, so what runs is what
#                   the bench exercised. A branch name is refused: it can move.
#     [first-name]  The client's first name, for the handover. Asked for once
#                   at the start when absent.
#     [page]        FALLBACK ONLY. The address (or id) of her My System page,
#                   for when Notion's search has not caught up with a page made
#                   minutes ago. It is still read and checked by title.
# From a checkout, the same arguments: bash scripts/client-setup.sh <commit> [name] [page]
#
# RULES THIS FILE KEEPS (do not relax one without re-running the refute pass):
#  - bash 3.2 only (macOS ships 3.2): no arrays, no ${x,,}, no `timeout`, no
#    GNU-only flags. Run as `bash -c "<text>"`, so never rely on $0 or a path.
#  - THE KEY: read at a hidden prompt, held in one shell variable, and handed to
#    Node only as NOTION_TOKEN in that one process's environment. Never in an
#    argument, a file, a message, or `export`. No Notion call is made with curl,
#    because a curl header is an argument and `ps` shows every user's arguments.
#    What this does NOT do: hide the key from her own account. `ps -E` (or
#    `ps eww`) prints a running process's environment to the same user, so for
#    the minutes a program runs, anything running as her could read it, as can
#    an administrator (root). Other ordinary users on the Mac cannot. That is the
#    boundary, by design (act:116621d6).
#  - THE CLIPBOARD: she copies the key from her password manager, so it sits on
#    her clipboard. Every exit after the key prompt appears clears it, unless the
#    note for the next step has already replaced it.
#  - ONCE THE REAL RUNS BEGIN (CHANGED=1), her Notion may have changed and a
#    second paste could build twice. Every last line from there on says so
#    ($MAYBE_CHANGED or "don't paste the line again"); none says nothing changed.
#  - ALWAYS pass --db. The converter's built-in default is the REFERENCE build.
#  - A title match alone is never trusted: Actions must be a direct child of the
#    one My System page AND its own record must name that page as its parent.
#  - Nothing is installed. Everything downloaded lives in one temporary folder
#    that is removed on every exit, including Control-C and a closed window.
#  - Every line she reads meets core/skills/voice/SKILL.md. The LAST line is the
#    one she reads; program output above it is for whoever is on the call.
#  - Everything that ACTS is inside main(), and the file's last line calls it.
#    `bash -c "$(curl …)"` runs whatever text arrived, even when the download
#    was cut off partway; a cut-off copy then only defines functions and runs
#    nothing (the rustup/nvm installer pattern). Never add an action outside it.
#  - Echo stays OFF from the key prompt until exit, and on exit any typing still
#    waiting is thrown away before the terminal is restored. Otherwise a second
#    paste of the key ("did it take?") shows on screen and, after exit, the
#    login shell runs it as a command and saves it in its history file.
#
# TEST HOOKS (scripts/test/client-setup.test.mjs). Honoured ONLY when
# REFLOW_SETUP_TEST_API is a loopback address (http://127.0.0.1:<port>), so no
# setting can send a real key anywhere but this machine:
#   REFLOW_SETUP_TEST_API       where the page-and-list lookup sends its calls
#   REFLOW_SETUP_TEST_NODE_SHA  the checksum expected of the (fake) Node archive
#   REFLOW_SETUP_TEST_PAUSE     seconds to wait at one named point (interrupt tests)

set +x
set -u
umask 077

# The PUBLIC plugin repo, and the folder scripts/publish-plugin.sh puts these
# files in. Both must agree with that script (scripts/test pins it).
REPO_RAW="https://raw.githubusercontent.com/orenmagid/reflow-core-plugin"
SETUP_DIR="client-setup"
LOOKS_AFTER="Oren"

# Node LTS "Krypton", released 2026-10-27; pinned 2026-11-13 from
# https://nodejs.org/dist/v24.22.2/SHASUMS256.txt. To move the pin, change all
# three lines together from that release's own SHASUMS256.txt, and choose a
# release at least two weeks old.
NODE_VERSION="v24.22.2"
NODE_SHA_ARM64="aa9549349e47dffaa42dcf95d6e06ade8c4bdafc980979883b88767670df385a"
NODE_SHA_X64="d5e336d588c45be0c37dbd52cc29895593009ca4997a77a1fd02815131ed0e52"

COMMIT="${1:-}"
NAME="${2:-}"
PAGE_HINT="${3:-}"

TMP=""
CHILD=""
KEY=""
NODE=""
STTY_SAVED=""
FINAL=""
KEY_ASKED=0
CLIP_NOTE=0
NOTHING="Nothing was changed."
MAYBE_CHANGED="Some of your Notion may already have changed. Don't paste the line again — tell $LOOKS_AFTER."

say() { printf '%s\n' "$*"; }

# stop <exit code> <the one sentence she reads last>
stop() {
  FINAL="$2"
  exit "$1"
}

on_exit() {
  code=$?
  trap '' INT TERM HUP
  trap - EXIT
  KEY=""
  if [ -n "$CHILD" ]; then
    kill "$CHILD" 2>/dev/null
    wait "$CHILD" 2>/dev/null
  fi
  if [ -n "$STTY_SAVED" ]; then
    # Throw away anything typed or pasted while this ran (a second paste of the
    # key, above all) so the login shell never sees it. With line mode off and a
    # zero wait, the read ends at once when nothing is waiting.
    stty -echo -icanon min 0 time 0 2>/dev/null && cat > /dev/null 2>&1
    stty "$STTY_SAVED" 2>/dev/null
  fi
  case "$TMP" in
    */reflow-setup.*) rm -rf "$TMP" 2>/dev/null ;;
  esac
  # The key she pasted is still on her clipboard unless the note replaced it.
  # Nothing of the key is involved: an empty string replaces whatever is there.
  if [ "$KEY_ASKED" = "1" ] && [ "$CLIP_NOTE" != "1" ] && command -v pbcopy >/dev/null 2>&1; then
    printf '' | pbcopy 2>/dev/null
  fi
  if [ -z "$FINAL" ] && [ "$CHANGED" = "0" ]; then
    FINAL="This stopped before it finished, and $LOOKS_AFTER can see why above. $NOTHING"
  elif [ -z "$FINAL" ]; then
    FINAL="This stopped before it finished. $MAYBE_CHANGED"
  fi
  {
    printf '\n%s\n' "$FINAL"
  } 2>/dev/null
  exit "$code"
}

on_signal() {
  if [ "$CHANGED" = "0" ]; then
    FINAL="Stopped, because Control-C was pressed or the window was closed. $NOTHING"
  else
    FINAL="Stopped, because Control-C was pressed or the window was closed. $MAYBE_CHANGED"
  fi
  exit 130
}

CHANGED=0

main() {
trap on_exit EXIT
trap on_signal INT TERM HUP

# ---------- test hooks: loopback only ----------
API_BASE="https://api.notion.com/v1"
TEST_MODE=0
RETRY_MS=4000
if [ -n "${REFLOW_SETUP_TEST_API:-}" ]; then
  port="${REFLOW_SETUP_TEST_API#http://127.0.0.1:}"
  case "$port" in
    ''|*[!0-9]*)
      stop 2 "This was started with a test setting that is not allowed, so nothing was run. $NOTHING" ;;
  esac
  if [ "$port" = "$REFLOW_SETUP_TEST_API" ]; then
    stop 2 "This was started with a test setting that is not allowed, so nothing was run. $NOTHING"
  fi
  API_BASE="$REFLOW_SETUP_TEST_API/v1"
  TEST_MODE=1
  RETRY_MS=0
  say "TEST MODE: Notion calls go to $REFLOW_SETUP_TEST_API on this machine."
fi

test_pause() {
  if [ "$TEST_MODE" = "1" ] && [ "${REFLOW_SETUP_TEST_PAUSE:-}" = "$1" ]; then
    : > "$TMP/paused-at-$1"
    sleep 30 &
    CHILD=$!
    wait "$CHILD"
    CHILD=""
  fi
}

# ---------- 1. the line itself, and the machine ----------
RESEND="Ask $LOOKS_AFTER to send the line again."
if [ "${#COMMIT}" -ne 40 ]; then
  say "usage: setup <40-character commit> [first-name] [my-system-page-address]" >&2
  stop 2 "The line that was pasted is missing a piece, so nothing was run. $NOTHING $RESEND"
fi
case "$COMMIT" in
  *[!0-9a-f]*)
    say "usage: setup <40-character commit> [first-name] [my-system-page-address]" >&2
    stop 2 "The line that was pasted is missing a piece, so nothing was run. $NOTHING $RESEND" ;;
esac

if [ "$(uname -s 2>/dev/null)" != "Darwin" ]; then
  stop 3 "This only runs on a Mac, so nothing was run. $NOTHING"
fi
case "$(uname -m 2>/dev/null)" in
  arm64)  NODE_ARCH="arm64"; NODE_SHA="$NODE_SHA_ARM64" ;;
  x86_64) NODE_ARCH="x64";   NODE_SHA="$NODE_SHA_X64" ;;
  *) stop 3 "This Mac is a kind this was not made for, so nothing was run. $NOTHING" ;;
esac
if [ "$TEST_MODE" = "1" ] && [ -n "${REFLOW_SETUP_TEST_NODE_SHA:-}" ]; then
  NODE_SHA="$REFLOW_SETUP_TEST_NODE_SHA"
fi

# Where her answers come from. Pasted as `bash -c "$(curl …)"`, the keyboard is
# standard input. If someone pipes the script in instead, fall back to the
# terminal itself. Tests supply both answers on standard input.
if [ -t 0 ] || [ "$TEST_MODE" = "1" ]; then
  ASK_FROM=/dev/stdin
else
  ASK_FROM=/dev/tty
  if ! { : < /dev/tty; } 2>/dev/null; then
    stop 3 "This needs to be pasted into the Terminal app, so nothing was run. $NOTHING"
  fi
fi
if [ -t 0 ]; then
  STTY_SAVED=$(stty -g 2>/dev/null) || STTY_SAVED=""
fi

TMP=$(mktemp -d "${TMPDIR:-/tmp}/reflow-setup.XXXXXX") || TMP=""
if [ -z "$TMP" ] || [ ! -d "$TMP" ]; then
  TMP=""
  stop 3 "This Mac would not make a temporary folder, so nothing was run. $NOTHING"
fi
cd "$TMP" || stop 3 "This Mac would not open a temporary folder, so nothing was run. $NOTHING"

# ---------- 2. her two answers, first, so the rest runs without her ----------
say ""
if [ -z "$NAME" ]; then
  say "This sets up your home page in Notion. It asks you two things, then takes a few minutes."
else
  say "This sets up your home page in Notion. It asks you one thing, then takes a few minutes."
fi
say ""

# Her answers are read with the builtin `read` and trimmed with the shell's own
# expansions: no other program is ever started with an answer in its arguments.
ask() { # ask <variable> [hidden]
  if [ "$ASK_FROM" = "/dev/tty" ]; then
    if [ "${2:-}" = "hidden" ]; then IFS= read -rs "$1" < /dev/tty; else IFS= read -r "$1" < /dev/tty; fi
  else
    if [ "${2:-}" = "hidden" ]; then IFS= read -rs "$1"; else IFS= read -r "$1"; fi
  fi
}

if [ -z "$NAME" ]; then
  printf '%s' "What's your first name? "
  ask NAME || true
fi
# The name becomes one argument to Node and a word in the handover. It is never
# re-read by a shell, so only an empty one, a leading hyphen (it would read as a
# flag) and control characters are refused.
NAME="${NAME#"${NAME%%[![:space:]]*}"}"
NAME="${NAME%"${NAME##*[![:space:]]}"}"
case "$NAME" in
  ''|-*|*[[:cntrl:]]*)
    stop 6 "That name had something in it this can't use, so nothing was run. $NOTHING Paste the line again and type just your first name." ;;
esac
if [ "${#NAME}" -gt 40 ]; then
  stop 6 "That name was too long for this to use, so nothing was run. $NOTHING Paste the line again and type just your first name."
fi

KEY_ASKED=1
say ""
say "Now your Notion key. Copy it from your password manager, paste it here, and press Return."
say "Nothing will show as you paste. That is on purpose, so the key stays off the screen. Paste it once."
# Echo goes off here and stays off until exit (on_exit restores it), so a second
# paste while this runs never shows. `read -s` keeps it off: it restores the
# state it found.
if [ -n "$STTY_SAVED" ]; then
  stty -echo 2>/dev/null
fi
tries=0
while :; do
  tries=$((tries + 1))
  printf '%s' "Your Notion key: "
  KEY=""
  ask KEY hidden || true
  printf '\n'
  KEY="${KEY//[[:space:]]/}"
  key_ok=1
  case "$KEY" in
    ntn_?*) ;;
    *) key_ok=0 ;;
  esac
  case "$KEY" in
    *[!A-Za-z0-9_-]*) key_ok=0 ;;
  esac
  if [ "$key_ok" = "1" ]; then
    break
  fi
  KEY=""
  if [ "$tries" -ge 3 ]; then
    stop 6 "What was pasted was not a Notion key, so nothing was run. $NOTHING A Notion key starts with ntn_. Copy it from your password manager and paste the line again."
  fi
  say "That was not a Notion key. A Notion key starts with ntn_. Copy it from your password manager and paste it again."
done
say "Thank you."
# Echo stays off from the key prompt to the end, and Terminal shows a small lock
# at the cursor all that time. At the bench it read as something wrong.
say "You may see a small lock in this window until it finishes. That's normal — it keeps your key off the screen."
test_pause after-key

# ---------- 3. Node: an existing one if it is new enough, else a temporary one ----------
find_node() {
  n=$(command -v node 2>/dev/null) || return 1
  v=$("$n" -p 'process.versions.node.split(".")[0]' 2>/dev/null) || return 1
  case "$v" in
    ''|*[!0-9]*) return 1 ;;
  esac
  [ "$v" -ge 18 ] || return 1
  NODE="$n"
  return 0
}

fetch() { # fetch <url> <file> [progress]
  if [ "${3:-}" = "progress" ] && [ -t 1 ]; then
    fetch_showing_progress "$1" "$2"
    return $?
  fi
  curl -fsSL --proto '=https' --tlsv1.2 --connect-timeout 20 --max-time 900 --retry 2 -o "$2" "$1"
}

# Our own short progress line, not curl's -# bar: that bar fills the whole width
# and parks the cursor in the last column, where Terminal draws its lock, so
# "86.6%" read as "86.6" and a lock (bench 2026-12-05). This line stays short
# and leaves the cursor just after the "%". The size comes from the response's
# own headers; without one it counts megabytes instead.
show_progress() { # show_progress <file> <headers file>
  got=$({ wc -c < "$1"; } 2>/dev/null | tr -d ' ')   # the file may not exist yet
  case "$got" in ''|*[!0-9]*) got=0 ;; esac
  total=$(sed -n 's/^[Cc][Oo][Nn][Tt][Ee][Nn][Tt]-[Ll][Ee][Nn][Gg][Tt][Hh]:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$2" 2>/dev/null | tail -n 1)
  case "$total" in ''|*[!0-9]*) total=0 ;; esac
  if [ "$total" -gt 0 ] || [ "$got" = "0" ]; then
    pct=0
    [ "$total" -gt 0 ] && pct=$((got * 100 / total))
    [ "$pct" -gt 100 ] && pct=100
    printf '\r\033[K  So far: %s%% ' "$pct"
  else
    printf '\r\033[K  So far: %s MB ' "$((got / 1048576))"
  fi
}

fetch_showing_progress() { # <url> <file>
  hdr="$2.headers"
  : > "$hdr"
  # curl's own complaints go to a file and are shown after the line ends, so
  # they never land in the middle of it.
  curl -fsSL --proto '=https' --tlsv1.2 --connect-timeout 20 --max-time 900 --retry 2 -D "$hdr" -o "$2" "$1" 2> "$2.err" &
  CHILD=$!
  while kill -0 "$CHILD" 2>/dev/null; do
    show_progress "$2" "$hdr"
    sleep 1
  done
  wait "$CHILD"
  rc=$?
  CHILD=""
  if [ "$rc" = "0" ]; then
    show_progress "$2" "$hdr"
  fi
  printf '\n'
  if [ "$rc" != "0" ] && [ -s "$2.err" ]; then
    cat "$2.err" >&2
  fi
  rm -f "$hdr" "$2.err"
  return "$rc"
}

AGAIN="Check that this Mac is online, then paste the line again."

if ! find_node; then
  say ""
  say "Getting a small helper program this needs. It can take a minute or two, and it is deleted again at the end."
  NODE_DIR="node-$NODE_VERSION-darwin-$NODE_ARCH"
  if ! fetch "https://nodejs.org/dist/$NODE_VERSION/$NODE_DIR.tar.gz" "$TMP/node.tar.gz" progress; then
    stop 4 "The helper program would not download, so nothing was run. $NOTHING $AGAIN"
  fi
  GOT_SHA=$(shasum -a 256 "$TMP/node.tar.gz" 2>/dev/null | awk '{print $1}')
  if [ -z "$GOT_SHA" ] || [ "$GOT_SHA" != "$NODE_SHA" ]; then
    say "checksum mismatch for $NODE_DIR.tar.gz: expected $NODE_SHA, got ${GOT_SHA:-nothing}" >&2
    stop 5 "The helper program did not arrive in one piece, so this stopped before using it. $NOTHING Paste the line again, and if it stops here twice, tell $LOOKS_AFTER."
  fi
  if ! tar -xzf "$TMP/node.tar.gz" -C "$TMP" 2>/dev/null || [ ! -x "$TMP/$NODE_DIR/bin/node" ]; then
    stop 5 "The helper program would not open, so nothing was run. $NOTHING Paste the line again, and if it stops here twice, tell $LOOKS_AFTER."
  fi
  rm -f "$TMP/node.tar.gz"
  NODE="$TMP/$NODE_DIR/bin/node"
  if ! "$NODE" -e 'process.exit(0)' 2>/dev/null; then
    stop 5 "The helper program would not start on this Mac, so nothing was run. $NOTHING Tell $LOOKS_AFTER."
  fi
fi

# ---------- 4. the two programs, from the same commit as this script ----------
# The list must match SETUP_FILES in scripts/publish-plugin.sh (scripts/test pins it).
mkdir -p "$TMP/scripts/lib" || stop 3 "This Mac would not make a temporary folder, so nothing was run. $NOTHING"
for f in convert-views-to-relative.mjs build-home-surface.mjs lib/verified-write.mjs; do
  if ! fetch "$REPO_RAW/$COMMIT/$SETUP_DIR/$f" "$TMP/scripts/$f" || [ ! -s "$TMP/scripts/$f" ]; then
    say "could not download $SETUP_DIR/$f at commit $COMMIT" >&2
    stop 4 "The setup programs would not download, so nothing was run. $NOTHING $AGAIN"
  fi
done

# ---------- 5. find her My System page and the Actions list under it ----------
cat > "$TMP/find-system.mjs" <<'FIND_EOF'
// Written by client-setup.sh. Finds exactly one "My System" page and exactly one
// "Actions" database directly under it, READS ONLY, and prints their ids.
// The key arrives as NOTION_TOKEN in the environment and is never printed.
const API = process.env.REFLOW_FIND_API;
const TOKEN = (process.env.NOTION_TOKEN ?? '').trim();
const HINT = (process.env.REFLOW_FIND_PAGE ?? '').trim();
const RETRY_MS = Number(process.env.REFLOW_FIND_RETRY_MS ?? 4000);
const VERSION = '2025-09-03';

class Stop extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

async function api(method, path, body) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${TOKEN}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (err) {
      throw new Stop(27, `${method} ${path}: no answer from Notion (${err?.cause?.code ?? err?.name ?? 'network'})`);
    }
    if (res.status === 429 && attempt < 4) {
      await new Promise((r) => setTimeout(r, Number(res.headers.get('retry-after') ?? 1) * 1000));
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Stop(21, `${method} ${path} -> 401: Notion did not accept the key`);
    if (!res.ok) {
      const err = new Stop(27, `${method} ${path} -> ${res.status}: ${String(json?.code ?? '')} ${String(json?.message ?? '').slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return json;
  }
}

const norm = (s) => (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const bare = (id) => String(id ?? '').replace(/-/g, '').toLowerCase();
const plain = (rich) => (Array.isArray(rich) ? rich.map((t) => t?.plain_text ?? '').join('') : '');
const pageTitle = (page) => {
  for (const prop of Object.values(page?.properties ?? {})) {
    if (prop?.type === 'title') return plain(prop.title);
  }
  return '';
};
const gone = (o) => o?.in_trash === true || o?.archived === true;

async function searchMySystem() {
  const hits = new Map();
  let cursor;
  do {
    const res = await api('POST', '/search', {
      query: 'My System',
      filter: { property: 'object', value: 'page' },
      page_size: 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    for (const r of res.results ?? []) {
      if (r?.object === 'page' && !gone(r) && norm(pageTitle(r)) === 'my system') hits.set(bare(r.id), r);
    }
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return [...hits.values()];
}

async function children(blockId) {
  const out = [];
  let cursor;
  do {
    const res = await api('GET', `/blocks/${blockId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    out.push(...(res.results ?? []));
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return out;
}

// Does this database's own record lead back to the page? Never a title alone.
async function leadsTo(parent, pageId) {
  let p = parent;
  for (let hop = 0; hop < 8 && p; hop++) {
    if (p.type === 'page_id') return bare(p.page_id) === bare(pageId);
    if (p.type !== 'block_id') return false;
    const block = await api('GET', `/blocks/${p.block_id}`);
    p = block.parent;
  }
  return false;
}

async function main() {
  if (!TOKEN || !API) throw new Stop(27, 'the lookup was started without its settings');

  let page;
  if (HINT) {
    const m = HINT.split(/[?#]/)[0].replace(/-/g, '').match(/[0-9a-fA-F]{32}/g);
    if (!m) throw new Stop(22, 'the page address on the line holds no page id');
    try {
      page = await api('GET', `/pages/${m[m.length - 1].toLowerCase()}`);
    } catch (err) {
      if (err.status === 404 || err.status === 400) throw new Stop(22, `the page address on the line does not open: ${err.message}`);
      throw err;
    }
    if (gone(page) || norm(pageTitle(page)) !== 'my system') {
      throw new Stop(22, `the page address on the line opens "${pageTitle(page)}", which is not a live page called My System`);
    }
  } else {
    let found = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      found = await searchMySystem();
      if (found.length) break;
      // A page made minutes ago can be missing from Notion's search for a while.
      if (attempt < 2) await new Promise((r) => setTimeout(r, RETRY_MS));
    }
    if (found.length === 0) throw new Stop(22, 'search found no page titled exactly "My System" (a page made minutes ago may not be searchable yet; the line takes its address as a last word)');
    if (found.length > 1) throw new Stop(23, `search found ${found.length} pages titled "My System": ${found.map((p) => p.url ?? p.id).join(', ')}`);
    page = found[0];
  }

  const kids = await children(page.id);
  if (kids.some((b) => b.type === 'child_page' && norm(b.child_page?.title) === 'the filing room')) {
    throw new Stop(26, 'a "The filing room" page already sits under My System: the home page was already built, or half built');
  }
  // The builder appends its skeleton, whose first block is the "Hi, <name>"
  // heading, long before it makes "The filing room" — so a build stopped in
  // between leaves only this sign. A re-paste would append a second skeleton.
  if (kids.some((b) => b.type === 'heading_2' && /^hi,\s/.test(norm(plain(b.heading_2?.rich_text))))) {
    throw new Stop(26, 'My System already carries the home page\'s greeting heading ("Hi, …"): an earlier build got at least as far as its skeleton');
  }
  const actions = kids.filter((b) => b.type === 'child_database' && norm(b.child_database?.title) === 'actions');
  if (actions.length === 0) throw new Stop(24, 'no database titled "Actions" sits directly under the My System page');
  if (actions.length > 1) throw new Stop(25, `${actions.length} databases titled "Actions" sit directly under the My System page`);

  const db = await api('GET', `/databases/${actions[0].id}`);
  if (gone(db) || norm(plain(db.title)) !== 'actions') throw new Stop(24, `the database under My System reads back as "${plain(db.title)}", not a live "Actions"`);
  if (!(await leadsTo(db.parent, page.id))) {
    throw new Stop(24, `the Actions database's own record does not name the My System page as its parent (${JSON.stringify(db.parent ?? null).slice(0, 160)})`);
  }

  console.log(`PAGE=${bare(page.id)}`);
  console.log(`DB=${bare(db.id)}`);
}

main().catch((err) => {
  console.error(`lookup stopped: ${err?.message ?? 'unknown reason'}`);
  process.exit(err instanceof Stop ? err.code : 27);
});
FIND_EOF

# with_key <stdout file, or ""> <node arguments…> — the ONLY place the key is handed on.
with_key() {
  out="$1"
  shift
  if [ -n "$out" ]; then
    NOTION_TOKEN="$KEY" "$NODE" "$@" > "$out" &
  else
    NOTION_TOKEN="$KEY" "$NODE" "$@" &
  fi
  CHILD=$!
  wait "$CHILD"
  rc=$?
  CHILD=""
  return "$rc"
}

say ""
say "Looking for your My System page in Notion."
export REFLOW_FIND_API="$API_BASE" REFLOW_FIND_PAGE="$PAGE_HINT" REFLOW_FIND_RETRY_MS="$RETRY_MS"
with_key "$TMP/found.txt" "$TMP/find-system.mjs"
rc=$?
TELL="$LOOKS_AFTER can see why above."
case "$rc" in
  0) ;;
  21) stop 7 "Notion did not accept that key, so nothing was run. $NOTHING Copy the key from your password manager and paste the line again." ;;
  22) stop 8 "This could not find a page called My System in your Notion, so it stopped. $NOTHING $TELL" ;;
  23) stop 9 "There is more than one page called My System in your Notion, so this stopped instead of guessing. $NOTHING $TELL" ;;
  24) stop 10 "This could not find your Actions list inside your My System page, so it stopped. $NOTHING $TELL" ;;
  25) stop 11 "There is more than one Actions list inside your My System page, so this stopped instead of guessing. $NOTHING $TELL" ;;
  26) stop 12 "Your home page looks as if it was already started, so this stopped instead of building it twice. $NOTHING $TELL" ;;
  *)  stop 17 "This could not read your Notion just now, so it stopped. $NOTHING $AGAIN" ;;
esac

PAGE_ID=$(sed -n 's/^PAGE=//p' "$TMP/found.txt" | head -n 1)
DB_ID=$(sed -n 's/^DB=//p' "$TMP/found.txt" | head -n 1)
for id in "$PAGE_ID" "$DB_ID"; do
  if [ "${#id}" -ne 32 ]; then
    stop 17 "This could not read your Notion just now, so it stopped. $NOTHING $AGAIN"
  fi
  case "$id" in
    *[!0-9a-f]*) stop 17 "This could not read your Notion just now, so it stopped. $NOTHING $AGAIN" ;;
  esac
done
if [ "$PAGE_ID" = "$DB_ID" ]; then
  stop 17 "This could not read your Notion just now, so it stopped. $NOTHING $AGAIN"
fi
say "Found it, with your Actions list inside."

# ---------- 6. a practice run of each; any failure stops with nothing written ----------
CONVERT="$TMP/scripts/convert-views-to-relative.mjs"
BUILD="$TMP/scripts/build-home-surface.mjs"
HANDOVER="$TMP/handover.md"

say ""
say "First a practice run that changes nothing. The lines that scroll past from here are for $LOOKS_AFTER, not for you."
say ""
if ! with_key "" "$CONVERT" --db "$DB_ID" --dry-run; then
  stop 13 "The practice run found something not ready in your lists, so the real run never started. $NOTHING $TELL"
fi
if ! with_key "" "$BUILD" --page "$PAGE_ID" --name "$NAME" --dry-run --handover "$HANDOVER"; then
  stop 14 "The practice run found something not ready for your home page, so the real run never started. $NOTHING $TELL"
fi
test_pause before-real

# ---------- 7. the real runs: the converter, then the home page ----------
say ""
say "The practice run was clean. Now the real one. It takes a few minutes, and you can leave it alone."
say ""
CHANGED=1
# Exit codes still tell apart where it stopped (15: the lists that go by date;
# 16: the home page, possibly at its own first checks) for whoever is helping;
# her line is the same, because what she should do is the same.
if ! with_key "" "$CONVERT" --db "$DB_ID"; then
  stop 15 "This stopped before it finished. $MAYBE_CHANGED"
fi
if ! with_key "" "$BUILD" --page "$PAGE_ID" --name "$NAME" --handover "$HANDOVER"; then
  stop 16 "This stopped before it finished. $MAYBE_CHANGED"
fi
KEY=""

if [ ! -s "$HANDOVER" ]; then
  stop 18 "Your home page is built, but the note for the next step was not written. Don't paste the line again — tell $LOOKS_AFTER."
fi

# ---------- 8. the note for the next step: Desktop and clipboard ----------
STAMP=$(date '+%Y-%m-%d %H%M')
DESK="$HOME/Desktop"
NOTE="$DESK/Home page - next step for Claude ($STAMP).md"
saved=0
if [ -d "$DESK" ] && [ ! -e "$NOTE" ] && cp "$HANDOVER" "$NOTE" 2>/dev/null; then
  saved=1
fi
copied=0
if command -v pbcopy >/dev/null 2>&1 && pbcopy < "$HANDOVER" 2>/dev/null; then
  copied=1
  CLIP_NOTE=1
fi

say ""
if [ "$copied" = "1" ] && [ "$saved" = "1" ]; then
  say "A note for the next step is copied, ready to paste into Claude when $LOOKS_AFTER says. A spare copy is on your Desktop."
elif [ "$copied" = "1" ]; then
  say "A note for the next step is copied, ready to paste into Claude when $LOOKS_AFTER says."
elif [ "$saved" = "1" ]; then
  say "A note for the next step is on your Desktop. Its name starts with Home page."
else
  cat "$HANDOVER"
  stop 19 "Your home page is built, but the note for the next step could not be saved or copied, so it is printed above. Leave this window open, don't paste the line again, and tell $LOOKS_AFTER."
fi

stop 0 "Done — your home page is built. You can close this window."
}

# The only line that acts. ${1+"$@"} rather than "$@": bash 3.2 under set -u
# calls a bare "$@" unbound when there are no arguments.
main ${1+"$@"}
