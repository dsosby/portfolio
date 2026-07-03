import { HttpError, PageProps } from "fresh";
import { getPost, Post } from "@/data/posts.ts";
import { Head } from "fresh/runtime";
import { default as PostComponent } from "@/components/Post.tsx";
import Header from "@/components/Header.tsx";
import { Handlers } from "fresh/compat";

export const handler: Handlers<Post> = {
  async GET(ctx) {
    const post = await getPost(ctx.params.slug);
    if (post === null) throw new HttpError(404);
    return ctx.render(post);
  },
};

export default function PostPage({ data: post }: PageProps<Post>) {
  return (
    <>
      <Head>
        <title>{`David Sosby - ${post.title}`}</title>
      </Head>
      <Header />
      <main class="container mx-auto mt-5 px-5 md:px-0">
        <PostComponent post={post} />
      </main>
    </>
  );
}
