# Annotator

In-app design annotation tool. Pick an element, edit it in a popup, see the
change live, then hand the list back to the codebase.

## Enable it

```tsx
import { Annotator } from "../_annotator/Annotator";

// inside the prototype's returned tree
{import.meta.env.DEV && <Annotator />}
```

Dev only — `import.meta.env.DEV` strips it from production builds, and the
supporting Vite plugin is registered with `apply: "serve"`.

## Use it

1. **◈ Annotate** in the bottom-left toolbar, then click any element. Escape
   exits picking.
2. Edit in the popup (drag its header to move it):
   - **Text** — the copy itself, with the original shown above as `from:`
   - **Type** — font, size, weight, bold, italic, tracking, colour
   - **Shape** — fill, border colour, border width, radius, padding, opacity
   - **Note** — why you made the change
3. Every edit applies immediately and is recorded as `from → to`, with the
   Tailwind class it maps to.
4. **Save** writes `design-annotations.json` in the project root.
5. Ask Claude in chat to apply them.

Colour swatches set design tokens (`var(--primary)`) rather than raw hex, so
they map to `text-primary` / `bg-primary` instead of an arbitrary value. The
hex field and native picker are there when you want a value off-palette.

Annotations persist in `localStorage` across reloads and are re-applied by
selector. **Revert element** undoes one; **Clear all** (in the edits list)
undoes everything and deletes the file.

## What gets saved

```json
{
  "annotations": [
    {
      "route": "/prototypes/sleep-coach",
      "element": {
        "tag": "h1",
        "classes": "mt-2 font-display text-4xl font-bold tracking-tight",
        "selector": "body > div > ... > h1"
      },
      "sample": "Sleep coach",
      "note": "Broader framing than sleep alone",
      "text": { "from": "Sleep coach", "to": "Sleep & recovery" },
      "styles": [
        { "property": "color", "from": "oklch(0.18 0.02 60)", "to": "var(--primary)", "suggestedClass": "text-primary" }
      ]
    }
  ]
}
```

`element.classes` is the hook for finding the JSX — Tailwind class strings are
near-unique in the source, so they grep straight to the line that needs editing.

## Pieces

| File | Role |
| --- | --- |
| `Annotator.tsx` | The tool: picking, popup, live apply, persistence |
| `suggest.ts` | CSS value → Tailwind class the codebase would use |
| `../../vite-plugin-annotations.ts` | Dev endpoint that reads/writes the JSON file |

## Known limits

- Styles are applied inline, so a change to one card in a `.map()` shows on
  that instance only. The code edit lands on all of them.
- `selector` is a positional path. Restructure the JSX and a stored annotation
  may fail to re-attach after reload; re-pick the element.
- Text editing is offered only for elements whose children are all text nodes.
