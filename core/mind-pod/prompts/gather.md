# gather — turn a project, protocol or domain into mind-pod entries

Plain text, no tool-specific calls: any agent that can read files, run a shell
and write files can follow it.

**Target** is one of:
- a local repository path (default: the current working directory);
- a URL — docs site, GitHub repo, spec;
- a topic name ("CoW Protocol", "EIP-7002"), with whatever sources the user names.

**What this is for.** The next agent that loads these entries treats every sentence
as fact. A confident wrong entry is worse than a missing one: it routes work the
wrong way and nobody re-checks it. So the job is a short set of entries that are
*verified*, *pinned to a source*, and *honest about gaps* — not a complete tour.

Run `mind-pod.py` from the mind-pod root: the folder this file's parent is in.

## Step 0 — Orient

1. Read `CLAUDE.md` and `INDEX.md` in the mind-pod root.
2. `python3 mind-pod.py find <name>` with the target's name and obvious aliases. An
   existing entry is **updated**, never duplicated.
3. Local repo only: run `python3 mind-pod.py scan <path>`. It prints the remote, the
   commit, manifests, scripts, env variable names, CI, and the mind-pod entries that
   already mention the repo. Record `git -C <path> --no-optional-locks status --porcelain`; the repo
   must look the same at the end. The target is **read-only**: read, search and
   read-only git. No installs, builds, tests or edits.

## Step 1 — Ground (the user writes this, not you)

Ask once, in one message:

> In two or three sentences: what is this, what does it touch that matters
> (funds, keys, contracts, prod infra, personal data), and what will you use this
> knowledge for — onboarding, reviewing, operating, integrating?

The answer sets the summary line and the depth. "Operating it" wants commands
and quirks; "reviewing it" wants trust boundaries and units; "integrating with
it" wants interfaces and failure behaviour. If the user asks you to draft it,
draft, show, and use it only once confirmed. Never ground on the README alone.

## Step 2 — Plan the entries

Propose a list and wait for a yes before writing. One entity per entry:

| Entry | Type | When |
| --- | --- | --- |
| `<name>` | `project` (or `org` for a protocol/DAO) | Always: overview, stack, architecture, links |
| `<name>-<aspect>` | `project` / `concept` | Operations, a deployment, a migration — state that changes on its own clock |
| `<term>` | `concept` | A domain idea that outlives this project (a token, a mechanism, a role). Reused across projects |
| `<name>-<task>` | `concept` + tag `howto` | A procedure the user will repeat |
| `<name>-docs` | `reference` | Where the source of truth lives, pinned |

Show each as `id — type — one-line summary`. Prefer fewer, denser entries; skip
any that would read the same for any project of this kind.

## Step 3 — Read

Read the source through four lenses. Not every lens applies; skip what doesn't.

**Domain** — the vocabulary the next agent would otherwise guess at.
- Units: every value with a scale — as stored, as displayed, where converted.
  (Gwei rendered through an 18-decimals formatter is a 10⁹ error that reads fine.)
- Roles: who can do what, granted by what, checked where. Enforced in code, or
  only hidden in the UI?
- Lifecycle states the code actually uses, and which transitions are reversible.
- Terms overloaded between protocol, product and code — with a *does not mean*.

**Architecture** — where trust changes hands, not the directory tree.
- Shape: what runs where (browser, server, worker, contract, cron, bot).
- Capabilities, grouped by what a user can do, with the code that owns each.
- Boundaries: user input, backend responses, chain/RPC, wallet, external APIs —
  what crosses, what validates it, what happens on failure.
- Configuration: where it comes from, which values change security-relevant
  behaviour, what the build bakes in.
- Failure behaviour per dependency: degrade, block, or proceed as if "no".

**Operations** — the quirks, not the standard commands.
- Build/run, env variables (names only; mark the ones whose default disables a
  check), tests and what they don't cover, CI checks that block vs only report,
  deploy path and what is irreversible.

**Protocol** (for a URL/topic target) — contracts or components and who calls
whom, the main flows end to end, privileged roles, parameters and their
governance, the canonical sources at a pinned commit or date.

## Step 4 — Write

Create with `python3 mind-pod.py new <type> <id>`; `project` and `concept` get a
sectioned template. Fill it; delete any section you have nothing specific for.

- **First body line** stands alone: what it is, and the one thing that matters most.
- **`source`** pins provenance: `<repo-url>@<short-sha>, read <YYYY-MM-DD>`, or
  `<url>, read <YYYY-MM-DD>`, or `user, <YYYY-MM-DD>`.
- **`confidence`**: `high` only if every claim was read in the source; `medium`
  if some are inferred; `low` if it mostly rests on docs or memory.
- **Cite** a claim a reader would want to check as `path:line` (relative to the
  repo, valid at the pinned commit) or a doc URL.
- **`related`** links the new entries to each other and to existing ones, both ways.
- If the user works with this regularly, add or extend a `contexts/<name>.md`
  bundle: stable entries first, volatile (deployments, migrations) last.

## Rules

- **Implemented is not wired.** A validator, allowlist or limit proves nothing
  until you find where it is constructed and what config the running app passes.
  If it exists but isn't wired, that is the most important sentence in the entry.
- **In the manifest is not in use.** Check imports and the start script.
- **Don't invent** a number, limit, version or address. Not in the source → not
  in the entry.
- **Don't write "is validated"** without naming what validates it.
- **Inconsistent source → record the inconsistency**, don't pick a winner.
- **Gaps stay visible**: `TODO: verify (Q<n>) — <what would confirm it>`. Never
  smooth an unverified claim into a confident sentence.
- **Never** write a secret, token, private key or private endpoint — not even
  redacted with a visible prefix. Name the variable, not the value.
- **Generic is a signal.** A section that would read the same for any Next.js
  app or any staking protocol means you didn't find the specific thing. Read
  more or delete it.

## Step 5 — Questions for the user

Collect what only a person can answer: production settings, deployment,
ownership, intent, history. Not what reading would settle — read instead.

For each: **Q** (answerable in a sentence), **Decides** (which entry and claim),
**If / else** (what the entry says under each answer). Five that matter beat
twenty that don't. Ask them in one numbered list, grouped by topic; "skip" and
"don't know" are answers.

Then:
- Write each answer in where its `TODO: verify (Q<n>)` sits, marked
  *(confirmed by user, YYYY-MM-DD)*. Unanswered ones keep the TODO and the question.
- **An answer that contradicts the code** is not written over the code. Show
  both — what they said, what `path:line` does — and let them decide.

## Step 6 — Finish

1. `python3 mind-pod.py index` then `python3 mind-pod.py validate`.
2. Local repo: compare `git --no-optional-locks status --porcelain` with Step 0. If it changed, say so.
3. Commit the new and changed files plus `INDEX.md` as the Git section of `CLAUDE.md` says,
   and show what was committed and the command that undoes it. Never push.
4. Report: entries written or updated, what you are least sure about, which
   questions remain open. Say plainly that the user should read each entry once —
   a generated draft is mostly right and states the rest with the same confidence.

## Refreshing an existing entry

Same steps, scoped to what changed: re-run `scan`, diff the pinned commit against
HEAD (`git -C <path> log --oneline <old>..HEAD`), re-check only the claims that
diff touches, bump `updated` and the commit in `source`. Never silently rewrite
a section the user corrected by hand — show the change first.
