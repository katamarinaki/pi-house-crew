# pi-house-crew

A set of coding agents, skills and house rules that runs on [Pi](https://pi.dev) with any model provider.

## Set up

1. Install Pi: `npm install -g @earendil-works/pi-coding-agent` (needs Node 22.19 or newer, plus `git` and `python3`).
2. Sign in to a provider: run `pi`, type `/login`, quit.
3. Clone the knowledge bases you want the agents to use, if you have any.
4. Run `./onboard.sh`. If a Pi extension provides your models, run `./onboard.sh -e <that extension>` so the quiz can list them.

A model asks you about the provider, the models, the knowledge bases, the mind-pod and a few habits, then shows a summary. Nothing is installed until you accept it and every chosen model has answered a test prompt. Run it again to change an answer.

The quiz model sees your answers and folder paths. It cannot read files or run commands. Never type an API key into it.

## What you get

| In Pi | What it does |
| --- | --- |
| `subagent` tool | Runs `reviewer`, `sceptic`, `fixer`, `coder`, `diagnostician`, `hunter`, `scout`, `verifier`, `writer`, each in a fresh context |
| `/skill:review-loop` | Reviews uncommitted work, challenges the findings, fixes what holds, reviews again |
| `/skill:review`, `/skill:address-review`, … | The single steps, plus security audit and writing skills |
| `/digest on`, `/digest off` | Short decision-first replies. Only there if you chose them in the quiz |
| Comment check | Tells the agent when it adds long or needless comments, in edits and in shell commands |
| Guard | Asks before commands that push, delete, deploy, sign or read secrets. Inside a subagent it refuses |
| Mind-pod, `/scribe`, `/mind-pod-gather` | Notes the agents read and a scribe agent writes. Only there if you chose a mind-pod in the quiz |

`cve-check` is installed only if you connect a knowledge base or a mind-pod: a local folder of notes the agents consult first.

## Mind-pod

The mind-pod is a folder of Markdown notes in its own git repo on your machine. The quiz offers to create one. Every agent reads it before a task, and a scribe agent writes to it, so it does not depend on you or on an agent remembering to take notes.

- **When the scribe runs.** After a session that edited files, ran a subagent or made five or more tool calls: when you quit, switch or reload the session, or after five minutes without activity. It runs in the background, one session at a time, and you can go on working or close Pi.
- **What it sends where.** A shortened transcript of the session, with obvious secrets blanked out, goes to the model you chose for everyday review. The scribe can also read the mind-pod and the session's repo, except `.git`, `.env*` and key files. It has no shell and can write only entry files.
- **What it saves.** Mostly nothing. Otherwise a decision with its reason, a gotcha, an approach that failed, a preference you stated. Code checks every note before it lands: the format, that only entry files changed, that nothing in it looks like a secret. A note that fails is thrown away.
- **Undo.** Each run that saved something is one commit by `scribe`. Pi shows it at the next start with the command to undo it: `git -C <mind-pod> revert <sha>`. If the revert stops on a conflict in `INDEX.md`, run in the mind-pod folder: `python3 mind-pod.py index && git add INDEX.md && git revert --continue`.
- **`/scribe`** sends the current session now and shows the last result. `/mind-pod-gather <repo, url or topic>` writes entries about a project with you.
- **Switching it off.** Run `./onboard.sh` again and answer no to the mind-pod. The folder stays; delete it yourself if you want.

The mind-pod is never pushed; the kit only commits to it. The scribe commits its own notes. An agent commits the notes you asked it to save, with `/mind-pod-gather`, `save` in `cve-check` or in plain words, and shows the commit and the command that undoes it; with the guard on, Pi asks you before that commit. A note an agent reads goes to that agent's model provider, like any knowledge base. If the mind-pod has uncommitted changes in its entries, such as edits you made by hand, the scribe waits until you commit them.

Honest limits: a note can be wrong, so agents are told to check notes against the source before acting on them, and you should read new ones now and then. A scribe run costs tokens after every working session, also when it saves nothing.

## Limits

- **The guard is not a sandbox.** It knows a short list of commands and matches their text, so any other command, or an unusual spelling of a listed one, gets through. Pi asks for no approval itself. Keep wallet keys off the machine, or run Pi in a container.
- **Read-only agents still have a shell.** They have no edit tool, but only their instructions stop them from writing through `bash`.
- The comment check covers the git repo Pi was started in.
- Quality depends on the models. After choosing new ones, try `/skill:review-loop` on a change whose bugs you already know.

## Layout

- `core/`: the content, with no harness or model names in it. Lines like `{{#kb}}` are filled in at install. `core/mind-pod/` is the empty mind-pod, copied as it is.
- `pi/`: what connects it to Pi. Another harness needs its own folder like this one.
- `kit.mjs`: builds and installs. `node kit.mjs install [config.json]` skips the quiz; `node kit.mjs uninstall` removes the kit.
- `~/.pi-house-crew/`: your answers, the installed copy, the sessions' scratchpad folders (deleted after 30 days without use), the subagents' session logs, and the scribe's queue and log.

Edit `core/`, not the installed copy, then run `node kit.mjs install`.

## Licence and credits

pi-house-crew is under the [MIT licence](LICENSE).

Three skills come from other projects, all under the MIT licence. Each folder holds its licence.

- `security-audit`: [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill)
- `stop-slop`: [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop)
- `untangle-codebase`: [caldoai/skills](https://github.com/caldoai/skills)
