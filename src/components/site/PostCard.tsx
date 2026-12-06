import Link from "next/link";
import type { MediaInfo, Post } from "@/lib/content/read";
import { Cover } from "./Cover";

export function PostCard({ post, media, feature = false }: { post: Post; media: Map<string, MediaInfo>; feature?: boolean }) {
  return (
    <Link className={feature ? "post feature" : "post"} href={`/blog/${post.slug}`}>
      <Cover media={post.coverId ? media.get(post.coverId) : undefined} />
      <div>
        <span className="meta">{post.dateLabel}</span>
        <h3>{post.title}</h3>
        <p>{post.excerpt}</p>
      </div>
    </Link>
  );
}
