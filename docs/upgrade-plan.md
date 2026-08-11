# Portfolio Upgrade Plan: Deno 1 + Fresh 1.4.2 → Deno 2 + Fresh 2

## Overview

This document describes the full migration path from the current stack (Deno
1.x, Fresh 1.4.2, twind v0.16, deno.land URLs) to the modern stack (Deno 2,
Fresh 2, Tailwind CSS v4, JSR packages).

The blocking issue driving urgency: `deno.land/x/gfm@0.1.30` (the Markdown
renderer) pulls in a transitive dependency that uses the deprecated
`assert { type: "json" }` import assertion syntax, which Deno 2 no longer
supports. This prevents the build from running at all.

---

## Current State Inventory

| Area             | Current                                      | Target                                    |
| ---------------- | -------------------------------------------- | ----------------------------------------- |
| Runtime          | Deno 1.x                                     | Deno 2.x                                  |
| Framework        | Fresh 1.4.2 (`deno.land/x/fresh`)            | Fresh 2.x (`jsr:@fresh/*`)                |
| CSS              | twind v0.16.19 (Fresh plugin)                | Tailwind CSS v4 (`npm:@tailwindcss/vite`) |
| Build tool       | Fresh's own dev server (`dev.ts`)            | Vite (`vite.config.ts`)                   |
| Std library      | `deno.land/std@0.193.0`                      | `jsr:@std/*`                              |
| Markdown         | `deno.land/x/gfm@0.1.30`                     | `jsr:@deno/gfm`                           |
| Package registry | `https://deno.land/x/` and `https://esm.sh/` | JSR and `npm:`                            |

---

## Tradeoffs and Alerts

### 1. twind v0 → Tailwind CSS v4 (SIGNIFICANT)

This is the most involved change in the migration and the one you flagged as
previously painful.

**What changes:**

- twind's Fresh plugin (`$fresh/plugins/twind.ts`) is gone in Fresh 2. There is
  no equivalent twind plugin.
- Fresh 2 uses Vite, and the recommended CSS approach is `@tailwindcss/vite`
  (Tailwind v4).
- `twind.config.ts` is deleted entirely.
- Custom theme values (colors, fonts) move from `twind.config.ts` into a CSS
  file using Tailwind v4's `@theme {}` directive.

**What stays the same:**

- All existing utility class names used throughout components (`flex`, `gap-5`,
  `text-xl`, etc.) are identical in Tailwind v4.
- Custom class names like `bg-prussianBlue`, `text-carolinaBlue`,
  `from-carolinaBlue`, and `font-body` continue to work — they just need to be
  declared in the CSS `@theme` block instead of JS config.

**New `assets/styles.css` pattern:**

```css
@import "tailwindcss";

@theme {
  --color-carolinaBlue: #74B3CE;
  --color-blue: #508991;
  --color-prussianBlue: #172A3A;
  --color-midnightGreen: #004346;
  --color-mint: #09BC8A;
  --color-shamrockGreen: #079C72;
  --font-body: "Lato", sans-serif;
  --font-heading: "Lato", sans-serif;
}
```

**Risk:** Tailwind v4 changed its CSS variable naming convention. The
`border-b-1` class used in `Header.tsx` is not standard Tailwind — twind may
have supported it as a one-off. In Tailwind v3/v4, the correct class is
`border-b` (1px) or `border-b-2` etc. (multiples of 1px are not supported as
border sizes — border widths are 0, 1 `border-b`, 2 `border-b-2`, 4
`border-b-4`). Verify this renders correctly after migration.

**Alert:** `h-50` in `Header.tsx` is also non-standard Tailwind. In Tailwind,
spacing is in 4px increments — `h-50` = 200px (50 × 4px), which Tailwind v4
supports as an arbitrary value but it won't be in JIT unless explicitly used.
This likely worked in twind due to twind's more permissive class generation.
Double-check this renders correctly.

### 2. Markdown renderer: gfm upgrade (BLOCKING — must fix first)

`deno.land/x/gfm@0.1.30` is the root cause of the current build failure. The fix
is straightforward:

- Replace `$gfm` import in `data/posts.ts` and `components/Post.tsx` with
  `jsr:@deno/gfm`.
- The exported `render()` function API is backward-compatible.
- The Prism.js side-effect imports in `Post.tsx` need verification — see item 4
  below.

### 3. Data-passing pattern change: ctx.render() and PageProps

In Fresh 1, handlers pass data to page components via `ctx.render(data)`, and
components receive it as `{ data: T }`. Fresh 2 changes this: handlers return
`{ data: ... }` directly, and the auto-update script handles the mechanical
transformation.

The `ctx.renderNotFound()` call in `routes/posts/[slug].tsx` must be replaced
with `throw new HttpError(404)` — this is a manual change.

### 4. Prism.js side-effect imports (VITE COMPATIBILITY)

`components/Post.tsx` has three bare side-effect imports from esm.sh:

```ts
import "https://esm.sh/prismjs@1.29.0/components/prism-clojure?no-check";
import "https://esm.sh/prismjs@1.29.0/components/prism-java?no-check";
import "https://esm.sh/prismjs@1.29.0/components/prism-scheme?no-check";
```

With Vite as the build tool, these esm.sh URLs won't work during the build
phase. Two options:

**Option A (simpler):** Use `npm:prismjs` and import the language components
from there.

```ts
import "npm:prismjs/components/prism-clojure";
import "npm:prismjs/components/prism-java";
import "npm:prismjs/components/prism-scheme";
```

**Option B:** The `jsr:@deno/gfm` package bundles Prism.js already for syntax
highlighting. Check whether `@deno/gfm` handles Prism registration
automatically, which might eliminate the need for these imports entirely.

Recommendation: Try Option B first. If `@deno/gfm` requires explicit Prism
language registration, fall back to Option A.

### 5. `_app.tsx` renders `<link href="/site.css">` — CSS file serving changes

Currently `site.css` and `markdown.css` in `static/` are served directly. In
Fresh 2 with Vite, static file serving still works, but the primary CSS file
(with Tailwind) needs to go through Vite's pipeline (imported via `client.ts`).
The `markdown.css` and `site.css` can remain as static files or be imported in
`client.ts`. The `<link>` tags in `_app.tsx` pointing to `/site.css` will still
work as long as the file exists in `static/`.

Recommendation: Move `site.css` contents into an `assets/styles.css` that is
imported via `client.ts` (so Tailwind v4 processes it), and keep `markdown.css`
as a static file. Remove the `<link href="/site.css">` from `_app.tsx` since
styles will be injected by Vite.

### 6. `<Head>` component from Fresh runtime

Several routes use `<Head>` from `$fresh/runtime.ts` to inject `<title>` tags.
Fresh 2 handles head management differently — verify the `<Head>` API equivalent
exists or replace with standard `<head>` in the `_app.tsx` layout approach. The
Fresh 2 docs describe using the `<head>` element section.

---

## Migration Steps

### Phase 1: Fix the Blocking Issue (standalone, can do now)

This phase gets the build working under Deno 2 with minimal changes. Do not
attempt to run Fresh 1.4.2 under Deno 2 — only the gfm fix is relevant here as a
pre-check before the full Fresh 2 migration.

1. Install Deno 2: `deno upgrade` (or install fresh from https://deno.com)
2. In `deno.json`, update the `$gfm` import:
   ```diff
   - "$gfm": "https://deno.land/x/gfm@0.1.30/mod.ts",
   + "$gfm": "jsr:@deno/gfm",
   ```
3. Update `components/Post.tsx`: the `render()` import stays the same (via
   `$gfm`).

> **Note:** Fresh 1.4.2 itself may not be fully Deno 2 compatible even after
> fixing gfm. Phase 1 is a diagnostic step, not a stable intermediate state.
> Move directly to Phase 2.

---

### Phase 2: Run the Fresh Auto-Update Script

The Fresh team provides an automated migration script. Run it from the project
root:

```sh
deno run -Ar jsr:@fresh/update
```

This script handles:

- Rewriting `$fresh/server.ts` and `$fresh/runtime.ts` imports to `fresh`
- Unifying handler signatures from `(req, ctx)` to `(ctx)`
- Updating `ctx.render()` usage to the Fresh 2 pattern
- Updating other Fresh 1.x API references

Commit the result of the auto-update script before making further manual changes
so you have a clean diff to review.

---

### Phase 3: Manual File Changes

After the auto-update script, the following changes must be made manually:

#### 3.1 Delete obsolete files

```
fresh.config.ts   — deleted (config moves into main.ts and vite.config.ts)
fresh.gen.ts      — deleted (manifest auto-generation replaced by Vite)
dev.ts            — deleted (replaced by vite.config.ts)
twind.config.ts   — deleted (replaced by CSS @theme block)
```

#### 3.2 Create `vite.config.ts`

```ts
import { defineConfig } from "npm:vite";
import fresh from "jsr:@fresh/plugin-vite";
import tailwindcss from "npm:@tailwindcss/vite";

export default defineConfig({
  plugins: [
    fresh(),
    tailwindcss(),
  ],
});
```

#### 3.3 Rewrite `main.ts`

```ts
import { App, staticFiles } from "fresh";

export const app = new App()
  .use(staticFiles())
  .fsRoutes();
```

The `dotenv/load.ts` import that was in `dev.ts` and `main.ts` can be replaced
with Deno 2's built-in `--env` flag in the task definitions, or kept via
`jsr:@std/dotenv/load`.

#### 3.4 Create `client.ts`

```ts
// Entry point for client-side code and CSS (processed by Vite).
import "./assets/styles.css";
```

#### 3.5 Create `assets/styles.css`

Create a new `assets/` directory and add `styles.css`:

```css
@import "tailwindcss";

@theme {
  /* Custom colors from twind.config.ts */
  --color-carolinaBlue: #74B3CE;
  --color-blue: #508991;
  --color-prussianBlue: #172A3A;
  --color-midnightGreen: #004346;
  --color-mint: #09BC8A;
  --color-shamrockGreen: #079C72;

  /* Custom fonts */
  --font-body: "Lato", sans-serif;
  --font-heading: "Lato", sans-serif;
}
```

Remove the `<link href="/site.css">` from `routes/_app.tsx` — Vite handles CSS
injection. The Google Fonts `<link>` tags can remain. Review `static/site.css`
and merge any custom non-Tailwind styles into `assets/styles.css`.

#### 3.6 Merge error pages: `_404.tsx` → `_error.tsx`

Delete `routes/_404.tsx` and create `routes/_error.tsx`:

```tsx
import { HttpError, PageProps } from "fresh";
import Logo from "@/components/Logo.tsx";

export default function ErrorPage(props: PageProps) {
  const error = props.error;
  if (error instanceof HttpError && error.status === 404) {
    return (
      <div class="px-4 py-8 mx-auto">
        <div class="max-w-screen-md h-screen mx-auto flex flex-col items-center justify-center">
          <Logo size="large" />
          <h1 class="text-4xl font-bold">404 - Page not found</h1>
          <p class="my-4">The page you were looking for doesn't exist.</p>
          <a href="/" class="underline mt-5">Let's try home</a>
        </div>
      </div>
    );
  }

  return <h1>Internal Server Error</h1>;
}
```

Note: `<Head>` is no longer needed here; title management should happen in the
`_app.tsx` layout or via the `<head>` element pattern.

#### 3.7 Fix `routes/posts/[slug].tsx`: renderNotFound

The auto-update script may not catch `ctx.renderNotFound()`. Replace manually:

```diff
- if (post === null) return ctx.renderNotFound();
+ if (post === null) throw new HttpError(404);
```

And add the `HttpError` import from `"fresh"`.

#### 3.8 Update `data/posts.ts`: std library imports

```diff
- import { extract } from "$std/front_matter/any.ts";
- import { join } from "$std/path/mod.ts";
+ import { extract } from "jsr:@std/front-matter/any";
+ import { join } from "jsr:@std/path";
```

#### 3.9 Fix `components/Post.tsx`: gfm and Prism imports

```diff
- import { render } from "$gfm";
+ import { render } from "jsr:@deno/gfm";

- import "https://esm.sh/prismjs@1.29.0/components/prism-clojure?no-check";
- import "https://esm.sh/prismjs@1.29.0/components/prism-java?no-check";
- import "https://esm.sh/prismjs@1.29.0/components/prism-scheme?no-check";
```

Verify whether `@deno/gfm` handles Prism language registration automatically. If
not, add `npm:prismjs` to `deno.json` imports and register them explicitly.

#### 3.10 Update `routes/api/joke.ts`

`HandlerContext` is removed in Fresh 2. The auto-update script should handle
this; verify it becomes:

```ts
export const handler = (_ctx: Context): Response => { ... };
```

---

### Phase 4: Update `deno.json`

Replace the entire `imports` map and `tasks`. A target state will look roughly
like:

```json
{
  "tasks": {
    "dev": "vite",
    "build": "vite build",
    "preview": "deno serve -A _fresh/server.js",
    "check": "deno fmt --check && deno lint && deno check **/*.ts && deno check **/*.tsx"
  },
  "imports": {
    "fresh": "jsr:@fresh/core",
    "@fresh/plugin-vite": "jsr:@fresh/plugin-vite",
    "preact": "npm:preact",
    "preact/": "npm:preact/",
    "@preact/signals": "npm:@preact/signals",
    "jsr:@std/": "jsr:@std/",
    "@/": "./"
  },
  "lint": {
    "rules": { "tags": ["fresh", "recommended"] },
    "exclude": ["_fresh"]
  },
  "fmt": {
    "exclude": ["_fresh"]
  },
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "preact"
  }
}
```

The exact import specifiers should be confirmed by running
`deno install npm:vite jsr:@fresh/plugin-vite` after Fresh 2 is set up, which
will update `deno.json` automatically.

---

### Phase 5: Verify

1. Run `deno task dev` — Vite should start the dev server.
2. Visit each route: `/`, `/about`, `/articles`, `/posts/<slug>`, `/contact`.
3. Check all custom Tailwind colors render correctly (prussianBlue background,
   carolinaBlue-to-blue gradient in header).
4. Test the contact form POST to `/contact`.
5. Verify Markdown rendering and syntax highlighting in `/posts/<slug>`.
6. Run `deno task check` to confirm no TypeScript errors remain.

---

## File Change Summary

| File                      | Action                                                        |
| ------------------------- | ------------------------------------------------------------- |
| `deno.json`               | Rewrite tasks and imports                                     |
| `fresh.config.ts`         | Delete                                                        |
| `fresh.gen.ts`            | Delete                                                        |
| `dev.ts`                  | Delete                                                        |
| `twind.config.ts`         | Delete                                                        |
| `main.ts`                 | Rewrite to Fresh 2 `App` pattern                              |
| `vite.config.ts`          | Create (new)                                                  |
| `client.ts`               | Create (new)                                                  |
| `assets/styles.css`       | Create (new) — replaces twind config + site.css               |
| `static/site.css`         | Review — merge into assets/styles.css or keep as-is           |
| `routes/_404.tsx`         | Delete                                                        |
| `routes/_error.tsx`       | Create (new)                                                  |
| `routes/_app.tsx`         | Remove `<link href="/site.css">`, update Fresh imports        |
| `routes/contact.tsx`      | Handler signature update (auto-update script)                 |
| `routes/articles.tsx`     | Handler signature + ctx.render() update (auto-update script)  |
| `routes/posts/[slug].tsx` | Handler signature + ctx.renderNotFound() → HttpError (manual) |
| `routes/api/joke.ts`      | HandlerContext removal (auto-update script)                   |
| `data/posts.ts`           | Update `$std/` imports to `jsr:@std/`                         |
| `components/Post.tsx`     | Update gfm import, fix Prism imports                          |
| `components/` (others)    | `$fresh/` import updates (auto-update script)                 |

---

## Questions to Resolve Before Starting

1. **Are there any `_500.tsx` or other error pages?** No — only `_404.tsx`
   exists, which simplifies the error page merge.

2. **Is `routes/api/joke.ts` still used?** It appears to be a leftover example
   route. Consider whether to keep it. DECISION: It is now deleted

3. **`static/site.css` contents:** Review this file before migration to
   determine what to keep vs. replace with Tailwind utilities. DECISION: These
   should be kept, though they may need upgrades. This is the style of the site.
   The existing site can be examined at https://sosby.dev today

4. **Dotenv loading:** The `.env` file is loaded via `$std/dotenv/load.ts` in
   `main.ts` and via a direct std URL in `dev.ts`. Decide whether to continue
   using this approach or switch to Deno 2's `--env` flag. DECISION: Migrate to
   Deno 2's built-in Deno.env method. It supports .env file reads by running
   with `deno run --env-file` to read the default environment file.

5. **Prism or GFM:** The site currently uses prismjs for syntax highlighting.
   Attempt to use it directly via Deno's GFM package (Option B).
