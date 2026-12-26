# mind-pod

A local knowledge base, made to be loaded into any LLM's context.
Plain Markdown + YAML frontmatter in a git repo. No database, no vendor lock-in. `grep`-able. Opens as an Obsidian vault.

## Layout

```
entries/          one file per entity, grouped by type
  people/         humans: colleagues, contacts
  projects/       things being built or run
  orgs/           companies, teams, communities
  concepts/       domain knowledge, definitions, how-things-work
  preferences/    how the owner likes things done (style, tools, workflow)
  facts/          atomic facts that fit nowhere else
  references/     URLs, docs, dashboards, repos
contexts/         named bundles of entry ids to load for a given task
templates/        entry.md skeleton; <type>.md overrides it (project, concept)
prompts/          agent procedures; gather.md turns a repo/protocol/topic into entries
INDEX.md          generated catalog, one line per entry (run `mind-pod.py index`)
CLAUDE.md         operating rules for LLM agents working with this knowledge base
mind-pod.py       CLI: new / find / index / validate / pack / scan / stale
```

## Entry format

Filename == `id` == kebab-case, unique across all of `entries/`.

```yaml
---
id: payments-api            # required, matches filename
type: project               # required: person|project|org|concept|preference|fact|reference
title: Payments API         # required
tags: [billing, backend]    # lowercase kebab-case
related: ["[[jane-doe]]"]   # wikilinks to other entries (Obsidian-native, quotes required)
confidence: high            # high|medium|low
source: "acme/payments-api@1a2b3c4, read 2026-01-15"   # where this came from
status: active              # active|archived
created: 2026-01-15
updated: 2026-01-15
---
One-line summary.           # first body line, shown in INDEX and search

Body...
```

Rules:
- One entity per file. Atomic facts about an entity live in that entity's file.
- First body line is a standalone summary, at most 40 words. Everything else is optional detail.
- Prefer updating an existing entry over creating a near-duplicate.
- `related` is symmetric. Broad entries many others point to are tagged `hub` and need not link back.
- Archive (`status: archived`) rather than delete when a fact stops being true but has history value.
- Pin `source` to something re-checkable: `<owner>/<repo>@<short-sha>, read <date>`, `<url>, read <date>`, `user, <date>`.
- An unverified claim stays visible as `TODO: verify (Q<n>) — <what would confirm it>`, never as a confident sentence.
- Template guidance is wrapped in `{{…}}`; `validate` fails while any is left.

## Contexts (preprompt bundles)

`contexts/<name>.md` lists which entries to load for a task:

```yaml
---
name: billing
description: Day-to-day work on the billing services
entries: [jane-doe, payments-api]
tags: [billing]     # optional: also include every entry with any of these tags
---
Optional preamble text injected before the entries.
```

`python3 mind-pod.py pack billing` prints the bundle ready to paste into a system prompt, with each entry's
confidence, `updated` date and source; an approximate token count goes to stderr.

## CLI

```
python3 mind-pod.py new <type> <id> [--title "..."]   create from template
python3 mind-pod.py find <term> [<term>...]           search id/title/tags/summary/body
python3 mind-pod.py index                             regenerate INDEX.md
python3 mind-pod.py validate                          check frontmatter, ids, related links, summaries, INDEX freshness
python3 mind-pod.py pack <context> | --ids a,b | --tags x,y | --all
python3 mind-pod.py scan <repo-path>                  read-only repo facts: remote, commit, scripts, env names, CI
python3 mind-pod.py stale [<folder>...]               commits on each `source` repo's default branch since its pinned sha
```

`stale` finds top-level clones under the given folders (default `~/Work` and `~/Projects`) by their `origin` remote
and does not fetch: `git fetch` first for fresh numbers.

## Gathering knowledge

`prompts/gather.md` is an agent-agnostic procedure for adding a local project, a protocol or a domain:
the user grounds it in a few sentences, the agent plans entries, reads the source through domain /
architecture / operations / protocol lenses, writes pinned and cited entries, then asks the user only
what the source can't answer. Tell any agent: "follow `prompts/gather.md` in the mind-pod for <target>".

## The scribe

When pi-house-crew created or uses this folder, its scribe agent adds notes here by itself after working
sessions and commits them as `scribe`. Notes you ask an agent to save here are committed as `agent`.
Undo either with `git revert <sha>`. Nothing here is pushed anywhere.
