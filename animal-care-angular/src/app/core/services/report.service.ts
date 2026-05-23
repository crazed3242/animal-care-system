import { Injectable, computed, inject, signal } from '@angular/core';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import type { Post } from '../models/post.model';
import {
  PostReport,
  PostReportReason,
  postReportDocId
} from '../models/post-report.model';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';
import { PostService } from './post.service';
import { getDb } from '../firebase/firebase';

const POST_REPORTS_COLLECTION = 'post_reports';
const TRANSACTIONS_COLLECTION = 'transactions';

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

function snippet(text: string, max = 120): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max)}…`;
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  private authService = inject(AuthService);
  private postService = inject(PostService);
  private notificationService = inject(NotificationService);

  private reportsSignal = signal<PostReport[]>([]);
  readonly reports = this.reportsSignal.asReadonly();

  readonly pendingReports = computed(() =>
    this.reportsSignal()
      .filter(r => r.status === 'pending')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  );

  readonly pendingReportCount = computed(() => this.pendingReports().length);

  private unsubscribe: Unsubscribe | null = null;

  constructor() {
    this.subscribeToReports();
  }

  private subscribeToReports(): void {
    const db = getDb();
    if (!db) return;

    this.unsubscribe = onSnapshot(collection(db, POST_REPORTS_COLLECTION), snapshot => {
      const reports = snapshot.docs.map(d => d.data() as PostReport);
      this.reportsSignal.set(reports);
    });
  }

  hasUserReportedPost(postId: string, reporterId: string): boolean {
    const id = postReportDocId(postId, reporterId);
    const report = this.reportsSignal().find(r => r.id === id);
    return !!report && report.status === 'pending';
  }

  reportPost(
    post: Post,
    reason: PostReportReason,
    details?: string
  ): { success: boolean; error?: string } {
    const user = this.authService.currentUser();
    if (!user) return { success: false, error: 'Not logged in' };
    if (post.userId === user.id) return { success: false, error: 'You cannot report your own post' };

    if (reason === 'other' && !details?.trim()) {
      return { success: false, error: 'Please describe the issue' };
    }

    const reportId = postReportDocId(post.id, user.id);
    const existing = this.reportsSignal().find(r => r.id === reportId);
    if (existing?.status === 'pending') {
      return { success: false, error: 'You already reported this post' };
    }
    if (existing?.status === 'actioned' || existing?.status === 'dismissed') {
      return { success: false, error: 'You already submitted a report for this post' };
    }

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    const now = new Date().toISOString();
    const report: PostReport = {
      id: reportId,
      postId: post.id,
      postType: post.type,
      postOwnerId: post.userId,
      postOwnerName: post.userName,
      postDescriptionSnippet: snippet(post.description),
      reporterId: user.id,
      reporterName: user.name,
      reason,
      details: details?.trim() || undefined,
      status: 'pending',
      createdAt: now
    };

    void (async () => {
      try {
        await setDoc(doc(db, POST_REPORTS_COLLECTION, reportId), sanitize(report as never));

        const logId = generateId();
        await setDoc(doc(db, TRANSACTIONS_COLLECTION, logId), sanitize({
          id: logId,
          type: 'POST_REPORT',
          outcome: 'COMMITTED',
          actorId: user.id,
          actorName: user.name,
          message: `Reported post ${post.id} (${reason})`,
          entities: [
            { collection: POST_REPORTS_COLLECTION, docId: reportId },
            { collection: 'posts', docId: post.id }
          ],
          createdAt: now
        }));

        this.notificationService.notifyAdminsPostReport(post, report);
      } catch (err) {
        console.error('[ReportService] reportPost failed', err);
      }
    })();

    return { success: true };
  }

  async dismissReport(reportId: string, reviewNote?: string): Promise<{ success: boolean; error?: string }> {
    const user = this.authService.currentUser();
    if (!user) return { success: false, error: 'Not logged in' };
    if (user.role !== 'admin') return { success: false, error: 'Admins only' };

    const report = this.reportsSignal().find(r => r.id === reportId);
    if (!report) return { success: false, error: 'Report not found' };
    if (report.status !== 'pending') return { success: false, error: 'Report already reviewed' };

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    const now = new Date().toISOString();

    try {
      await updateDoc(doc(db, POST_REPORTS_COLLECTION, reportId), sanitize({
        status: 'dismissed',
        reviewedAt: now,
        reviewedBy: user.id,
        reviewedByName: user.name,
        reviewNote: reviewNote?.trim() || undefined
      }));

      const logId = generateId();
      await setDoc(doc(db, TRANSACTIONS_COLLECTION, logId), sanitize({
        id: logId,
        type: 'POST_REPORT_DISMISS',
        outcome: 'COMMITTED',
        actorId: user.id,
        actorName: user.name,
        message: `Dismissed report ${reportId} for post ${report.postId}`,
        entities: [{ collection: POST_REPORTS_COLLECTION, docId: reportId }],
        createdAt: now
      }));

      return { success: true };
    } catch (err) {
      console.error('[ReportService] dismissReport failed', err);
      const reason = err instanceof Error ? err.message : 'Failed to dismiss report';
      return { success: false, error: reason };
    }
  }

  async actionReportDeletePost(reportId: string): Promise<{ success: boolean; error?: string }> {
    const user = this.authService.currentUser();
    if (!user) return { success: false, error: 'Not logged in' };
    if (user.role !== 'admin') return { success: false, error: 'Admins only' };

    const report = this.reportsSignal().find(r => r.id === reportId);
    if (!report) return { success: false, error: 'Report not found' };
    if (report.status !== 'pending') return { success: false, error: 'Report already reviewed' };

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    const post = this.postService.getPostById(report.postId);
    const now = new Date().toISOString();

    if (!post) {
      await updateDoc(doc(db, POST_REPORTS_COLLECTION, reportId), sanitize({
        status: 'actioned',
        reviewedAt: now,
        reviewedBy: user.id,
        reviewedByName: user.name,
        reviewNote: 'Post no longer exists'
      }));
      return { success: true };
    }

    const deleteResult = await this.postService.deletePost(report.postId, {
      auditType: 'POST_REPORT_ACTION',
      auditMessage: `Deleted post ${report.postId} after report ${reportId} (${report.reason})`
    });

    if (!deleteResult.success) {
      return deleteResult;
    }

    try {
      await updateDoc(doc(db, POST_REPORTS_COLLECTION, reportId), sanitize({
        status: 'actioned',
        reviewedAt: now,
        reviewedBy: user.id,
        reviewedByName: user.name,
        reviewNote: 'Post removed for violating community guidelines'
      }));

      const logId = generateId();
      await setDoc(doc(db, TRANSACTIONS_COLLECTION, logId), sanitize({
        id: logId,
        type: 'POST_REPORT_ACTION',
        outcome: 'COMMITTED',
        actorId: user.id,
        actorName: user.name,
        message: `Actioned report ${reportId}: deleted post ${report.postId}`,
        entities: [
          { collection: POST_REPORTS_COLLECTION, docId: reportId },
          { collection: 'posts', docId: report.postId }
        ],
        createdAt: now
      }));

      const pendingOnSamePost = this.reportsSignal().filter(
        r => r.postId === report.postId && r.status === 'pending' && r.id !== reportId
      );
      for (const other of pendingOnSamePost) {
        await updateDoc(doc(db, POST_REPORTS_COLLECTION, other.id), sanitize({
          status: 'actioned',
          reviewedAt: now,
          reviewedBy: user.id,
          reviewedByName: user.name,
          reviewNote: 'Resolved when post was removed after another report'
        }));
      }

      return { success: true };
    } catch (err) {
      console.error('[ReportService] actionReportDeletePost failed', err);
      const reason = err instanceof Error ? err.message : 'Failed to update report';
      return { success: false, error: reason };
    }
  }

  async getReport(reportId: string): Promise<PostReport | undefined> {
    const cached = this.reportsSignal().find(r => r.id === reportId);
    if (cached) return cached;

    const db = getDb();
    if (!db) return undefined;

    const snap = await getDoc(doc(db, POST_REPORTS_COLLECTION, reportId));
    return snap.exists() ? (snap.data() as PostReport) : undefined;
  }
}
