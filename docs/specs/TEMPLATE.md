# Spec: <name>

- **Status:** draft | approved | shipped
- **Premise:** <what must be true for this to work at all>
- **Verify:** `<the command that checks the premise, today>`

> A spec with a premise nobody can check by running a command is a note, not a
> spec. Put notes in the commit message.

## What it computes

The algorithm, in enough detail that someone could implement it from this
section alone. Inputs → transformation → output. Name the actual computation:
"a time-expanded reachability search over 1 Hz position samples", not "analyse
positioning".

## Inputs

| stream / source | where it lives | what happens when it is absent |
| --- | --- | --- |
|  |  |  |

Every input names its **degraded form**. "The lesson is not produced" is a
legitimate entry; "the whole direction is closed" is not — that is a statement
about all matches, and this table is per-match.

## Output

The shape the user or the next stage receives. If it reaches a person, quote
one real example sentence, produced from a real match, with the match id.

## How to check it

A command, and what its output looks like when the thing works. Not a
threshold to pass — a way to see the result.

## Degradation ladder

What this produces at each coverage level, richest first. The bottom rung is
what a match with the least data still gets.

| rung | requires | produces |
| --- | --- | --- |
| full |  |  |
| reduced |  |  |
| floor |  |  |

## Fair play

One line: why this is post-match / custom-only and gains no live edge.

## What this does NOT decide

Scope boundaries only. Not a list of things that are forbidden elsewhere.
