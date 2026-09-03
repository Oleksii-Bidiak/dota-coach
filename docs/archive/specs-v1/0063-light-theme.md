> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the light theme gets a switch

- **Status:** implemented — 2026-08-13 (approved the same day by the founder,
  in-chat: dark stays the unconditional default; the parity test is the strict
  form). Both gates were checked against a mutated copy before being trusted:
  the parity test names `--radius-art` when one is smuggled into the light
  block, and the shadow gate separates `shadow-md` from the `--shadow-*` in
  `theme.css`'s own comment. **The manual walk below is still outstanding** and
  is the one acceptance criterion left unticked.
- **Owner:** founder
- **Related:** SPEC-0059 (which ported the light tokens and switched none of
  them on), SPEC-0060 (the shell's `actions` slot, where the toggle lands),
  SPEC-0062 (`ThemeToggle` itself is ported there), `packages/ui/CLAUDE.md`
  (the measured `--shadow-*` trap).

## Problem / why

`packages/ui/src/theme.css` already carries a complete
`[data-theme="light"]` block — every surface, text step, accent, tone and glow
re-pointed. **Nothing in the app writes that attribute**, so the light theme
exists as dead tokens and can only be looked at inside the Claude Design
mockups.

That is the whole problem: a theme nobody can switch to is a theme nobody has
checked. Every state the product draws — the four tones, the disabled opacity,
the focus ring, the grain, the tone glows — has been reviewed in one theme only.

## Scope

- **In scope:** the switch, its persistence, and a parity check that is a test
  rather than a promise.
- **Out of scope:** changing any token VALUE. If light-theme review finds a
  contrast failure, that is a defect to log against SPEC-0059's palette, not a
  licence to redesign inside this spec.
- **Out of scope:** a system-preference default. Decided against for now, with
  the reason recorded below — it is a later, deliberate change, not an omission.

## Behaviour (the contract)

### The switch

Dark is the default and is the **absence** of an attribute; light is
`data-theme="light"` on an ancestor. That is the design system's own rule and it
has a useful consequence: a single subtree can be previewed in the other theme,
which is what makes a parity screen possible at all.

`ThemeToggle` is a `packages/ui` control (ported by SPEC-0062) with no platform
access — it takes state and a callback. The app wraps it: reading and writing
`localStorage` and setting the attribute on `document.documentElement` are
`apps/web` concerns, exactly as `LocaleProvider` already handles locale. The
wrapper goes in the shell's `actions` slot, which SPEC-0060 left generic for
this and which therefore needs no change.

_[implemented as: `apps/web/src/theme.tsx` — `ThemeProvider` + `useTheme`,
mirroring `i18n.tsx` line for line, under the storage key `dotacoach.theme`
beside `dotacoach.locale`. The control takes `value` / `onChange` / `labels`
(the package holds no dictionary, as with `QuizQuestionCard`) and renders two
`aria-pressed` buttons in a named group, so its state is assertable without
touching a class. `AppShell` was not changed, as predicted.]_

### Parity is strict, and it is a rule with teeth

From the design system: _"Parity is strict: sizes, weights, radii, spacing and
hierarchy are identical. Only material and contrast move."_ And rule 9: _"If a
size, weight or radius differs between themes, that is a bug."_

That is checkable. `theme.css`'s light block today redefines **only** colours and
glows — no `--text-*`, no `--tracking-*`, no `--radius-*`, no `--font-*`. A test
that reads the file and fails if the light block declares a non-colour custom
property turns the design system's sentence into a gate. Cheap, and it is the
kind of rule that decays silently otherwise.

### The measured trap, restated so it cannot be undone

**Depth is `glow-*`, never `shadow-*`.** Tailwind inlines a `--shadow-*` value
into the utility it generates, so a themed override of `--shadow-*` would be
dead code — measured during SPEC-0059, which is why the glows are plain custom
properties behind `@utility`. A light theme is exactly the change that would
tempt someone to "just use `shadow-`", and it would fail in a way that looks
like a CSS specificity puzzle rather than a build-time one.

The light block already re-points the glows correctly: the accent bloom becomes
a 3px ring (`0 0 0 3px #1b7a3e26`) and the inset tone glows become a faint wash.
`dc-grain`'s background image goes to `none` — paper needs no noise.

### What must be looked at, and cannot be tested

jsdom does not rasterise. No automated check can prove the light theme is
legible, so this spec carries a named manual step, the way SPEC-0059 carried the
Cyrillic one: switch the theme and walk every surface, every view, all four
tones, a disabled control, a focused control, an error state and an empty state.
That list belongs in the spec so it is a checklist and not a memory.

## Decisions (founder, in-chat 2026-08-13)

1. **Dark is the default unconditionally.** A first visit with no stored choice
   gets dark, and the toggle is the only route to light. `prefers-color-scheme`
   was considered and rejected FOR NOW with the reason recorded: nobody has
   looked at the light theme on a single screen yet, so following the OS would
   hand a share of first-time visitors an unreviewed product. It also keeps the
   design system's own formulation literally true — «dark is the ABSENCE of an
   attribute». Switching to OS-following later is one line plus the manual walk
   below, and it should be a deliberate later change rather than a default that
   shipped before anyone checked it.
2. **The parity test is the strict form**: it fails on ANY custom property in
   the light block that is not a colour or a glow. It passes as the file stands
   today, so the gate breaks nothing on arrival; it matches the design system's
   rule 9 word for word; and it needs no maintained list of property families,
   which is the version that would rot.

## Acceptance criteria (testable)

- [x] `pnpm lint && pnpm typecheck && pnpm test` green.
- [x] The toggle is reachable by keyboard and named in both dictionaries; its
      state is asserted through an accessible query, not a class.
      (`packages/ui/src/ThemeToggle.test.tsx`, `apps/web/src/theme.test.tsx`.)
- [x] The choice survives a reload — asserted by unmounting, clearing the
      attribute by hand, and rendering again.
- [x] A test fails if the `[data-theme="light"]` block in `theme.css` declares
      any custom property that is not a colour or a glow — the parity rule, made
      into a gate. (`packages/ui/src/themeParity.test.ts`. It also fails if the
      selector is renamed, rather than passing because it found nothing.)
- [x] A test fails if a `shadow-*` utility appears in `packages/ui/src` or
      `apps/web/src`, so the measured trap cannot be re-entered quietly.
      (`apps/web/src/designTokens.test.ts`.)
- [x] `apps/web/src/designTokens.test.ts` stays green.
- [ ] Manual, and stated as manual: the walk above, in both themes.
      _[outstanding — the switch exists, nobody has walked it yet. It is the
      whole point of the spec, so it is left visibly unticked rather than
      quietly claimed.]_

## Fair-play check

Not applicable in substance: presentation only. No data, no vendor call, no GSI,
nothing that runs during a match.

## Data & dependencies

No API, no core type, no DB table, no new npm dependency. One `localStorage` key,
alongside the locale one that already exists.

## Non-goals / future

- Changing any palette value. If the walk finds a contrast failure, it is logged
  against SPEC-0059's palette and fixed deliberately, not inside this spec.
- A third theme, or per-surface themes. The subtree-scoping the attribute allows
  is a property of the mechanism, not a feature being shipped.
