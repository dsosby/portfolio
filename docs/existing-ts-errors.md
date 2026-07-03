# Existing TypeScript Errors

Collected via `deno check **/*.ts **/*.tsx` after enabling strict TypeScript
config. Errors are documented here for future resolution — **do not fix yet**.

**Status:** E1 (the JSX runtime resolution blocker) has been resolved in
`deno.json`. All 24 files now reach the type-checker. The 8 remaining errors are
real type issues.

---

## E1 — `preact/jsx-runtime` resolution failure ✅ RESOLVED

**Was:** All `.tsx` files failed to type-check because Deno's import map
implementation cannot concatenate `npm:` scheme URLs for prefix-based
resolution. The URL spec's relative-resolution algorithm doesn't treat `npm:` as
a hierarchical scheme, so resolving `"jsx-runtime"` against the prefix
`"npm:preact@10.29.1/"` fails regardless of whether a semver range is present.

**Fix applied:** Added explicit specifier entries that take priority over the
prefix mapping, bypassing URL concatenation entirely:

```json
"preact/jsx-runtime": "npm:preact@10.29.1/jsx-runtime",
"preact/jsx-dev-runtime": "npm:preact@10.29.1/jsx-dev-runtime",
"preact/": "npm:preact@10.29.1/"
```

---

## E2 — `components/Button.tsx`: `type` not in `ButtonProps` (TS2339)

**File:** `components/Button.tsx:6`

**Error:**

```
TS2339: Property 'type' does not exist on type 'ButtonProps'.
  const colors = props.type === "submit"
```

**Root cause:** `ButtonProps` is typed as
`JSX.HTMLAttributes<HTMLButtonElement>`. In Preact's type definitions this
generic interface does not surface the element-specific `type` attribute (a
`ButtonHTMLAttributes` concern in React's type hierarchy).

**Resolution:** Extend the prop type to include `type` explicitly:

```ts
export type ButtonProps = JSX.HTMLAttributes<HTMLButtonElement> & {
  type?: "button" | "submit" | "reset";
};
```

Or use Preact's `ComponentProps<"button">` if available, which maps directly to
the DOM element's attribute set.

---

## E3 — `components/ContactForm.tsx`: `name` / `type` not in `InputProps` / `TextAreaProps` / `ButtonProps` (TS2322, 4 occurrences)

**File:** `components/ContactForm.tsx:21,27,35,38`

**Errors:**

```
TS2322: Property 'name' does not exist on type 'IntrinsicAttributes & InputProps'.
TS2322: Property 'name' does not exist on type 'IntrinsicAttributes & TextAreaProps'.
TS2322: Property 'type' does not exist on type 'IntrinsicAttributes & ButtonProps'.
```

**Root cause:** Same issue as E2 — `JSX.HTMLAttributes<T>` in Preact's types
does not include element-specific attributes like `name` (a form-element
attribute) and `type` (element-specific). All three component prop types are
defined as plain `JSX.HTMLAttributes<TElement>`.

**Resolution:** Add the missing attributes to each component's prop type, or
switch to Preact's `ComponentProps<"input">` / `ComponentProps<"textarea">` /
`ComponentProps<"button">` which include the full DOM attribute sets:

```ts
// Input.tsx
export type InputProps = JSX.HTMLAttributes<HTMLInputElement> & {
  name?: string;
};

// TextArea.tsx
export type TextAreaProps = JSX.HTMLAttributes<HTMLTextAreaElement> & {
  name?: string;
};
```

The `Button.tsx` fix from E2 also covers the `type` error here.

---

## E4 — `routes/articles.tsx`: Unused import `PostComponent` (TS6133)

**File:** `routes/articles.tsx:4`

**Error:**

```
TS6133: 'PostComponent' is declared but its value is never read.
import { default as PostComponent } from "@/components/Post.tsx";
```

**Root cause:** Stale import — `Post` is rendered via `<PostList>`, not
directly.

**Resolution:** Remove the import line.

---

## E5 — `routes/articles.tsx` and `routes/posts/[slug].tsx`: `ctx.render()` type mismatch (TS2345)

**Files:** `routes/articles.tsx:12`, `routes/posts/[slug].tsx:12`

**Errors:**

```
TS2345: Argument of type 'Post[]' is not assignable to parameter of type 'VNode<any>'.
  return ctx.render(posts);

TS2345: Argument of type 'Post' is not assignable to parameter of type 'VNode<any>'.
  return ctx.render(post);
```

**Root cause:** Both routes use the Fresh 1 compat shim
(`import { Handlers } from "fresh/compat"`). The `ctx.render()` method on the
compat shim expects a `VNode` (a JSX element), but these handlers pass raw data
(`Post[]` / `Post`). In Fresh 1, `ctx.render(data)` was overloaded to accept
either; the compat shim types it as `VNode`-only.

**Resolution:** Migrate to Fresh 2 route patterns. Two options:

1. **`defineRoute`** (simple, no separate handler):
   ```ts
   import { defineRoute } from "fresh";

   export default defineRoute(async (_req, ctx) => {
     const posts = await getPosts();
     return <PostList posts={posts} />;
   });
   ```

2. **Fresh 2 `FreshContext` with `ctx.state`** (if shared handler logic is
   needed): Pass data through `ctx.state` and return a JSX element directly from
   the handler.

---

## Summary Table

| ID | File(s)                                   | Severity | Category                    | Status      |
| -- | ----------------------------------------- | -------- | --------------------------- | ----------- |
| E1 | All `.tsx` files                          | Critical | Import map / JSX setup      | ✅ Resolved |
| E2 | `components/Button.tsx`                   | Medium   | Narrow prop type            | Open        |
| E3 | `components/ContactForm.tsx`              | Medium   | Narrow prop types (3 files) | Open        |
| E4 | `routes/articles.tsx`                     | Low      | Unused import               | Open        |
| E5 | `routes/articles.tsx`, `posts/[slug].tsx` | High     | Fresh 1 compat / wrong API  | Open        |

**Remaining error count:** 8 (across 3 files)

**Recommended fix order:** E4 (trivial) → E2+E3 (prop type widening) → E5 (Fresh
2 migration)
