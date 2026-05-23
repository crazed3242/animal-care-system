import type { Router } from '@angular/router';
import type { Post } from '../models/post.model';
import { isPostArchived } from '../models/post.model';
import { routeForPostType } from '../models/notification.model';

/** Reads `?postId=` from the deepest activated route. */
export function getFocusedPostId(router: Router): string | null {
  let route = router.routerState.root;
  while (route.firstChild) {
    route = route.firstChild;
  }
  return route.snapshot.queryParamMap.get('postId');
}

/**
 * Ensures the post targeted by `?postId=` appears in a list even when normal
 * filters would hide it (e.g. admin review of archived-author content).
 */
export function withFocusedPost(
  posts: Post[],
  focusedPostId: string | null,
  getPostById: (id: string) => Post | undefined
): Post[] {
  if (!focusedPostId) {
    return posts;
  }
  if (posts.some(p => p.id === focusedPostId)) {
    return posts;
  }
  const focused = getPostById(focusedPostId);
  if (!focused) {
    return posts;
  }
  return [focused, ...posts];
}

export function resolvePostViewTarget(post: Post): { path: string; postId: string } {
  if (isPostArchived(post)) {
    return { path: '/archives', postId: post.id };
  }
  return { path: routeForPostType(post.type), postId: post.id };
}
