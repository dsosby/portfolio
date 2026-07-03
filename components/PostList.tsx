import { Post } from "@/data/posts.ts";
import PostSummary from "./PostSummary.tsx";

export type PostListProps = {
  posts: Post[];
};

export default function PostList({ posts }: PostListProps) {
  return (
    <div class="w-full mx-auto">
      <ul>
        <li>
          {posts.map((post) => <PostSummary key={post.slug} post={post} />)}
        </li>
      </ul>
    </div>
  );
}
