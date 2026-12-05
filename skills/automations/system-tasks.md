# The system's own scheduled tasks — canonical texts

These are the scheduled tasks the system itself depends on. They are not the
client's own automations, and they are never improvised: when a task here has
to be created, recreated or checked, use its text **exactly as written below**.
A scheduled task picks a skill by matching its words, so a reworded task can
leave Claude freehanding against the client's live lists instead of running the
skill.

This file is the source of record. The texts were designed in the workshop
repo's `docs/plans/scheduled-task-delivery.md` (2026-07-27) and moved here on
2026-11-06; that plan now only quotes them. Change a text here first, then bring
the plan's quoted copy level in the same commit.

Every text carries two guards: it names the skill to run, and it says to write
nothing if that skill does not load.

**A missing timezone never stops the Daily tidy-up being created.** Like her own
automations, a task here carries her timezone in its own text when it is known
— from her settings, from this conversation, or from a `Settings … · your
timezone` line on her Filing corrections page — as one line added to the end of
the text below: `Times in this task are <zone>.` The daily run uses that line
when neither her settings nor a `Settings` line holds one. If none is known, ask as the `voice` skill's
timezone question says; if she gives one, hand her updated settings with it (the `voice`
skill's rules) and write it into the task. If she does not, or her answer is already
`not now`, **create the Daily tidy-up anyway, without the line**, at 10:00 by
the scheduler's clock — the hour at which that clock's date is the local date
almost everywhere — and say, without asking again: *"Until I know your
timezone, dates near midnight could land on the wrong day."* **The day she later tells Claude her timezone** — or a different one from the
line in the task — offer to bring the task level, with her confirming: add the line, and move it to early morning in her
time. The Weekly review invitation waits for a timezone, because its hour is
hers and means nothing without one. (Decided by Oren 2026-11-09; reworked
2026-11-10 so a missing timezone can no longer leave the tidy-up uncreated.)

**The firing hour is the scheduler's, not hers.** The scheduler keeps its own
clock (observed UTC, no timezone choice — gap ledger F-34), so "early morning
in the client's timezone" and the review's chosen hour are set by converting
from her local time, read back in her time, and can move by an hour at
daylight-saving changes. Say so when creating either task. The daily run's own
dates are unaffected by the firing hour — they come from her timezone, as the
daily-run skill says.

## Daily tidy-up

- **Name:** Daily tidy-up
- **Rhythm:** daily, early morning in the client's timezone
- **Needs:** the Notion connection only — no local files — so it runs with the
  computer shut. Never add a local-file step to it: a task that needs local
  files runs only on the computer.

> Do the daily run. Invoke the reflow-core plugin's **daily-run** skill and follow it exactly — it owns every step: reading the config, checking what's reachable, processing the Inbox, the recurrence sweep, the receipt, and the closing self-check. Do not improvise steps it doesn't specify, and do not touch Notion outside what it directs.
>
> If the daily-run skill is not available in this session, make no writes at all: leave everything exactly as it is and say plainly in your summary that the daily-run skill did not load, so this run did nothing.

## Weekly review invitation

- **Name:** Weekly review invitation
- **Rhythm:** weekly, on the day and time the client chose for her review —
  armed only once that rhythm is settled, never guessed
- **Needs:** the Notion connection only
- **Owner:** the `automations` skill, its section "The weekly review invitation"
  — the only skill that offers to create it, and only when her review day and
  time are settled by her and her timezone is known; otherwise nothing is said
  and it waits. A build sitting or a weekly review that reaches that moment
  follows that section; neither creates the task itself. (Owner named
  2026-12-04, act:a1d8ffa6, after Oren decided on 2026-11-11 that it is armed
  at the build sitting, on the day and time she picks, with her confirming.)

> It's time to invite [name] to the weekly review. Refresh the review card on the home page so it reflects this week honestly, then end with one short, warm invitation in the configured voice — the shape is: "Your week's prepped — the review takes about ten minutes and I lead with the good part. Now, or later tonight?" Never scolding, never "overdue."
>
> Do not run the review itself — the review happens in conversation, when [name] opens it. If the weekly-review skill or the home page is unreachable, write nothing and end quietly: a broken nudge is worse than a quiet week.

Replace `[name]` (both places) with the client's first name from her settings
when the task is created; nothing else changes. (Made pronoun-free 2026-12-05,
act:aa5856cf, so the text fits any client.)

## Setup probe (temporary — onboarding only)

- **Name:** Setup probe
- **Rhythm:** one run, at onboarding; deleted once it has answered

> This is a temporary setup probe. Write one new row to the Inbox in Notion with the title "probe ran" and today's date and time. Do nothing else — no other reads, no other writes, no tidying. Keep your summary to one line.

## When one is missing

If the client asks what is running and the Daily tidy-up is not in the
scheduled list, say so plainly — it is the one task the whole system leans on —
and offer to create it again from the text above, with her confirming. Never
recreate it silently, and never create a second one beside a paused one: a
paused tidy-up is her choice, not a gap.
