# Existing TypeScript Errors

Collected after enabling strict TypeScript config
(`deno check **/*.ts **/*.tsx`). Errors are documented here for future
resolution — **do not fix yet**.

---

## E1 — `preact/jsx-runtime` resolution failure (BLOCKING — affects all `.tsx` files)

**Affected files:** All `.tsx` files, plus `components/Icons.ts` transitively

**Error:**

```
error: Failed resolving types. Failed to resolve the specifier "preact/jsx-runtime"
as its after-prefix portion "jsx-runtime" could not be URL-parsed relative to
the URL prefix "npm:preact@^10.29.1/" mapped to by the prefix "preact/"
```

**Root cause:** The import map uses a semver range (`^`) in an `npm:` URL that
serves as a prefix for the `preact/` namespace:

```json
"preact/": "npm:preact@^10.29.1/"
```

When `jsxImportSource: "preact"` causes the compiler to inject
`import { jsx } from "preact/jsx-runtime"`, Deno tries to resolve
`preact/jsx-runtime` by appending `jsx-runtime` to the prefix URL
`npm:preact@^10.29.1/`. Deno's URL parser fails on this because `^` is not valid
in a URL base used for relative resolution.

**Resolution options:**

1. Pin to an exact version in the import map:
   ```json
   "preact/": "npm:preact@10.29.1/"
   ```
2. Add an explicit subpath mapping for the jsx-runtime:
   ```json
   "preact/jsx-runtime": "npm:preact@^10.29.1/jsx-runtime",
   "preact/": "npm:preact@^10.29.1/"
   ```
   (The explicit mapping takes priority over the prefix mapping.)

Option 2 is preferred as it keeps the semver range for other usages while
unblocking the jsx-runtime resolution.

---

## E2 — `vite.config.ts`: No default export from `@fresh/plugin-vite`

**File:** `vite.config.ts:2`

**Error:**

```
TS2613: Module '"https://jsr.io/@fresh/plugin-vite/1.1.2/src/mod.ts"' has no default
export. Did you mean to use 'import { fresh } from "jsr:@fresh/plugin-vite"' instead?
```

**Root cause:**

```ts
import fresh from "jsr:@fresh/plugin-vite"; // ❌ default import
```

`@fresh/plugin-vite` exports `fresh` as a named export, not a default export.

**Resolution:**

```ts
import { fresh } from "jsr:@fresh/plugin-vite";
```

---

## E3 — `components/PostSummary.tsx`: Unresolved specifier `$gfm`

**File:** `components/PostSummary.tsx:1`

**Error (expected):** Module `$gfm` not found — specifier is not in the import
map.

**Root cause:**

```ts
import { render } from "$gfm";
```

`$gfm` is not defined in `deno.json`'s `imports` map. `components/Post.tsx`
correctly uses `"jsr:@deno/gfm"` directly; `PostSummary.tsx` has a stale/broken
alias.

**Resolution:**

```ts
import { render } from "jsr:@deno/gfm";
```

Or add to `deno.json` imports: `"$gfm": "jsr:@deno/gfm"`.

---

## E4 — `components/PostList.tsx`: Unused imports

**File:** `components/PostList.tsx`

**Error (expected with `noUnusedLocals`):**

- `PageProps` is imported from `"fresh"` but never used in the component.
- `Handlers` is imported from `"fresh/compat"` but never used.

**Root cause:** Stale imports left over from a prior refactor.

**Resolution:** Remove the unused imports:

```ts
// Remove these two lines:
import { PageProps } from "fresh";
import { Handlers } from "fresh/compat";
```

---

## E5 — `routes/articles.tsx` and `routes/contact.tsx`: Fresh 1 compat patterns

**Files:** `routes/articles.tsx`, `routes/contact.tsx`

**Potential errors (with strict mode + Fresh 2 types):**

- `import { Handlers } from "fresh/compat"` — uses the Fresh 1 compatibility
  shim. `ctx.render()` is a Fresh 1 API that does not exist on the Fresh 2
  `FreshContext`.
- `import { Head } from "fresh/runtime"` — not idiomatic Fresh 2; `Head` may not
  be typed correctly for the current Fresh version.

**Root cause:** AGENTS.md documents these as known stale patterns using
`fresh/compat`.

**Resolution:** Migrate to Fresh 2 idioms:

- Replace `Handlers<T>` + `ctx.render(data)` with `defineRoute` or the Fresh 2
  `FreshContext` pattern where data is passed via `ctx.state` or returned
  directly.
- Remove `<Head>` usage (Fresh 2 uses a different mechanism for `<head>`
  injection).

---

## E6 — `components/Icons.ts`: CDN imports of `tabler_icons_tsx` fail type resolution

**File:** `components/Icons.ts`

**Error:** Same as E1 — the CDN-hosted icon components
(`deno.land/x/tabler_icons_tsx@0.0.3`) internally import `preact/jsx-runtime`,
which fails due to the import map prefix issue.

**Root cause:** CDN imports from `deno.land/x/` that bundle their own JSX
dependency resolution break when the local import map's `preact/` prefix is
malformed for npm: URLs.

**Resolution:** Fix E1 first (the `preact/jsx-runtime` import map entry).
Alternatively, replace CDN icon imports with a local or npm-based icon package
per the guidance in AGENTS.md:

```ts
// Switch from deno.land/x CDN to npm package, e.g.:
export { IconBrandGithub } from "npm:@tabler/icons-preact";
```

---

## Summary Table

| ID | File(s)                              | Severity | Category               | Blocks `deno check`? |
| -- | ------------------------------------ | -------- | ---------------------- | -------------------- |
| E1 | All `.tsx`, `Icons.ts`               | Critical | Import map / JSX setup | Yes                  |
| E2 | `vite.config.ts`                     | High     | Wrong import style     | Yes (that file)      |
| E3 | `components/PostSummary.tsx`         | High     | Missing import alias   | Yes (that file)      |
| E4 | `components/PostList.tsx`            | Medium   | Unused imports         | Only with strict     |
| E5 | `routes/articles.tsx`, `contact.tsx` | Medium   | Fresh 1 compat usage   | Partially            |
| E6 | `components/Icons.ts`                | High     | CDN import + E1        | Yes (via E1)         |

**Recommended fix order:** E1 → E2 → E3 → E6 → E4 → E5
