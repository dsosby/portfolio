import { createDefine } from "fresh";
import { getPosts } from "@/data/posts.ts";
import { Head } from "fresh/runtime";
import Header from "@/components/Header.tsx";
import PostList from "@/components/PostList.tsx";

const define = createDefine();

export default define.page(async () => {
  const posts = await getPosts();
  return (
    <>
      <Head>
        <title>{`David Sosby - Articles`}</title>
      </Head>
      <Header />
      <main class="container mx-auto mt-5 px-5 md:px-0">
        <PostList posts={posts} />
      </main>
    </>
  );
});
