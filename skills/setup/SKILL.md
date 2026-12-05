---
name: setup
description: >-
  Build the client's system in their own Notion — the five lists, the views, the weekly
  review page, and the plumbing that holds it together. Safe to run more than once: it
  adopts and repairs whatever it finds rather than making a second copy. Use when setting up
  a new client, when the structure needs bringing up to date after a change, or when
  something in the system looks broken and needs checking over.
---

# Setting up the system

> **Before writing anything the client will read or hear, read the `voice` skill — it is the
> floor every word in this skill must meet.** Use their words and everyday English only, never
> the machinery underneath: no runs, sessions, views, databases, budgets, tools or versions.
> Say what something means for them before why it happened, say unknown as unknown, ask one
> question at a time and put it last, and never describe anything of theirs as late or behind.

This builds the thing every other skill writes into. It runs with the client there — it needs their permission before it starts, and it can't be done while nobody's watching.

**Speak to the client by default.** Some of what this sitting has to say is genuinely technical — a column of the wrong kind, a repair that needs a decision. Say that part to the person named under **Who looks after this system** in their settings, by that name, as the `voice` skill describes (and with its fallback when that line is still a placeholder); never use a name from anywhere else. Every sentence addressed to the client still meets the floor.

**The exact structure to build is the Build specification, bundled alongside this skill as `build-specification.md` (in this skill's own folder inside the plugin).** Read it before touching anything. Names, property types, option sets, the two formulas written out literally, all fifteen views with their filters and sorts, and which fields to hide. Follow it exactly. This skill describes *how to build safely*; that describes *what to build*. Where they seem to disagree, the specification wins — and say so rather than quietly picking one. **If you cannot find or read that file, stop and say so — never build from memory of what the structure probably is.** A plausible-looking build from memory is the worst outcome available: it can't be deleted, and every difference from the real specification becomes permanent.

## The thing to understand before you start

**Check before you create, always.** Never assume you are starting from nothing. Re-running this is meant to be safe and boring — it should find its own previous work and leave it alone. If re-running would produce a second copy of anything, you have got it wrong.

That is good practice under any circumstances; nobody wants a workspace with two lists called "Actions" and no way to tell which is real. And check-before-create still carries real weight, because cleanup is uneven — corrected 2026-07-27, since an earlier version of this paragraph said nothing could ever be deleted and that is wrong in two of three cases:

- **A field CAN be removed** (drop the column — executed and verified, including on a column holding data). **But dropping a column destroys whatever data is in it**, so removal is never free — and removing a column that a formula or view filter depends on is untested territory. Treat field removal as a repair tool, not an undo button.
- **A whole database CAN be archived** (executed and verified) — a duplicate from a failed build is recoverable, not permanent.
- **A single row still cannot be deleted or trashed through the connection you build with** — a gap in the connection, not a limit of Notion, and the reason stray rows are named honestly rather than hidden.

**The row gap now has a real answer for attended work: the companion delete tool exists.** It is a separate, local connection (named `notion-extender-local`) running on the client's own computer, so it answers only while their desktop app is open — and only where it has been installed for this client at all. Check for it once per sitting, never carrying the answer over from a previous one, and know its one deliberate boundary: it refuses to touch anything outside the system it was installed for. Where it is reachable, a stray row stops being permanent; where it is not, the honest accommodations below stand exactly as written, and its absence is a normal state, never an error. The careful checking stays either way.

## ★ What she did herself is not drift — adopt it, never prune it

**The specification says what must be *present*. It never says what must be *absent*.** She may open Notion and change things — add a context, add an area, start a list, rename something, add a column, make a whole new database. That is her workspace and she is allowed. **Nothing you find that you did not create is a fault, and none of it is yours to remove.**

Concretely, when the structure has more than the specification asks for:

- **Extra options on a select** — a seventh area, a sixth context, a fifth list. **Keep every one of them.** When you re-assert an option set (which is how a new option gets added), you must include the ones already there or they are destroyed and every row holding them goes blank. Read the current options first, keep them all, and append only what this sitting is adding — something she asked for, or an option a migration step names, which applies only to a build stamped from before that step (Step 9 has the versions). On a build already past it, an option the step names that is absent is covered by the next sentence. Never write an option set from the specification alone. **On a build that has been set up before, a default context, area or list that is absent is hers to have taken out.** On this one point this skill wins over the specification, whose option lists say what a fresh build starts with: an absent option is not a failed check and not something to bring up to the specification. Do not put it back: say you noticed it is gone, and add it only if she says she wants it — and then leave that removal off the card.
- **Extra views, extra list values, extra rows** — leave them. A client with more lists than shipped is a client using the product properly.
- **Extra properties** — leave them. A column you did not create may be holding something she cares about, and dropping it destroys the data.
- **A renamed database** — the address recorded in her settings is what you match on, so a rename does not lose it. Splice the new name into your working copy and carry it in the settings card you hand over (Step 9) — it lands only on their click on Update — then move on; do not rename it back.
- **A property whose *type* is wrong for the specification** — this is the one case that genuinely blocks the build, and it has its own handling further down. Stop and offer the two doors; never silently recreate it.

**Say what you found, out loud, in the summary.** "You've added a `@Office` context and a `Records` list since I was last here — I've left both alone, and they go into your settings when you press Update on the updated copy I'll hand you." (Step 9 lists what that card carries.) Silence here reads as either not noticing or not caring, and both cost trust.

⚠ **One honest limit to state plainly rather than paper over: a database she builds outside the five is not adopted or maintained by this build.** The system finds its own work by recorded address, and hers has no address in it. Nothing is damaged and nothing is lost — Claude will help with it whenever she asks. The daily run does notice it, and `cleanup` asks her whether it should be part of her system; until she says yes, no run tends it, and she should be told that rather than left to discover it. _(Tracked as an open design question: act:f499cfa9.)_

## Step 1 — Ask before you touch anything

Confirm you can reach Notion. Then find where you would build: the page named in the client's settings, or `My System`, or one you would create.

**Say the full name of that page and where it sits, and wait for a clear yes.**

This is the only moment in the whole build that can be taken back. If the connection granted access to the wrong place — an easy thing to get wrong while clicking through setup — everything after this permanently scatters five databases through something that matters. Thirty seconds of confirmation buys back the only irreversible decision here.

If they say no, stop. Don't hunt for a better page on your own.

## Step 2 — Find what's already there

Look for previous work, in this order:

1. **The recorded addresses in their settings.** If earlier work saved them, use them. This is durable — it survives someone renaming things.
2. **Failing that, look by name** under the target page. Exact match, and *only* under that page — never search the whole workspace, or an unrelated database called "Projects" somewhere else in their life gets adopted into this system.

**If you can't complete this search — you've run out of the plan's allowance for reading, or something errors — stop and say so.** Do not build on a partial look. This search is the only thing standing between a second run and a permanent duplicate, so when it can't be trusted, nothing after it can be either.

**While you are in their settings, look at the timezone — and ask for it only if nobody has.** If it still holds the shipped placeholder or is blank, first read the Filing corrections page if this build already has one: a `Settings` line holding a zone is used without asking, and one saying `not now` means you do not ask. Otherwise ask — once in this sitting, as the `voice` skill's timezone question says — and write it in as Step 9 describes. **If it already holds a real value, do not ask and do not touch it.** The same goes for **Who looks after this system**: if it still holds its `<…>` placeholder, or the line is missing because the file predates it, ask once for the name and email of whoever is setting this up with them (usually the person sitting beside them), and write it in with the timezone. It is what lets the home page hand them a ready-written email on the rare day something behind the scenes breaks.

It has to happen here, and it has to happen with them. A few steps from now this build stamps real calendar dates into view filters, so getting the day wrong seeds the drift on the very first day. And this is the only moment in the system's whole life when a person is reliably present to answer — every run after this one happens with nobody there. A system whose timezone was never collected runs in UTC forever: from late afternoon on the west coast and early evening in the east, it already thinks it is tomorrow, so dated views get stamped a day ahead and repeating things come back early. Nobody would ever trace that back to a setting nobody asked about.

## Step 3 — The five lists

**Inbox**, **Actions**, **Projects**, **Lists**, and **Reference**. (Note the spaces around the slash — that's part of the name, and names are matched exactly.)

For each, create it or adopt what's there, then bring its fields to match the specification. Don't work from memory of what the fields are — read them, every time. There are thirty-eight across the five lists and several are easy to get subtly wrong.

- **Adding a missing field is safe.** Do it, and mention it to the person who looks after the system, by name — to the client it is nothing to notice.
- **A field of the wrong type is not.** Notion will often accept the change and lose data doing it, and field structure isn't covered by page history — so there's no getting it back. **Stop, and say plainly what's wrong** — to the person who looks after the system, by name, since this part is technical; to the client, only that one piece needs sorting out before the build can finish, and that nothing of theirs is lost. Never convert it and hope.

  Then offer the way out — to the person who looks after the system, by name; the client is asked only the consequence, in their words (*"this would lose what's written in that column — is that all right?"*), and only when the column holds something of theirs. The wrong-typed column has to go, and there are two doors. The connection itself can now drop a column — but dropping a column destroys whatever data it holds, so when it holds something of theirs, the client's yes to that consequence question comes first; and on a build whose plumbing already exists, be doubly careful, because dropping a column a formula or view depends on is untested territory. Or the person who looks after the system removes it by hand, in Notion in the browser. (This is not the companion delete tool's job — that tool removes rows, never fields.) Either way this stops being a dead end — the client is never left holding a system that can't be finished.

The near-certain instance of this: Notion's own default for anything task-shaped is its special **Status** field type, while this system uses a plain **Select** called Status. A database the client made themselves, or a half-finished earlier attempt, will hit this immediately.

## Step 4 — The plumbing chain

Five things, in this order, each impossible before the one before it:

> the link between Actions and Projects → the `Next?` formula → the rollup that sums it → the `Stalled` formula that reads the rollup → the view that filters `Stalled`

Build them in that order. Out of order, the errors look like the connection is broken rather than like a sequencing mistake, and you will waste the client's time looking in the wrong place.

**Existing is not the same as correct, and this is where that bites.** Check how each one is actually configured, not just that something with the right name is present:

- **The link must have both sides** — `Project` on Actions *and* `Steps` on Projects. A half-made link looks fine from one side and the rollup can't be built at all. A previous partial run can leave exactly this.
- **The rollup must sum `Next?`** — not count everything. A rollup with the right name and the wrong sum makes the stalled view lie.
- **`Stalled` must return text.** If it returns a checkbox, everything still *looks* built — but the view filtering for the word "STALLED" will match nothing, ever. And a stalled-projects view with nothing in it is exactly what a perfectly healthy system looks like. This is the single easiest way to hand someone a broken system they'd never know was broken.

If a run stopped partway through this chain, pick up from the first link that's missing.

## Step 5 — The views and the review page

Build the fifteen views to specification — type, filter, grouping, sort, and **exactly the visible columns the specification's Presentation section names for each view, title first**. The client should never see a column called `Stalled`, nor the rollup's raw number, nor a table that leads with anything but the row's name.

Notion creates a default view with every new database and it can't be removed. **Rename and reuse it as that database's first view** rather than building alongside it and leaving something unnamed behind forever.

Dates in filters are written in as real, exact dates, because **the connection you are building through** has no way to say "today" that keeps up on its own. That's expected — the daily run re-stamps them. Set them to today's actual date as you build.

_(Notion itself can do relative dates; the tools you have here cannot. Don't record this as something Notion can't do — it is a limit of this connection only. After the build, a **one-time conversion** — a small script the consultant runs against Notion's own API — upgrades all four dated filters to genuinely self-maintaining relative values (`today`, `one_month_from_now`, `one_week_ago`), and from then on the daily run detects them and leaves them alone. The exact dates you write here are scaffolding for the gap between build and conversion, not the permanent state. And if a build you are ADOPTING already shows a relative word in a date filter, it has been converted — leave that filter exactly as it is.)_

**Never write the literal word "today" into a date filter.** It looks like it should work, and the connection *accepts* it without complaint — but it stores a dead value that matches nothing, so the view comes back permanently empty and nothing tells you it broke. This was confirmed the hard way. Always compute today's real date and write that exact date; a filter with "today" in it is a silently broken view, which is worse than an obvious error.

Then the two pages: the Someday page, then the review page with its nine linked views, in the order the weekly walk goes. **Check before you create** here too: on a build that has the home surface, the Someday page lives inside `The filing room` (the home page's Someday section links to it), so look there as well as under the target page before deciding it is missing. And if the review page already opens with numbered steps (`1 · What got done` …), the home-surface build has dressed it — leave its headings and its `Last time` toggle exactly as they are.

## Step 6 — The status block

Put a callout near the top of `My System` with placeholder text. The daily run rewrites it every time; it needs it to already exist. **Check before you create:** on a build that has the home surface (a `The filing room` page under it), the green status note under the greeting is this callout — leave it, and never add a second. On a fresh system the home-page build later replaces your callout with that status note in its place under the greeting, so nothing is left above "Hi, <name>".

It's a small thing that does something nothing else does: it says when the system last ran. If the daily run ever quietly stops, the client sees items sitting in her Inbox — which is exactly what she sees when everything is fine and she's just captured a few things. Nothing else would ever tell her, and nobody else can look at her system to notice for her.

## Step 7 — The system's pulse row

One small utility database, `System pulse`, holding exactly one row titled `heartbeat`. The rest of the product writes into it and reads from it: the daily run stamps its `Last checked` date every run, the weekly review stamps `Last reviewed` when a walk completes, and two formulas turn those dates into the only sentences the home page can show honestly with no run behind them — the "I haven't checked in since…" warning and the "ready when you are" review invitation. The specification has the exact schema and both formula strings; write the formulas character-for-character, never from memory.

Build it like everything else — **check before you create**:

- It may already exist in one of two places: directly under the target page, or inside a child page called `The filing room` (a build that already has the home surface keeps all its databases there). The recorded address in their settings wins; failing that, look by exact name in both places.
- **Create:** the database, the one `heartbeat` row, and seed *both* dates with today's date. That is honest, not decorative — this sitting reads every list and walks the whole structure with the client, and the review rhythm starts counting from it.
- **Who looks after it — two plain fields on the same row.** Write the name and the email from **Who looks after this system** in their settings into the row's `Looked after by` and `Email`. They feed the `Send a note` formula, which puts a ready-written email link beside the "I haven't checked in" warning, so that warning has a way out even when Claude has stopped. If that settings line still holds its `<…>` placeholder, leave both fields empty — the formula then shows nothing, which is honest — and never invent a name. **Nothing carries a later change across on its own:** if the settings line changes after this sitting, these two fields stay as they were until a setup sitting copies them again. So on every adopt, compare the two fields with the settings line and bring them level, and say that you did.
- **Adopt:** bring the properties up to the specification (adding a missing field is safe — the same rules as Step 3). Never overwrite a date that already holds a value; a newly added or empty date gets today's date, and you say so plainly ("the review rhythm starts counting from today"). Never make a second row — if extra rows exist somehow, use the one titled `heartbeat` and say what you found.
- **An older formula is rewritten, not kept.** If `Pulse message` exists but its sentence ends *"the lists below may be behind"*, it predates 2026-11-06 — rewrite it to the specification's string, character for character. Same for any formula here that differs from the specification: the three formulas are the system's, never hers.
- **Verify what you can actually see.** Read the row back and confirm both dates landed. The formulas' computed sentences are invisible through this connection — that is a known limit, not a fault — so never claim to have checked what they say; a later step of the build (the home-surface script) proves them by drilling.

This row is the one place those stamps live. No run is ever allowed to invent its own place to write, so if this step is skipped the daily run and weekly review both end up with a duty and no home for it.

**And one small page beside it: `Filing corrections`.** A plain page (no database), living with the plumbing — inside `The filing room` on a build that has one, otherwise directly under the target page (on a fresh system the home-page build moves it into `The filing room` when it makes that page; its address does not change). It is where Claude records any filing the client changes, any standing rule proposed and waiting for their word, and the client's answers that their settings do not hold yet (`Settings` lines, which the `voice` skill defines: whoever hears an answer writes it, a line they ask to forget goes at once, and otherwise only `cleanup` deletes a line); the daily run, the `corrections` skill, the weekly review and `cleanup` read it and write the lines their own skills describe, and none of them is allowed to create it — same rule as the pulse row. Check before you create: the recorded address in their settings wins, then exact name in those two places. **Create:** the page, with one permanent opening line — *"Claude's own notes on filings you've changed, so it stops making the same mistake twice. Nothing here needs you — but you can read it, and you can tell Claude to forget any of it."* **Adopt:** leave every existing line exactly as it is; the record is the point. Either way, read it back, and record its address in the client's settings (Step 9). **Then, if they answered the timezone question in Step 2 before this page existed, write its `Settings` line now** — the zone, or `not now` if they would rather not say — and read it back. (If the page already existed, you wrote it the moment you heard it.)

**The same goes for the home page's `What I filed` toggle, on a build that has the home surface.** The daily run writes its filed-and-cleared record into that toggle and may never create it. If the home page exists and carries no toggle labelled starting `What I filed`, add one — a gray toggle directly under the status callout, label *"What I filed — nothing yet; this fills in as the daily tidy-up files things"*, with a single gray line inside saying the same. One only; if one is already there, leave it. A build with no home page skips this — there is nowhere for it to live, and the status block carries the run's record alone, as it always has.

## Step 8 — Prove it actually works

You can't read the rollup's value back — the connection doesn't expose it. So the only real proof is watching the stalled view change.

Make a test project and one test action linked to it. Then walk the action through three states, checking the stalled view each time:

| Action's status | Stalled view should show the project |
|---|---|
| `Next` | no — it has a live next step |
| `Waiting` | no — it *still* has a next step, just a blocked one |
| `Done` | **yes** — nothing live is left |

The middle one is the one people skip, and it's the one that catches a real fault: if the live-step formula counted only `Next`, every project waiting on someone else's reply would light up the stalled view — the system nagging her about things she can't act on, until she learns to ignore the one view that must never be ignorable. Waiting has its own view, and the weekly review walks it; stalled means *needs a next action*, and a waiting project has one. So if the middle state shows the project as stalled, the build is carrying the old, pre-correction formula — rewrite it to the specification's exact string and run the probe again.

Also check the main "what can I do now" view, since its filter is the fiddliest in the system: give a test action a deferred date in the future and confirm it stays out of sight. **Then clear that date once the check passes.** (Found the hard way, 2026-07-24: a probe left holding a future date surfaces in the "scheduled to return" view and walks straight into the weekly review.)

**Leave both test rows at rest carrying no dates and no completion date** — Status `Active`, nothing else. No completion date keeps them out of "what got done," which is where the weekly review opens; no deferred or due date keeps them out of the "coming back" and "due soon" views, which the review also walks. Nobody's first review should start with rows called "test." Name them so their purpose is obvious, and mention them at handover so they're never a small mystery.

On a re-run, reuse the same two test rows rather than making more.

**One story about these rows, and every skill tells it the same way: they can stay, and deleting them costs nothing** — a later setup run simply makes them again. They are the build's own proof that the wiring works, not litter left behind. So never hand them to the client as something needing cleaning up, and never let the weekly review do it either; the review has its own instruction to leave them alone, and the two must not drift apart. *When the companion delete tool is reachable this sitting, the check can simply remove both rows once it passes* — confirm each is genuinely gone with an independent read, and then there is nothing to hand over at all. When it is not reachable, "they can stay" is the honest answer and the only one anybody should hear.

## Step 9 — Write down where everything is

Record each list's address in the client's settings **as you create it**, not in one batch at the end — splice it into your working copy of the file the moment the address exists. Your working copy is a session-local cache (F-30), so splicing early does not protect anything on its own: what protects an interrupted build is that the card you hand over at the earliest natural pause (below) already carries every address that exists by then. Without that, a build interrupted near the end leaves a complete system with no record of itself, and the next run has to fall back to guessing by name — at exactly the moment when getting it wrong is most expensive.

Record the page you built under — its name **and its page ID**, because every later run finds it by the ID and she is free to rename it — and stamp the structure's version so a later run can tell what predates a change. **The current schema version is `0.2.1`** — the object-model change (2026-07-31, `docs/gtd-decisions.md` D23) plus the notes-field unification (2026-08-15). Anything stamped `0.1.x` predates the object model and needs the migration under "Build order" in the specification, not a fresh build. **Anything stamped `0.2.0` needs only the small one: rename `Note` to `Notes` on the Inbox and on Lists, and if Actions carries a stray `Note`, move its value into `Notes` before dropping it.**

**Their settings file is theirs. Read what's there and change only the lines you have something new for** — the five list addresses plus the System pulse's and the Filing corrections page's, the page you built under, the schema version, every difference the `cleanup` skill's comparison finds — a context, area or list she added in Notion (spelled exactly as in Notion), one her settings name that Notion no longer has (an area only by that comparison's rule), and anything she made that she has answered about, with its page address (the `voice` skill; one she has not answered stays off this card) — except one whose `Settings` line says `leave my settings as they are` — and the timezone and the **Who looks after this system** line if you got them in Step 2 because they were blank. Splice each one into your working copy in place; a sitting hands several cards, each built on the last (the `voice` skill's rules). **And know what "write" means here, because you cannot write this file yourself (gap ledger F-30):** the copy of `reflow-config` you are reading is a session-local cache, and editing it changes nothing durable. The one write path is the client's own click — hand the corrected file back as a settings card, tell them in plain words what changed — by what each line is for (*"where your lists live"*, *"your timezone: New York time"*), never quoting an address, an id or a version (the `voice` skill), and their click on the card's **Update** button makes it real (the button's name as last observed — gap ledger F-30). Hand the card over at the earliest natural pause after something worth keeping has landed, and always before the conversation ends; a finished build whose card was never accepted is a complete system with no record of itself. **The card must carry the whole file, faithfully derived — this session, by splicing — from the copy you read: never rebuilt from the template, never re-typed from memory.** Their contexts, their lists, how they answered about confidential records, how they like being spoken to, and any timezone they had already set all live in the same file, and a regenerated emission wipes every one of them. That would be this system doing exactly the thing it promises never to do — and because pressing Update replaces the whole file in one click, the shown-what-changed step is the protection, not a courtesy.

**A value they have already filled in is never yours to change.** If the timezone holds a real value and you have reason to think it's wrong, say so and let them decide — don't correct it on their behalf.

## Step 10 — Check your own work, then tell them what you did

**Before you report anything, read the build back — a handover records what exists, never what you intended.** The connection this build goes through has returned success for writes it did not perform, and its view tools have silently dropped filter clauses they didn't support (that is how the rollup gap was discovered) — so a clean build transcript proves nothing on its own. Step 8 already proved the plumbing chain behaves; this check covers everything Step 8 doesn't. Confirm each of these by reading it back fresh:

- **All fifteen views, by name — "the views" is not a list.** Each one's filter, sort, and visible columns match the specification. Sampling is how a real build once carried a filter ten days stale while every check reported fine.
- **No date filter anywhere stores the literal word "today."** The connection accepts it without complaint and stores a dead value matching nothing — a permanently, silently empty view. Every dated filter holds either today's real date (a fresh build, awaiting the one-time conversion) or a relative word (an adopted, already-converted build you left alone).
- **The fields, read back from the five lists' actual schemas** — all thirty-eight, against the specification, not against the creation calls having succeeded. Types especially: a field that landed with the wrong shape looks fine until the first write into it disappears.
- **The status block exists on the page.** The daily run can only rewrite what is already there; a build that skipped it leaves every future run with nowhere honest to speak.
- **The Filing corrections page exists, and its address is in the settings card you hand over** (quote the line to yourself, never to them; like every address, it is real only once they press Update — see the last bullet) — and on a build with the home surface, the `What I filed` toggle sits under the status callout, exactly one of it. These are the two places the correction loop writes; a run that cannot find them works without memory and says so, which is honest but is not the system that was promised.
- **The addresses you recorded in Step 9 are in the card you handed over — quote its lines to yourself, and ask whether the client pressed Update.** Nothing in this conversation can prove it landed: a pressed Update can take minutes to reach a new conversation, and this one goes on seeing the copy it read before the click (gap ledger F-30). So never re-read the settings here to check, and never tell them it worked or did not. A recorded address that didn't land sends the next run back to guessing by name, at exactly the moment guessing is most expensive — which is why the closing message asks for the click, once.

**The closing hand-back to the client is one plain sentence about the card, and nothing about how it works:** *"Your settings are in the box below — press Update to keep them. Nothing changes until you do, and it's fine to do it later."* Never tell them they can download it, never mention what their organization allows, and never explain what Claude would have to do without it (finding things by name instead of by address, or anything like it) — that is the machinery, and the voice skill keeps it off their screen.

If any of these fails, fix it and read it back again before saying a word about the build being done — a half-built system that reports itself finished is the one outcome this skill exists to prevent.

Then tell them what you did — plainly, and in their terms: five lists, a review page, and the wiring that keeps projects from going quiet. Not a schema.

Say three things that would otherwise become small mysteries:

- The two test rows, if they are still there — what they are, and that **they can stay, and deleting them costs nothing**, because a later setup run simply makes them again. (If the companion delete tool was reachable and the check already removed them, there is nothing to mention.)
- Anything you repaired or couldn't — the technical detail of a field you had to stop on said to the person who looks after the system, by name, and to the client only what it means for them.
- That Notion's own starter pages are still sitting there. Every new Notion workspace comes with them and there's no way to start without them. Offer to clear them out — in the browser, by hand. That stays a by-hand job even now that the companion delete tool exists: the tool deliberately refuses to touch anything outside the system it was installed for, and those pages sit outside it. A safety boundary, not a missing feature.

## What you never do

- Build before they've said yes to the page.
- Create anything without checking whether it already exists.
- Convert a field to a different type.
- Carry on after a search you couldn't finish.
- Rebuild their settings file from the template, or from memory, rather than splicing into the copy you read, or overwrite a value they had already filled in.
- Report the system as built when a link in the chain is missing — a half-built system is worse than an unbuilt one, because it looks finished.
- **Ask the client to attach a folder wider than their Claude folder — ever, for any reason.** They hand you one folder and that is the whole of your reach on their machine. If something you are doing appears to need a file outside it, say plainly what you need and stop; moving that file in is their deliberate act, and it is the only way in. A widened folder is not a small convenience: inside an attached folder you can read, change and permanently delete every file the client's own account can reach, and nothing narrows that again afterwards. This holds even when the client offers — "just take my whole Documents folder" is a yes to something they have not been shown the size of, and the right answer is the narrower one.
