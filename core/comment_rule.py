#!/usr/bin/env python3
"""Enforce the comment rule on code an agent just wrote.

stdin:  {"files": [{"path": ..., "old": ..., "new": ...}]}
stdout: feedback for the agent, or nothing.
"""
import difflib
import json
import os
import re
import sys

MAX_BLOCK = 3
MAX_LEN = 100
SLASH = {'.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.sol', '.go', '.rs', '.java', '.kt',
         '.c', '.h', '.cpp', '.hpp', '.cs', '.swift', '.yul'}
HASH = {'.py', '.sh', '.bash', '.zsh', '.rb', '.vy'}
DIRECTIVE = re.compile(
    r'eslint|prettier-ignore|@ts-|istanbul|c8 ignore|noqa|type:\s*ignore|pragma|pylint|mypy|'
    r'SPDX|shellcheck|solhint|slither|forgefmt|nolint|go:|^#!|coding[:=]'
)


def classify(lines, ext):
    """True for each line that is a comment the rule covers."""
    flags = []
    in_block = False
    natspec_block = False
    for line in lines:
        s = line.strip()
        is_comment = False
        if ext in SLASH:
            if in_block:
                is_comment = not natspec_block
                if '*/' in s:
                    in_block = False
            elif s.startswith('/*'):
                natspec_block = ext == '.sol' and s.startswith('/**')
                is_comment = not natspec_block
                in_block = '*/' not in s
            elif s.startswith('//'):
                is_comment = not (ext == '.sol' and s.startswith('///'))
        elif s.startswith('#'):
            is_comment = True
        flags.append(is_comment and not DIRECTIVE.search(s))
    return flags


def hunks(old, new):
    """An (old, new) pair per changed region, with the context `git diff` would show."""
    a, b = old.splitlines(), new.splitlines()
    for group in difflib.SequenceMatcher(None, a, b, autojunk=False).get_grouped_opcodes(3):
        yield '\n'.join(a[group[0][1]:group[-1][2]]), '\n'.join(b[group[0][3]:group[-1][4]])


def check(ext, file_pairs, moved=frozenset()):
    """Rule violations and added comment lines; lines in `moved` do not count as added."""
    violations = []
    added_comments = []
    code_count = 0
    for old, new in file_pairs:
        old_lines, new_lines = old.splitlines(), new.splitlines()
        flags = classify(new_lines, ext)
        added = set()
        for tag, _, _, j1, j2 in difflib.SequenceMatcher(None, old_lines, new_lines, autojunk=False).get_opcodes():
            if tag in ('insert', 'replace'):
                added.update(range(j1, j2))

        seen_blocks = set()
        for i in sorted(added):
            text = new_lines[i].strip()
            if not flags[i]:
                code_count += bool(text)
                continue
            if text in moved:
                continue
            added_comments.append(text)
            if len(text) > MAX_LEN:
                violations.append(f'comment line is {len(text)} chars (max {MAX_LEN}): {text[:70]}...')
            start = i
            while start > 0 and flags[start - 1]:
                start -= 1
            end = i
            while end + 1 < len(flags) and flags[end + 1]:
                end += 1
            if end - start + 1 > MAX_BLOCK and start not in seen_blocks:
                seen_blocks.add(start)
                violations.append(f'comment block is {end - start + 1} lines (max {MAX_BLOCK}): {new_lines[start].strip()[:70]}...')

    allowed = max(MAX_BLOCK, code_count // 8)
    if len(added_comments) > allowed:
        violations.append(f'{len(added_comments)} comment lines added for {code_count} code lines (max {allowed})')
    return violations, added_comments


def main():
    files = [f for f in json.load(sys.stdin)['files']
             if os.path.splitext(f['path'])[1].lower() in SLASH | HASH]
    pairs = [(f['path'], list(hunks(f['old'], f['new']))) for f in files]
    moved = set()
    for _, file_pairs in pairs:
        for old, new in file_pairs:
            a, b = old.splitlines(), new.splitlines()
            for tag, i1, i2, _, _ in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
                if tag in ('delete', 'replace'):
                    moved.update(l.strip() for l in a[i1:i2])

    violated = []
    added = []
    for path, file_pairs in pairs:
        name = os.path.basename(path)
        violations, comments = check(os.path.splitext(path)[1].lower(), file_pairs, moved)
        if violations:
            violated.append(f'COMMENT RULE VIOLATED in {name}:\n- ' + '\n- '.join(violations))
        elif comments:
            added.append(f'Comment check: you added {len(comments)} comment line(s) to {name}:\n'
                         + '\n'.join(f'  {c}' for c in comments))

    if violated:
        print(
            '\n'.join(violated + added) + '\n'
            "Rule (house rules, Comments): a comment exists only when the code can't be read "
            f'without it. Default to none. Max {MAX_BLOCK} lines per comment, {MAX_LEN} chars per line. '
            'Never narrate what the code visibly does.\n'
            'Fix it now, before anything else: delete the comment, or cut it to the one non-obvious fact '
            "(an invariant, a workaround, a magic constant's origin). Do not re-wrap a long comment onto "
            'more lines. Leave a comment you did not write.'
        )
    elif added:
        print(
            '\n'.join(added) + '\n'
            "The user's rule: a comment exists only when the code can't be read without it "
            "(non-obvious invariant, workaround, magic constant's origin). If a line above narrates "
            'what the code does, delete it now.'
        )


if __name__ == '__main__':
    main()
