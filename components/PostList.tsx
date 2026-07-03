import { PageProps } from "fresh";
import { Post } from "@/data/posts.ts";
import PostSummary from "./PostSummary.tsx";
import { Handlers } from "fresh/compat";

export type PostListProps = {
  posts: Post[];
};

export default function PostList({ posts }: PostListProps) {
  return (
    <div class="w-full mx-auto">
      <ul>
        <li>
          {posts.map((post) => <PostSummary post={post} />)}
        </li>
      </ul>
    </div>
  );
}
