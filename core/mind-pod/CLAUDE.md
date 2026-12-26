# mind-pod — agent operating rules

This folder is a local knowledge base. Read README.md for the format.

## Loading context
- Start by reading INDEX.md. Load full entries only for ids relevant to the task.
- For a known task area, use a context bundle: `python3 mind-pod.py pack <name>`.
- An entry is a claim with a source and a date, not a fact. Check it against the source before acting on it.

## Saving
- Check INDEX.md / `mind-pod.py find` for an existing entry first. Update it instead of duplicating.
- Create with `python3 mind-pod.py new <type> <id>` and fill the template. Never leave template placeholder text.
- `id` == filename, kebab-case, unique. First body line is a standalone summary of at most 40 words.
- Set `source` and `confidence`. Convert relative dates to absolute.
- Never write a secret, token, private key or private endpoint. Name the variable, not the value.

## Gathering
- To add or refresh knowledge about a repo, protocol or topic, follow `prompts/gather.md`.

## Editing
- Bump `updated`. Keep `created`.
- If a fact becomes false: replace it, and note the change in the body if history matters.
- Keep `related` symmetric. Only entries tagged `hub` (broad entries many others point to) may be linked one-way.

## Removing
- Prefer `status: archived` over deletion. Delete only on explicit request.
- When deleting, remove the id from other entries' `related` and from `contexts/`.

## After any change
- Run `python3 mind-pod.py index` then `python3 mind-pod.py validate`. INDEX.md goes with the change.
- Before relying on or editing repo-sourced entries, run `python3 mind-pod.py stale` and refresh any drifted pins.

## Git
- Commit the notes the user asked you to save, once `index` and `validate` pass. Name the files of this save and `INDEX.md` by path, so that nothing else in the folder goes along:
  `git add -- <files> INDEX.md`, then
  `git -c commit.gpgsign=false -c user.name=agent -c user.email=agent@localhost commit -q -m "<what was saved>" -- <files> INDEX.md`
- If a hook blocks the commit, say so, show the hook's message without repeating any secret, and stop: no `--no-verify`, no retry around it.
- Then show `git show --stat --no-show-signature HEAD` and the command that undoes it: `git revert <sha>`.
- Never push. Never commit anything the user did not ask you to save.
- The scribe of pi-house-crew commits its own notes as `scribe`, and never pushes.

## Prompt-cache friendliness
- `pack` output is deterministic: no timestamps, stable ordering. Keep it that way.
- In a context file, list stable core entries first and volatile ones last, so edits to
  frequently-changing entries invalidate as little of the cached prefix as possible.
