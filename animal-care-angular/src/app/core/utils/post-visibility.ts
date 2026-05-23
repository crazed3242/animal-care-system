import type { Post } from '../models/post.model';
import { isPostArchived } from '../models/post.model';

export interface PostViewerContext {
  viewerId?: string | null;
  isAdmin?: boolean;
  /** When set, posts by archived authors are hidden from active lists. */
  isAuthorArchived?: (userId: string) => boolean;
}

/**
 * Whether a post should appear in public lists (feed, events page, profiles).
 * Proposed and rejected events are visible only to the author and admins;
 * approved events (and legacy events without a status) are public.
 * Archived posts are never active.
 */
export function isPostVisibleToViewer(post: Post, ctx: PostViewerContext): boolean {
  if (post.type !== 'event') {
    return true;
  }

  const status = post.eventStatus ?? 'approved';
  if (status === 'approved') {
    return true;
  }

  if (ctx.isAdmin) {
    return true;
  }

  return !!ctx.viewerId && ctx.viewerId === post.userId;
}

/**
 * Active posts: not archived and visible per event moderation rules.
 */
export function isPostActive(post: Post, ctx: PostViewerContext): boolean {
  if (isPostArchived(post)) {
    return false;
  }
  if (!ctx.isAdmin && ctx.isAuthorArchived?.(post.userId)) {
    return false;
  }
  return isPostVisibleToViewer(post, ctx);
}

/**
 * Archived posts visible to the owner or admins on the archives page.
 */
export function canViewArchivedPost(post: Post, ctx: PostViewerContext): boolean {
  if (!isPostArchived(post)) {
    return false;
  }
  if (ctx.isAdmin) {
    return true;
  }
  return !!ctx.viewerId && ctx.viewerId === post.userId;
}
