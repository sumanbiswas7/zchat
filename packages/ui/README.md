# @zchat/ui

Shared design system for every Z-Chat app.
Style: **Raised** buttons, **Espresso** accent (`#1c1917`), white and warm-grey surfaces.

## Use it in an app

1. Add the dependency: `"@zchat/ui": "workspace:*"`.
2. In the app's main CSS file:
   ```css
   @import "tailwindcss";
   @import "@zchat/ui/styles.css";
   ```
3. Load Inter into the `--font-inter` CSS variable (in Next.js: `next/font/google` with `variable: "--font-inter"`).
4. Next.js only: add `transpilePackages: ["@zchat/ui"]` to `next.config.ts`.

```tsx
import { Button, Input, Card } from "@zchat/ui";
```

## Tokens (Tailwind classes)

All tokens live in [src/styles.css](src/styles.css). Use these instead of raw Tailwind colours.

| Token | Class examples | Use for |
|---|---|---|
| `background` | `bg-background` | Cards, inputs |
| `surface` | `bg-surface` | Page background |
| `muted` | `bg-muted` | Hover fills, subtle blocks |
| `border` | `border-border` | All borders |
| `foreground` | `text-foreground` | Main text |
| `muted-foreground` | `text-muted-foreground` | Secondary text |
| `subtle-foreground` | `text-subtle-foreground` | Placeholders, hints |
| `accent` / `accent-top` | `bg-accent` | Brand colour (primary buttons) |
| `danger` | `text-danger`, `border-danger` | Errors, destructive actions |
| `highlight` | `bg-highlight text-highlight-foreground` | Marked words in text (`<mark>`), e.g. quoted parts of a source |
| Radius | `rounded-sm` 8 · `rounded-md` 10 · `rounded-lg` 12 · `rounded-xl` 16 | Corners |
| Shadow | `shadow-raised`, `shadow-raised-subtle` | Depth |
| Shadow | `shadow-floating` | Things that float above the page (composer, floating cards) |
| Motion | `motion-safe:animate-float` | Slow drift for floating elements |
| Motion | `motion-safe:animate-typing` | A dot rising and brightening (used by `TypingDots`) |
| Motion | `motion-safe:animate-flow` | Dashes moving along an SVG line (use `strokeDasharray="4 6"`) |

## Components

- `Button`: `variant` = `primary` | `secondary` | `ghost` | `danger`; `size` = `sm` | `md` | `lg` | `icon` (40px) | `icon-sm` (32px). Icon-only buttons need an `aria-label`. For a link that looks like a button, put `buttonClasses({ variant, size })` on the `<a>`.
- `Input`, `Textarea`, `Label`: set `aria-invalid` on a field to show the error style.
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- `TypingDots`: three dots that rise in turn, for "thinking" and "writing" states. Colour comes from the text (`text-muted-foreground`…). Optional `label` for screen readers.
- `Dialog`: a modal on the native `<dialog>`. Props: `open`, `onClose`, `title`, optional `description`, `footer` and `size` (`md` 512px default, `lg` 672px). Closes on Escape, backdrop click and its close button; the body scrolls when tall. Client-only.

`className` is appended to the component's classes. It does not remove conflicting ones, so use it for layout (margin, width) rather than to restyle a component.
