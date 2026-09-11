## How to build with this library

DotaCoach is a post-match Dota 2 coaching product. Its design language is
«Terminal Editorial»: a near-black ground with a faint grain, hairline rules
instead of gaps, **zero corner radius**, and one green accent. Screens are
dense with figures and open with a conclusion, not a chart.

### There is no provider. There is a ground.

Components are self-contained — no context, no theme provider, nothing to wrap
them in. What they do assume is the page underneath them:

```jsx
<div className="dc-grain min-h-screen text-body">
  <AppShell
    wordmark="DOTACOACH"
    screenName="Матч 8978267656"
    surfaces={[{ id: "matches", label: "Вхід і матчі", href: "#/matches" }]}
    currentSurfaceId="matches"
    surfacesLabel="Поверхні"
  >
    <SectionHeading>Ефекти</SectionHeading>
    <div className="mt-2 flex flex-col gap-3">
      <Card tone="attention" padding="md">
        <p className="text-copy-sm text-body">
          41.0 с ульти пішли на третього за шкодою.
        </p>
      </Card>
      <StatCell
        label="Контроль накладено"
        value="174.9 с"
        secondary="1-й з 10"
        tone="positive"
      />
    </div>
  </AppShell>
</div>
```

`dc-grain` is the app background and its noise — a panel never carries it.
`AppShell` is the chrome for any real screen: a wordmark rail, a row of app
SURFACES, and optionally a row of VIEWS on one subject. Surfaces are places in
the app; views are ways of looking at one thing. Never make a view a surface.

### The class vocabulary — use these names, never a palette

Colour is decided in the token layer and reaches you as a NAME. `bg-slate-900`
means nothing here; `bg-panel` does.

| family    | the names                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| surfaces  | `bg-void` (app) · `bg-panel` (card, cell) · `bg-raised` (hover, popover)                                                                                         |
| borders   | `border-hairline` (every structural edge) · `border-hairline-hi` (controls)                                                                                      |
| text      | `text-hi` → `text-body` → `text-muted` → `text-dim` (darkest permitted for text)                                                                                 |
| accent    | `text-accent` · `border-accent` · `bg-accent-fill` · `text-accent-on`                                                                                            |
| tones     | `positive` `negative` `attention` `neutral`, each as `text-*`, `border-*-line`, `bg-*-fill`                                                                      |
| relation  | `text-relation-enemy` / `-friendly`, plus `-line` and `-fill` — who acted on whom                                                                                |
| selection | `text-selected` · `border-selected` · `bg-selected-fill`                                                                                                         |
| type size | `text-verdict` `text-verdict-min` `text-quote` `text-lead` `text-copy-sm` `text-copy-xs` `text-copy-2xs` `text-copy-3xs` `text-num` `text-label` `text-label-sm` |
| families  | `font-serif` (conclusions only) · `font-sans` (prose) · `font-mono` (labels, figures)                                                                            |
| tracking  | `tracking-label` · `tracking-label-sm` · `tracking-chip` — mono labels are uppercase and tracked                                                                 |
| depth     | `glow-positive` `glow-negative` `glow-attention` — never a shadow                                                                                                |
| radius    | none. `rounded-art` (2px) exists for hero and item art only                                                                                                      |
| grid      | `dc-hairline-grid` — cells separated by a 1px rule instead of a gap                                                                                              |

**The accent is not a tone.** `accent` is a button, a link, a focus ring. "Good"
is `positive`.

### The stylesheet is pre-compiled — a class it does not contain paints nothing

There is no Tailwind engine on the page. `_ds_bundle.css` is 32 KB of already-
generated CSS: **331 selectors, ~170 of them ordinary layout utilities**
(`flex`, `grid`, `gap-*`, `p-*`, `w-*`, `items-*`, `overflow-x-auto`, the
`sm:`/`md:`/`lg:` variants of what the library uses). Those are there because a
component uses them. A class no component uses was never generated — `p-11`,
`text-verdict-xl` and `glow-accent` all resolve to nothing, silently.

So: compose with the components first, reach for the families above for your own
layout glue, and when unsure whether a utility exists, grep the stylesheet
rather than assume.

### Where the truth is

- `_ds/<folder>/styles.css` and the files it imports — the real, shipped CSS.
- `components/<group>/<Name>/<Name>.d.ts` — the API, with the reasoning kept in
  its TSDoc. Read it before guessing a prop.
- `components/<group>/<Name>/<Name>.prompt.md` — how to compose that component.

Two things the previews cannot show you, so read the types instead:
`InsightCard`'s `lesson` (the «чому / що змінити» pair) sits inside a closed
disclosure, and `Tooltip`'s tip only mounts on hover.

### Two product rules that are not style

- **A prescription carries its mechanism.** `InsightCard` takes `lesson`
  (`why` + `action`); without one it must say so through `labels.noMechanism`.
  A card that only reports that something happened states the number and stops.
- **Every figure is post-match.** This product never shows live-match state.
