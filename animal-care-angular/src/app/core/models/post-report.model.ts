import type { PostType } from './post.model';

export type PostReportReason = 'inappropriate' | 'offensive' | 'off_topic' | 'other';

export type PostReportStatus = 'pending' | 'dismissed' | 'actioned';

export interface PostReport {
  id: string;
  postId: string;
  postType: PostType;
  postOwnerId: string;
  postOwnerName: string;
  postDescriptionSnippet: string;
  reporterId: string;
  reporterName: string;
  reason: PostReportReason;
  details?: string;
  status: PostReportStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewNote?: string;
}

export const POST_REPORT_REASON_LABELS: Record<PostReportReason, string> = {
  inappropriate: 'Inappropriate content',
  offensive: 'Offensive language',
  off_topic: 'Unrelated to animals',
  other: 'Other'
};

export function postReportDocId(postId: string, reporterId: string): string {
  return `${postId}_${reporterId}`;
}
