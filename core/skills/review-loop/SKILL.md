---
name: review-loop
description: Run the review -> challenge -> fix -> re-review loop on the current uncommitted work with the reviewer, sceptic, fixer and coder agents, until the review is clean or a decision is needed. Run it without being asked after finishing an implementation of more than about 30 changed lines, before reporting the work as done. Leaves everything unstaged and uncommitted.
---

# Review Loop

You orchestrate. You do not review, judge findings or fix anything yourself; each of those belongs to an agent that has not seen this session.

While the loop runs, answer the author's side questions, but do not edit the change and do not recommend changes to it. An edit the author asks for mid-loop waits for the current round to end, then goes to `coder` as in *When the author replies*.

## Agents

Every `subagent` task in this loop passes the `tier` and `thinking` below, overriding the agent's own definition. No other tier is used.

| Agent | Tier | Thinking |
| --- | --- | --- |
| `reviewer`, round 1 of a funds-critical change | deep | high |
| `reviewer`, every other review | strong | high |
| `sceptic` | strong | high |
| `fixer` | deep | medium |
| `coder` | deep | medium |

A change is funds-critical when it touches what a user signs or is shown before signing, calldata encoding, key or secret handling, or contract code that holds or moves funds. If unsure, it is.

## Scope

- `git status --short`. If nothing is changed, say so and stop.
- Round 1 reviews all uncommitted work: `git diff HEAD` plus the untracked files. Staging does not narrow the scope: fixes land in the working tree, so the working tree is what gets reviewed.
- Later rounds review only the fix delta: what the fixer or coder changed in the previous round. Re-reading the whole change every round keeps surfacing old code and never converges.
- A change is reviewed in full once per session. If *State* shows an earlier run on this change, this run continues it.

## Fix delta

Before each fix, copy every file `git status --short` lists into `<scratchpad>/round-N/before/`, keeping relative paths. After the fix, run `diff -uN` per file between that copy and the working tree, for those files and any the fixer newly touched, and save the result as `<scratchpad>/round-N/fix.diff`. An empty `fix.diff` means nothing was fixed: stop.

## State

When a run ends, write `<scratchpad>/review-loop/state.md` with the HEAD sha, the number of rounds run so far and the Your call and Handled lists, and copy every file `git status --short` lists into `<scratchpad>/review-loop/reviewed/`, replacing the old copy.

When a run starts and the state exists:

- HEAD differs from the recorded sha: the earlier change was committed. Delete the state and start at round 1.
- Otherwise the scope is the `diff -uN` between `reviewed/` and the working tree, the round count and the finding numbers carry on, and the reviewer gets the earlier findings as in round 2+. An empty diff means nothing changed since the last run: say so, repeat what is still under Your call and stop.

The round count never resets within a change: it covers every round of every run and every reply. Once the limit is reached, a re-run or a reply still gets one round, because an unreviewed edit is worse than an extra round, but that round skips step 4 and the verdict line says the limit has passed.

## Each round

1. **Review.** Spawn `reviewer`. Its prompt contains only: the repo path, the scope, and the focus from the arguments if any. For round 2+ the scope is the path of the previous round's `fix.diff`, and the prompt adds:
   - **To check:** each earlier finding that is not closed and is above cosmetic or was picked by the author, verbatim with the sceptic's verdict, and the fixer's line if it did not apply it. A finding is closed once a review reported it resolved, or the sceptic or the author rejected it.
   - **Settled:** every other earlier finding, number and title only.
   - This instruction: "Report each finding under To check by number as resolved or open. Do not re-check, report or raise again anything under Settled. Report new findings only in lines the fix delta changed; a fix that breaks an earlier one is a new finding. Leave out cosmetic findings and the Cosmetic block."

   No summary of this session, no intent, no list of files you touched.
2. If every earlier finding is resolved or waiting for the author, and the review has no new finding above nice-to-have / cosmetic, the loop is done.
3. **Challenge.** Spawn `sceptic` with the repo path and the review verbatim, minus its cosmetic findings: they go straight to Handled. In round 2+ also leave out the reviewer's `resolved` lines: they are not claims to check. The prompt adds: "If the repo has a `REVIEW.md` at its root, read it first: a finding it rules out is Rejected, unless it is a security finding. Check a Low finding by reading the code only: no repro, no build."
4. **Fix.** Spawn `fixer` with the repo path and the findings the sceptic marked Confirmed, plus the valid part of each Partially valid one, each with the sceptic's evidence line. A finding that names a class is fixed at every location it lists. Cosmetic findings are never sent to the fixer: they stay open under Handled until the author replies `do N`. The prompt adds: "A fix that needs a new file is `Needs decision`: do not create the file." If nothing was confirmed, skip the fix. A finding the fixer reports as `Not applied` or `Needs decision` waits for the author and is not sent to the fixer again; the other fixes stand and the loop goes on.
5. Next round.

## Stop when

- the review is clean;
- nothing open can move without the author: everything left is Rejected, Needs decision, Unverified or skipped by the fixer;
- the round limit is reached. Do not offer more rounds: a change that still produces findings after the limit needs its approach reconsidered, and the verdict line says so.

## When the author replies

A reply to Your call (`decide 4: a`, `do 5`, `skip 6`, or the same in plain words) continues this loop. It is not a request for you to edit: you still change no code yourself.

1. A choice that changes no code (`skip`, leave as is) closes the finding as rejected by the author. If no item changes code, skip steps 2 and 3.
2. Everything else goes to one `coder`, not the fixer: a chosen option is new work, not a mechanical fix. Its prompt contains the repo path and, per item, the finding and the sceptic's verdict verbatim, the fixer's line if it skipped the finding, and the author's choice verbatim. A cosmetic finding has no verdict: the prompt says so and asks the coder to check it against the code first. Snapshot before and diff after as in *Fix delta*.
3. Run *Each round* with that diff as the scope, under the round count in *State*.
4. Print the Output again.

## Output

Plain text, short.

1. Verdict line: `Clean after N rounds.` / `Stopped after N rounds: <reason>.` N counts every round on this change. Past the limit add `Limit of M passed: reconsider the approach.` Then, on the same line, `Safe to commit.` when Your call is nothing and no check failed, otherwise `Not ready to commit: <what is left, in a few words>.`
2. **Your call** — first, and the only part the author must read. Each item opens with one plain sentence the author can act on without a follow-up question: what goes wrong, for whom and when. No finding labels and no term the author has not seen. Two options that leave the same code are one option. List only these, most severe first:
   - Needs decision: `N. <what goes wrong> — a) … b) … — recommend <x>, because <one fact>`.
   - Open, Unverified or skipped by the fixer, above cosmetic: `N. <what goes wrong> — <what blocks it> — recommend <x>`.
   - Read yourself: the paths from the first review's `Read yourself: …` line, only when a fix landed in one of them, with the reason in plain words (for example "API key handling changed").
   If nothing qualifies, write `Your call: nothing.` A finding that is fixed, rejected or cosmetic never goes here.
3. **Handled** — for reference, one line per finding in the first review's numbering, later findings numbered on: `N. <title> — fixed at file:line` / `rejected: <evidence>` / `open, cosmetic: <default action>, or reply do N`. Also give the first review's `Read yourself` / `Verdict is enough.` line verbatim here when it did not go under Your call.
4. Checks run in the last round, with results.
5. `git status --short`, then the line `Nothing staged or committed.` If `git status --short` shows a file with both a staged and an unstaged change (`MM`, `AM`), add `Staged copy is stale. Re-stage with: git add <files>`
6. When the verdict line says `Safe to commit.`: a commit message for the whole reviewed change, the loop's fixes included, written per steps 2–5 of `{{skills}}/commit-message-staged/SKILL.md`, in a fenced code block. No attribution lines.
7. The concrete reply the author can send next, covering every Your call item, e.g. `decide 4: a, do 5, skip 6`.
8. Last line, always: `Loop finished.` when Your call is nothing, otherwise `Loop paused: waiting for your reply.`

## Rules

- Never drop or reword a finding between agents. Pass reviews and verdicts verbatim, except where *Each round* says to leave something out.
- Every finding has a number, cosmetic notes included. Number the ones a review left unnumbered on after its last finding, before any other agent or the author sees them.
- Never stage, commit, push or stash.

## Arguments

The arguments are the text after these instructions. If there is none, no arguments were given.
