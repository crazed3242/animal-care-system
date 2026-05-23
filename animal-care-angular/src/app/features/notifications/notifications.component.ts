import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { NotificationService } from '../../core/services/notification.service';
import { PostService } from '../../core/services/post.service';
import type { Notification, NotificationType } from '../../core/models/notification.model';
import { notificationPath } from '../../core/models/notification.model';
import { resolvePostViewTarget } from '../../core/utils/post-list-focus';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [NavbarComponent, DatePipe],
  template: `
    <app-navbar />

    <div class="notifications-page">
      <header class="page-header">
        <h1>Notifications</h1>
        <p class="page-subtitle">Updates about your posts, adoption requests, and more</p>
      </header>

      <div class="notifications-list card">
        @for (item of notificationService.sortedNotifications(); track item.id) {
          <button
            type="button"
            class="notification-item"
            [class.unread]="!item.read"
            (click)="handleNotificationClick(item)"
          >
            <span class="notification-icon" [attr.data-type]="item.type">{{ iconFor(item.type) }}</span>
            <div class="notification-content">
              <span class="notification-title">{{ item.title }}</span>
              <span class="notification-body">{{ item.body }}</span>
              <span class="notification-time">{{ item.createdAt | date:'medium' }}</span>
            </div>
          </button>
        } @empty {
          <div class="empty-state">
            <span class="empty-icon">🔔</span>
            <p>You're all caught up</p>
            <p class="hint">New comments and adoption updates will appear here</p>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .notifications-page {
      max-width: 720px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
    }

    .page-header {
      margin-bottom: 1.25rem;
    }

    .page-header h1 {
      font-size: 1.75rem;
      font-weight: 800;
      color: var(--primary-dark);
    }

    .page-subtitle {
      color: var(--text-secondary);
      margin-top: 0.25rem;
      font-size: 0.9375rem;
    }

    .notifications-list {
      overflow: hidden;
      padding: 0;
    }

    .notification-item {
      display: flex;
      gap: 1rem;
      width: 100%;
      text-align: left;
      padding: 1rem 1.25rem;
      border: none;
      border-bottom: 1px solid var(--border);
      background: white;
      transition: var(--transition);
      cursor: pointer;
      font-family: inherit;
      color: inherit;
    }

    .notification-item:last-child {
      border-bottom: none;
    }

    .notification-item:hover {
      background: var(--bg-secondary);
    }

    .notification-item.unread {
      background: #fffbeb;
    }

    .notification-item.unread:hover {
      background: var(--bg-secondary);
    }

    .notification-icon {
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius-full);
      background: var(--bg-secondary);
      font-size: 1.125rem;
    }

    .notification-content {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }

    .notification-title {
      font-weight: 700;
      color: var(--text-primary);
    }

    .notification-body {
      color: var(--text-secondary);
      font-size: 0.9375rem;
      line-height: 1.4;
    }

    .notification-time {
      font-size: 0.8125rem;
      color: var(--text-muted);
    }

    .empty-state {
      padding: 3rem 1.5rem;
      text-align: center;
    }

    .empty-icon {
      font-size: 2.5rem;
      display: block;
      margin-bottom: 0.75rem;
    }

    .empty-state p {
      color: var(--text-secondary);
      font-weight: 600;
    }

    .empty-state .hint {
      font-weight: 500;
      font-size: 0.875rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
  `]
})
export class NotificationsComponent implements OnInit {
  notificationService = inject(NotificationService);
  private router = inject(Router);
  private postService = inject(PostService);

  ngOnInit(): void {
    this.notificationService.markAllRead();
  }

  handleNotificationClick(item: Notification): void {
    const path = this.resolvePath(item);
    void this.router.navigate([path], item.postId ? { queryParams: { postId: item.postId } } : {});
  }

  private resolvePath(item: Notification): string {
    if (item.linkRoute) {
      return notificationPath(item.linkRoute);
    }
    if (item.postId) {
      const post = this.postService.getPostById(item.postId);
      if (post) return resolvePostViewTarget(post).path;
    }
    return '/feed';
  }

  iconFor(type: NotificationType): string {
    switch (type) {
      case 'comment':
        return '💬';
      case 'adoption_request':
        return '🐾';
      case 'adoption_approved':
        return '✅';
      case 'adoption_rejected':
        return '❌';
      case 'event_proposal':
        return '📅';
      case 'post_report':
        return '🚩';
      default:
        return '🔔';
    }
  }
}
