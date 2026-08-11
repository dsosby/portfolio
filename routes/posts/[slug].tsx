import { createDefine, HttpError } from "fresh";
import { getPost } from "@/data/posts.ts";
import { Head } from "fresh/runtime";
import { default as PostComponent } from "@/components/Post.tsx";
import Header from "@/components/Header.tsx";

const define = createDefine();

export default define.page(async (ctx) => {
  const post = await getPost(ctx.params.slug);
  if (post === null) throw new HttpError(404);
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
});
