import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import type { Post, PostType } from '../models/post.model';
import type { PostReport } from '../models/post-report.model';
import { POST_REPORT_REASON_LABELS } from '../models/post-report.model';
import type { Reservation } from '../models/reservation.model';
import {
  Notification,
  NotificationType,
  routeForPostType
} from '../models/notification.model';
import { AuthService } from './auth.service';
import { getDb } from '../firebase/firebase';

const NOTIFICATIONS_COLLECTION = 'notifications';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

function sanitize<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private authService = inject(AuthService);

  private notificationsSignal = signal<Notification[]>([]);
  readonly notifications = this.notificationsSignal.asReadonly();

  readonly sortedNotifications = computed(() =>
    [...this.notificationsSignal()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  );

  private unsubscribe: Unsubscribe | null = null;

  constructor() {
    effect(() => {
      const user = this.authService.currentUser();
      this.resubscribe(user?.id ?? null);
    });
  }

  private resubscribe(userId: string | null): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.notificationsSignal.set([]);

    const db = getDb();
    if (!db || !userId) return;

    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', userId)
    );

    this.unsubscribe = onSnapshot(q, snapshot => {
      const items = snapshot.docs.map(d => d.data() as Notification);
      this.notificationsSignal.set(items);
    });
  }

  getUnreadCount(): number {
    return this.notificationsSignal().filter(n => !n.read).length;
  }

  markAllRead(): void {
    const user = this.authService.currentUser();
    if (!user) return;

    const db = getDb();
    if (!db) return;

    const unread = this.notificationsSignal().filter(
      n => n.userId === user.id && !n.read
    );
    if (unread.length === 0) return;

    const batch = writeBatch(db);
    unread.forEach(n => {
      batch.update(doc(db, NOTIFICATIONS_COLLECTION, n.id), { read: true });
    });
    batch.commit().catch(err => {
      console.error('[NotificationService] markAllRead failed', err);
    });
  }

  private create(payload: Omit<Notification, 'id' | 'read' | 'createdAt'>): void {
    const db = getDb();
    if (!db) return;

    const notification: Notification = {
      id: generateId(),
      read: false,
      createdAt: new Date().toISOString(),
      ...payload
    };

    setDoc(doc(db, NOTIFICATIONS_COLLECTION, notification.id), sanitize(notification as never)).catch(
      err => console.error('[NotificationService] create failed', err)
    );
  }

  notifyComment(params: {
    postId: string;
    postType: PostType;
    postOwnerId: string;
    commenterId: string;
    commenterName: string;
    commentId: string;
  }): void {
    if (params.postOwnerId === params.commenterId) return;

    this.create({
      userId: params.postOwnerId,
      type: 'comment',
      title: 'New comment',
      body: `${params.commenterName} commented on your post`,
      actorId: params.commenterId,
      actorName: params.commenterName,
      postId: params.postId,
      linkRoute: routeForPostType(params.postType),
      dedupeKey: `comment:${params.commentId}`
    });
  }

  notifyAdoptionRequest(reservation: Reservation): void {
    this.create({
      userId: reservation.postOwnerId,
      type: 'adoption_request',
      title: 'Adoption request',
      body: `${reservation.requesterName} requested to adopt your pet`,
      actorId: reservation.requesterId,
      actorName: reservation.requesterName,
      postId: reservation.postId,
      reservationId: reservation.id,
      linkRoute: '/adoption',
      dedupeKey: `adoption_request:${reservation.id}`
    });
  }

  notifyAdoptionDecision(
    reservation: Reservation,
    decision: 'approved' | 'rejected',
    ownerName: string
  ): void {
    const type: NotificationType =
      decision === 'approved' ? 'adoption_approved' : 'adoption_rejected';
    const title = decision === 'approved' ? 'Adoption approved' : 'Adoption declined';
    const body =
      decision === 'approved'
        ? `${ownerName} approved your adoption request`
        : `${ownerName} declined your adoption request`;

    this.create({
      userId: reservation.requesterId,
      type,
      title,
      body,
      actorId: reservation.postOwnerId,
      actorName: ownerName,
      postId: reservation.postId,
      reservationId: reservation.id,
      linkRoute: '/adoption',
      dedupeKey: `adoption_${decision}:${reservation.id}`
    });
  }

  notifyAdminsPostReport(post: Post, report: PostReport): void {
    const adminIds = this.authService.getAdminUserIds();
    const reasonLabel = POST_REPORT_REASON_LABELS[report.reason];
    const explanation = report.details?.trim();
    const body = explanation
      ? `${report.reporterName} reported a ${post.type} post (${reasonLabel}): "${explanation.length > 120 ? `${explanation.slice(0, 120)}…` : explanation}"`
      : `${report.reporterName} reported a ${post.type} post: ${reasonLabel}`;

    for (const adminId of adminIds) {
      this.create({
        userId: adminId,
        type: 'post_report',
        title: 'Post reported',
        body,
        actorId: report.reporterId,
        actorName: report.reporterName,
        postId: post.id,
        linkRoute: '/admin',
        dedupeKey: `post_report:${report.id}:${adminId}`
      });
    }
  }

  notifyAdminsEventProposal(post: Post): void {
    const adminIds = this.authService.getAdminUserIds();
    const eventLabel = post.eventName?.trim() || 'a new event';

    for (const adminId of adminIds) {
      if (adminId === post.userId) continue;

      this.create({
        userId: adminId,
        type: 'event_proposal',
        title: 'Event proposal',
        body: `${post.userName} proposed "${eventLabel}" for review`,
        actorId: post.userId,
        actorName: post.userName,
        postId: post.id,
        linkRoute: '/admin',
        dedupeKey: `event_proposal:${post.id}:${adminId}`
      });
    }
  }
}
