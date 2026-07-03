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

## E4 + E5 — `routes/articles.tsx` / `routes/posts/[slug].tsx`: `ctx.render()` type mismatch ✅ RESOLVED

**Was:** Both routes used the Fresh 1 compat `Handlers` shim. `ctx.render(data)`
was typed to accept only a `VNode`, not raw data, causing TS2345 on
`ctx.render(posts)` and `ctx.render(post)`. `articles.tsx` also had a TS6133
unused `PostComponent` import.

**Fix applied:** Rewrote both routes as async page components using
`createDefine().page()` — the idiomatic Fresh 2 data-fetching pattern. The
separate handler + `ctx.render()` call is gone; data is fetched directly in the
component body and JSX is returned inline.

```tsx
import { createDefine, HttpError } from "fresh";
const define = createDefine();

export default define.page(async (ctx) => {
  const post = await getPost(ctx.params.slug);
  if (post === null) throw new HttpError(404);
  return <PostComponent post={post} />;
});
```

---

## Summary Table

| ID   | File(s)                                   | Severity | Category                    | Status      |
|------|-------------------------------------------|----------|-----------------------------|-------------|
| E1   | All `.tsx` files                          | Critical | Import map / JSX setup      | ✅ Resolved |
| E2   | `components/Button.tsx`                   | Medium   | Narrow prop type            | Open        |
| E3   | `components/ContactForm.tsx`              | Medium   | Narrow prop types (3 files) | Open        |
| E4+5 | `routes/articles.tsx`, `posts/[slug].tsx` | High     | Fresh 1 compat / wrong API  | ✅ Resolved |

**Remaining error count:** 5 (across 2 files — `Button.tsx`, `ContactForm.tsx`)

**Recommended fix order:** E2+E3 (prop type widening on form components)
