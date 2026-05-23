import type { PostType } from './post.model';

export type NotificationType =
  | 'comment'
  | 'adoption_request'
  | 'adoption_approved'
  | 'adoption_rejected'
  | 'event_proposal';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  actorId?: string;
  actorName?: string;
  postId?: string;
  reservationId?: string;
  linkRoute: string;
  dedupeKey?: string;
}

export function routeForPostType(type: PostType): string {
  switch (type) {
    case 'lost':
    case 'found':
      return '/lost-found';
    case 'rescue':
      return '/rescue';
    case 'adoption':
      return '/adoption';
    case 'event':
      return '/events';
    default:
      return '/feed';
  }
}
