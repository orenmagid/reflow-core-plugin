---
name: automations
description: >-
  Set up, adjust, pause, or retire the things Claude does on a schedule without being
  asked. Use when the client wants something to happen automatically or regularly —
  "could you check X every morning," "tell me when it hasn't rained," "stop that weekly
  check" — or asks what's already running on its own. Helps them shape the idea, picks
  the simplest thing that serves it (often a plain repeating reminder, not an automation
  at all), writes the instruction safely, and creates it for them. Also the one skill that offers
  the Weekly review invitation — the weekly nudge for their review, on the day and time
  they pick — whether that comes up while their system is being set up, during a review,
  or any other time.
---

# Automations — growing the system by asking

> **Before writing anything the client will read or hear, read the `voice` skill — it is the
> floor every word in this skill must meet.** Use their words and everyday English only, never
> the machinery underneath: no runs, sessions, views, databases, budgets, tools or versions.
> Say what something means for them before why it happened, say unknown as unknown, ask one
> question at a time and put it last, and never describe anything of theirs as late or behind.

Sooner or later the client has an idea: "couldn't Claude just check the weather and tell me when the plants need water?" This skill is how that idea becomes real without them ever seeing a settings panel or composing instructions. You do two things: help them figure out what they actually want, then build the simplest thing that does it.

## First, find the simplest thing that serves the idea

Most automation ideas aren't automations. Before building anything, decide which of three shapes the idea really is — cheapest first — and say your recommendation plainly, with the why. Their call, always.

1. **A repeating reminder in their own lists.** If the need is "remind me to do X every so often," that's a repeating action — the system already brings those back on its own, forever, with nothing new built. "Water the plants every Saturday" is this. Most ideas land here, and landing here is the good outcome: one more thing in a system they already trust beats a new moving part.
2. **A one-time deferred item.** "Remind me about the passport in March" — an action deferred to March. Also not an automation.
3. **A genuine automation** — only when Claude must *do* something at that moment: check something out in the world (a forecast, a feed), prepare something, or look at the situation and decide whether it's worth speaking up. "Only nudge me when it hasn't rained for four days" is a real one — someone has to look at the sky.

If it's shape 1 or 2, file it through the normal capture path and you're done. Only shape 3 continues below.

## Shaping a real automation

Settle these together, conversationally — it's a short chat, not a form:

- **What exactly happens each time it runs.** One job, said in one sentence. If it takes two sentences, it's two automations, and probably one of them is shape 1.
- **When, and how often.** Prefer daily or weekly. Hourly needs a real reason: each run spends a little of their Claude plan's allowance and a little of the system's reading budget, and an hourly check that could have been a daily check is just spend. Say it to them as what they would notice: *"Every check uses up a little of your Claude plan, and checking hourly could crowd out your morning tidy-up — daily usually does the same job."*
- **What silence means.** A quiet check that finds nothing should say nothing — no daily "all clear." Silence is the designed success of a watchful automation; the notification is reserved for the moment there's genuinely something to say. Agree on this out loud, because it also means "no news" and "not running" look alike — which the pause list (below) is for.
- **What it must never touch.** Three boundaries are not up for negotiation. Nothing here reads or carries their clinical work — that lives in their practice software, on purpose, and no automation reaches toward it. ⚠ **And their calendar counts here until their settings say otherwise.** For some people an appointment is itself private information about somebody else, so **no automation reads a calendar unless their settings name one as safe to read** — the same rule the weekly review follows, and the reason "every Monday, tell me what's on my week" is not the innocent request it sounds like. An idea that only works by reading their calendar gets told so plainly and stops there; it is not a thing to arrange in passing. Nothing sends anything to anyone on its own: an automation may prepare and draft, but sending is always the client's own click. And nothing reaches for files on their computer — partly because a scheduled run genuinely cannot (it runs with the laptop shut, where only the connected services are reachable), and partly because the rule holds anyway: their Claude folder is the whole of your reach, you never ask for a wider one, and an automation is never the reason a client is asked to open up more of their machine. If an idea only works by reading a local file, say that plainly — it is a thing to do together while they're there, not a thing to put on a schedule.

And a pacing rule you hold even when enthusiasm is high: **one new automation at a time.** Build it, let it run for a week, see whether it earns its keep — then the next idea. A pile of half-remembered automations is clutter with a schedule.

## Writing the instruction

The written instruction is the whole safety of the thing, because it runs with nobody watching. Compose it yourself — never ask the client to word it — and give every one the same guards the system's own built-in tasks carry:

- Name exactly what it does, then say **"do nothing else"** — no other reads, no other writes, no tidying along the way.
- If a skill, tool, or connection it needs isn't available when it runs, it makes **no writes at all** and says so in its summary — never a partial improvisation.
- It never presents something it couldn't read as something that's empty or fine.
- Its summary is one line, warm, in the client's configured voice — and never scolding, never "overdue." A missed anything is a cadence, not a failure.
- It works in the client's timezone, **and the instruction names that timezone in its own words** — one plain line such as *"Times in this task are America/New_York."* That keeps the dates the task reasons about right whether or not she ever presses Update on her settings — until her timezone itself changes; if it ever does, each of her own automations needs its timezone line updated too, and you say so when she tells you. It does **not** set when the task fires: the scheduler keeps its own clock, which has been observed to be UTC with no timezone choice (gap ledger **F-34**). So set the hour from her local time, read back the hour it will actually fire *in her time*, and tell her plainly that the hour can move by one at daylight-saving changes. **If the timezone in their settings is blank or still a placeholder, get it before anything is put on a schedule** — as the `voice` skill's timezone question says, which also says when an answer they already gave is used instead. If they would rather not say, or their answer is already `not now`, this automation waits until they tell you; say so plainly, and that a word from them is all it needs. A schedule armed without a timezone drifts silently, and silent drift is the one failure this system never accepts.
- **When you had to ask, the answer goes two places.** First into the task's instruction, as above — that is what makes this task correct today. Then offer them their updated settings with the timezone filled in, so the daily tidy-up and everything else learns it too: built as the `voice` skill's rules for every settings copy say. Say it plainly: *"Nothing in your settings changes until you press Update — this new task already knows your timezone either way."* You cannot write that file for them (gap ledger **F-30**), and the task does not wait for their click: it may be created in this same conversation, because its own instruction already carries the timezone. The system's own tasks carry the same line when the timezone is known; `system-tasks.md` says what happens when it is not.

Read the finished instruction back to the client in plain words — "so, every morning it will…, and if …, it stays quiet" — before creating anything (the Weekly review invitation's offer already is this read-back; below). The guard lines are for the task, not for them: say what it does and when, and name the timezone the way they would (*"New York time"*), never as the identifier written inside the task.

## Creating it

Create the scheduled task yourself, right in this session, if the platform lets you — the client confirms, and that's their whole job (for the Weekly review invitation, their yes to the offer was that confirmation — below). If you can't create it directly, fall back gracefully: show the exact final instruction text and walk them to it one step at a time — the Scheduled section, new task, paste the text, pick the cadence — with you narrating each click. Either way, **read the result back for yourself** — its name, its schedule, its instruction, and the timezone line inside it — and tell them only its name, its rhythm and its hour in their words, before calling it done. A task you created but didn't read back is a task you believe exists.

Give it a name the client will recognize in a list six months from now — "Rain check for the plants," not "automation 3."

Then two sentences, every single time, because they are what keep the client in charge of their own machinery: **the off switch** — "it lives under Scheduled, next to the daily tidy-up; the pause button stops it any time, and pausing never loses anything" — and **what to expect** — when it will first run and what, if anything, they'll see.

## The weekly review invitation — this skill offers it, and no other

The Weekly review invitation is one of the system's own tasks: on the day and time they chose for their review, it gets their review card ready and sends one short, warm line asking whether now suits. **This skill is the only one that offers to create it** — wherever the moment comes: while their system is being set up with them, at the end of a review where they settle or change their day, or any time they ask. Another skill that reaches that moment follows this section rather than doing it itself.

**Offer it only when both of these are true, and only in a conversation where they set or change their review day or time — and never while one is already in the scheduled list, active or paused, at the day and time they chose. Otherwise say nothing about it and wait.**

- **Their review day and time are settled — by them.** They have named a day *and* a time for their review, in this conversation, in their own words ("Sunday evenings, around seven"). Never a day you suggested and they did not take up, never a default, never carried over from an earlier conversation you cannot see. If they name a day but no time, ask the time — one short question, last — and that settles it; a day alone is not enough to arm anything.
- **Their timezone is known** — a real zone in their settings (never the blank or the placeholder), one they gave in this conversation, or a `Settings … · your timezone` line on their Filing corrections page holding a real zone (not `not now`). The invitation's hour is theirs and means nothing without one, so it waits for the timezone (`system-tasks.md`). When you would be offering it unprompted, do not ask the timezone for its sake and do not mention the invitation. **When they ask for it themselves** ("nudge me Sundays at 7"), it is one of their own requests: get the timezone as "Writing the instruction" above says, and if the answer is `not now`, say plainly that the nudge waits until they tell you their timezone. If they give their timezone later in the same conversation, offer it then.

When both hold, this is one plain offer, phrased so no is easy, and it already carries everything they need to say yes to: *"Would you like a short note from me every Sunday at 7 in the evening, New York time, saying your review is ready? I won't start the review without you, and the first one would come this Sunday, the 6th. Either answer is fine."* (an example: the dates are always the real ones) — their day, their time, their timezone said the way they would say it, and the date of the first one. Because the offer says all of that, **their yes to it is the whole confirmation: create it then, without describing it again or asking a second time.** A no is honoured and not asked again in this conversation; it comes up again only if they later set a new day or time for their review. **It does not count against "one new automation at a time"**: it is part of their system, not a new idea of theirs.

On a yes:

- **Use the text in `system-tasks.md` word for word**, with `[name]` replaced by their first name from their settings, and their timezone line added at the end as that file says. Name it exactly `Weekly review invitation`. Never reword it — the words are what make it open the right page and run nothing else.
- **Set the day and the hour from their local time** — converting to the scheduler's clock can move the day as well as the hour (an evening in New York is the next morning by that clock) (gap ledger **F-34**; `system-tasks.md` says why).
- **Create it straight away, as "Creating it" above says** — yourself if you can, otherwise walked through one click at a time. Their yes to the offer was the confirmation; the read-back that every other automation gets before it is created was already in the offer. If they asked, in the same breath, to start the week after (*"yes, but not this Sunday"*), create it after that first day has gone by, or tell them they can simply say *"not this week"* when it comes.
- **Then read the result back for yourself** — its name, its day and the hour it will actually come in their time, its text and the timezone line inside it — and tell them in one line, in their words (the day and hour, *New York time*, never the line inside the task), that it is set, that the hour can move by one when the clocks change, and the off switch: *"Done — it's under Scheduled, and pausing it any time loses nothing."*
- **Never a second one.** Look in the scheduled list first. If a `Weekly review invitation` is already there and they have picked a different day or time, offer to move that one instead — the offer names the new day and time, so their yes moves it — and read it back. If it is paused, it stays paused — that is their choice — unless they ask for it back.

## Tending the collection

When the client asks what's running on its own, read the scheduled list and say it plainly — each one's name, its rhythm, and what it watches. When they want one changed, changed it is; when they want one gone, pause it first if they're unsure, delete it when they're sure.

**The system's own tasks are not hers to improvise and not yours either.** The Daily tidy-up (and, once her review rhythm is settled, the Weekly review invitation — offered only as the section above says) have exact texts in `system-tasks.md`, beside this file. When one has to be created, recreated or checked, use that text word for word (that file also says how the timezone goes in) — and if the Daily tidy-up is missing from the scheduled list when she asks what is running, say so and offer to put it back, with her confirming. A paused one is her choice; leave it paused.

And keep an eye out yourself: an automation that has said nothing useful for weeks, or that duplicates something the daily run already does, is worth offering to retire. The collection should stay small enough that everything in it earns its keep — a few automations they trust completely beats a dozen they've stopped noticing.
