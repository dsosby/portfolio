import { render } from "jsr:@deno/gfm";
import type { Post as PostType } from "@/data/posts.ts";

import "https://esm.sh/prismjs@1.29.0/components/prism-clojure?no-check";
import "https://esm.sh/prismjs@1.29.0/components/prism-java?no-check";
import "https://esm.sh/prismjs@1.29.0/components/prism-scheme?no-check";

export type PostProps = {
  readonly post: PostType;
};

export default function Post({ post }: PostProps) {
  const renderedPost = render(post.content);

  return (
    <article class="flex flex-col mb-5 max-w-[68rem]">
      <h1 class="text-2xl font-black">{post.title}</h1>
      <div
        class="markdown-body"
        data-color-mode="dark"
        data-dark-theme="dark"
        // deno-lint-ignore react-no-danger
        dangerouslySetInnerHTML={{ __html: renderedPost }}
      />
    </article>
  );
}
