---
id: example-id
type: fact
title: Human readable title
tags: []
related: []
confidence: medium
source: ""
status: active
created: 2026-01-01
updated: 2026-01-01
---
{{One line: what it is, who uses it, and what it touches that matters — funds, keys, contracts, prod infra.}}

## What it is
{{Two or three sentences in the user's words: what a user comes to do, what it does on their behalf.}}

## Stack
{{Framework, chain libs, server layer, how it ships (container, static, IPFS), where it runs.}}

## Architecture
{{Capabilities grouped by what a user can do, each with the code that owns it (`path:line`).}}

| Boundary | What crosses | Validated by | On failure |
| --- | --- | --- | --- |
| {{e.g. backend response → app}} | | | |

## Domain terms
| Term | Means here | Does not mean |
| --- | --- | --- |
| {{only terms an agent would guess wrong; units as stored vs displayed}} | | |

## Operations
{{Build/run quirks, env variables that change security-relevant behaviour (names only), CI checks that block vs report, deploy path.}}

## Gotchas
{{What a newcomer gets wrong.}}

## Open questions
{{`TODO: verify (Q1) — <what would confirm it>`. Delete the section when empty.}}
