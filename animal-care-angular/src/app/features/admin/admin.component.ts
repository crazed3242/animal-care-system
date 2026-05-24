import { Component, HostListener, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { CommentService } from '../../core/services/comment.service';
import { TransactionService } from '../../core/services/transaction.service';
import { ReportService } from '../../core/services/report.service';
import { POST_REPORT_REASON_LABELS } from '../../core/models/post-report.model';
import { AdminPostDetailComponent } from './admin-post-detail/admin-post-detail.component';
import { AdminStatIconComponent, type AdminStatIconName } from './admin-stat-icon/admin-stat-icon.component';
import { Post, PostType, ReservationStatus, getPostImageUrls, isPostArchived } from '../../core/models/post.model';
import type { PostReport } from '../../core/models/post-report.model';
import { Reservation } from '../../core/models/reservation.model';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

interface OverviewStatItem {
  label: string;
  value: number;
  icon: AdminStatIconName;
  accentClass: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, AdminPostDetailComponent, AdminStatIconComponent],
  template: `
    <div class="admin-page">
      <div class="admin-sidebar">
        <div class="admin-brand">
          <span class="brand-icon">🐾</span>
          <span class="brand-text">AnimalCare</span>
        </div>
        <div class="admin-role-badge">Admin Dashboard</div>
        <nav class="admin-nav">
          <button class="admin-nav-btn" [class.active]="activeTab() === 'overview'" (click)="activeTab.set('overview')">
            Overview
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'posts'" (click)="activeTab.set('posts')">
            All Posts
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'archives'" (click)="activeTab.set('archives')">
            Archives
            @if (archivedCount() > 0) {
              <span class="nav-badge">{{ archivedCount() }}</span>
            }
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'comments'" (click)="activeTab.set('comments')">
            Comments
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'users'" (click)="activeTab.set('users')">
            Users
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'reservations'" (click)="activeTab.set('reservations')">
            Adoption
            @if (pendingAdoptionRequestCount() > 0) {
              <span class="nav-badge">{{ pendingAdoptionRequestCount() }}</span>
            }
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'events'" (click)="activeTab.set('events')">
            Events
            @if (pendingEventCount() > 0) {
              <span class="nav-badge">{{ pendingEventCount() }}</span>
            }
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'reports'" (click)="activeTab.set('reports')">
            Reports
            @if (reportService.pendingReportCount() > 0) {
              <span class="nav-badge">{{ reportService.pendingReportCount() }}</span>
            }
          </button>
          <button class="admin-nav-btn" [class.active]="activeTab() === 'transactions'" (click)="activeTab.set('transactions')">
            Transactions
          </button>
        </nav>
        <button class="btn btn-outline btn-sm btn-block" (click)="logout()" style="margin-top: auto;">Logout</button>
      </div>

      <main class="admin-main">
        @if (activeTab() === 'overview') {
          <div class="overview-section">
            <header class="overview-header">
              <div class="overview-header-text">
                <h1>Dashboard Overview</h1>
                <p class="overview-subtitle">Monitor community activity and moderation at a glance.</p>
              </div>
              <p class="overview-date" aria-label="Today's date">{{ overviewDateLabel() }}</p>
            </header>

            @if (attentionItems().length > 0) {
              <section class="overview-attention" aria-label="Needs attention">
                <h2 class="overview-section-title">Needs attention</h2>
                <div class="attention-grid">
                  @for (item of attentionItems(); track item.tab) {
                    <button
                      type="button"
                      class="attention-card card"
                      [class.attention-card-urgent]="item.urgent"
                      (click)="goToTab(item.tab)"
                    >
                      <span class="attention-count">{{ item.count }}</span>
                      <span class="attention-label">{{ item.label }}</span>
                      <span class="attention-cta">Review</span>
                    </button>
                  }
                </div>
              </section>
            }

            <section class="overview-metrics" aria-label="Key metrics">
              <div class="overview-metrics-grid">
                <div class="metric-hero card">
                  <div class="metric-hero-body">
                    <span class="metric-hero-label">Total active posts</span>
                    <span class="metric-hero-value">{{ activePostCount() }}</span>
                    <span class="metric-hero-meta">
                      {{ resolvedCount() }} resolved · {{ archivedCount() }} archived
                    </span>
                  </div>
                  <div class="metric-hero-icon">
                    <app-admin-stat-icon [statName]="'overview'" size="lg" />
                  </div>
                </div>

                <div class="stats-grid stats-grid-all">
                  @for (stat of allOverviewStats(); track stat.label) {
                    <div class="stat-card card" [class]="stat.accentClass">
                      <div class="stat-icon">
                        <app-admin-stat-icon [statName]="stat.icon" />
                      </div>
                      <div class="stat-value">{{ stat.value }}</div>
                      <div class="stat-label">{{ stat.label }}</div>
                    </div>
                  }
                </div>
              </div>
            </section>

            <div class="overview-body">
              <section class="overview-recent card" aria-label="Recent posts">
                <div class="overview-panel-header">
                  <h2 class="overview-panel-title">Recent Posts</h2>
                  <button type="button" class="btn btn-outline btn-sm" (click)="goToTab('posts')">
                    View all posts
                  </button>
                </div>
                <div class="recent-list">
                  @for (post of recentPosts(); track post.id) {
                    <article class="recent-item" [class.recent-item-resolved]="post.resolved">
                      <div class="recent-item-accent" [attr.data-type]="post.type" aria-hidden="true"></div>
                      <div class="recent-item-main">
                        <div class="recent-item-top">
                          <span class="badge badge-{{ post.type }}">{{ post.type }}</span>
                          @if (post.resolved) {
                            <span class="badge badge-resolved">Resolved</span>
                          }
                          <time class="recent-item-time" [attr.datetime]="post.createdAt">
                            {{ post.createdAt | date:'short' }}
                          </time>
                        </div>
                        <p class="recent-item-desc">{{ recentPostTitle(post) }}</p>
                        <p class="recent-item-meta">
                          <span>{{ post.location }}</span>
                          <span>by {{ post.userName }}</span>
                        </p>
                      </div>
                    </article>
                  } @empty {
                    <p class="no-data no-data-compact">No posts yet</p>
                  }
                </div>
              </section>

              <aside class="overview-sidebar">
                <section class="overview-breakdown card" aria-label="Posts by type">
                  <h2 class="overview-panel-title">Posts by type</h2>
                  <div class="breakdown-list">
                    @for (row of postTypeBreakdown(); track row.type) {
                      <div class="breakdown-row">
                        <div class="breakdown-row-header">
                          <span class="badge badge-{{ row.type }}">{{ row.type }}</span>
                          <span class="breakdown-count">{{ row.count }}</span>
                        </div>
                        <div class="breakdown-bar-track" role="presentation">
                          <div
                            class="breakdown-bar-fill breakdown-fill-{{ row.type }}"
                            [style.width.%]="row.percent"
                          ></div>
                        </div>
                      </div>
                    }
                  </div>
                </section>

                <section class="overview-quick card" aria-label="Quick actions">
                  <h2 class="overview-panel-title">Quick actions</h2>
                  <div class="quick-actions">
                    <button type="button" class="quick-action-btn" (click)="goToTab('reports')">
                      <span class="quick-action-label">Review reports</span>
                      @if (reportService.pendingReportCount() > 0) {
                        <span class="quick-action-badge">{{ reportService.pendingReportCount() }}</span>
                      }
                    </button>
                    <button type="button" class="quick-action-btn" (click)="goToTab('events')">
                      <span class="quick-action-label">Moderate events</span>
                      @if (pendingEventCount() > 0) {
                        <span class="quick-action-badge">{{ pendingEventCount() }}</span>
                      }
                    </button>
                    <button type="button" class="quick-action-btn" (click)="goToTab('reservations')">
                      <span class="quick-action-label">Adoption requests</span>
                      @if (pendingAdoptionRequestCount() > 0) {
                        <span class="quick-action-badge">{{ pendingAdoptionRequestCount() }}</span>
                      }
                    </button>
                    <button type="button" class="quick-action-btn" (click)="goToTab('archives')">
                      <span class="quick-action-label">Archived posts</span>
                      @if (archivedCount() > 0) {
                        <span class="quick-action-badge">{{ archivedCount() }}</span>
                      }
                    </button>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        }

        @if (activeTab() === 'posts') {
          <div class="posts-section">
            <h1>All Posts</h1>
            <div class="admin-posts-toolbar">
              <div class="admin-search-bar">
                <label class="sr-only" for="admin-post-search">Search posts</label>
                <input
                  id="admin-post-search"
                  class="input-field admin-search-input"
                  type="search"
                  placeholder="Search by description, location, author, breed, event name, or post ID..."
                  [value]="postSearchQuery()"
                  (input)="onPostSearchInput($event)"
                  autocomplete="off"
                />
                @if (postSearchQuery()) {
                  <button
                    type="button"
                    class="btn btn-outline btn-sm admin-search-clear"
                    (click)="clearPostSearch()"
                    aria-label="Clear search"
                  >
                    Clear
                  </button>
                }
              </div>
              @if (postSearchQuery() || postFilter() !== 'all') {
                <p class="admin-posts-result-count" aria-live="polite">
                  Showing {{ filteredAdminPosts().length }} of {{ postService.posts().length }} posts
                </p>
              }
            </div>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'all'" [class.btn-outline]="postFilter() !== 'all'" (click)="postFilter.set('all')">All</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'lost'" [class.btn-outline]="postFilter() !== 'lost'" (click)="postFilter.set('lost')">Lost</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'found'" [class.btn-outline]="postFilter() !== 'found'" (click)="postFilter.set('found')">Found</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'rescue'" [class.btn-outline]="postFilter() !== 'rescue'" (click)="postFilter.set('rescue')">Rescue</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'adoption'" [class.btn-outline]="postFilter() !== 'adoption'" (click)="postFilter.set('adoption')">Adoption</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'adoption-seeking'" [class.btn-outline]="postFilter() !== 'adoption-seeking'" (click)="postFilter.set('adoption-seeking')">Looking</button>
              <button class="btn btn-sm" [class.btn-primary]="postFilter() === 'event'" [class.btn-outline]="postFilter() !== 'event'" (click)="postFilter.set('event')">Event</button>
            </div>
            <div class="admin-posts-list">
              @for (post of filteredAdminPosts(); track post.id) {
                <div class="admin-event-card card">
                  <div class="admin-post-item admin-event-summary-row">
                    @if (postImages(post).length) {
                      <div class="admin-post-image">
                        <img [src]="postImages(post)[0]" [alt]="post.description" />
                        @if (postImages(post).length > 1) {
                          <span class="admin-image-count">+{{ postImages(post).length - 1 }}</span>
                        }
                      </div>
                    }
                    <div class="admin-post-content">
                      <div class="admin-post-header">
                        <span class="badge badge-{{ post.type }}">{{ post.type }}</span>
                        @if (isPostArchived(post)) {
                          <span class="badge badge-archived">Archived</span>
                        }
                        @if (post.resolved) {
                          <span class="badge badge-resolved">Resolved</span>
                        }
                        @if (post.urgencyLevel) {
                          <span class="badge badge-urgency-{{ post.urgencyLevel }}">{{ post.urgencyLevel }}</span>
                        }
                        @if (post.type === 'event' && post.eventStatus === 'proposed') {
                          <span class="badge badge-event-proposed">Pending</span>
                        }
                        @if (post.type === 'event' && post.eventStatus === 'approved') {
                          <span class="badge badge-event-approved">Approved</span>
                        }
                        @if (post.type === 'event' && post.eventStatus === 'rejected') {
                          <span class="badge badge-event-rejected">Rejected</span>
                        }
                        @if (post.type === 'adoption' && post.reservationStatus === 'reserved') {
                          <span class="badge badge-status-pending">Reserved</span>
                        }
                        @if (post.type === 'adoption' && post.reservationStatus === 'adopted') {
                          <span class="badge badge-status-approved">Adopted</span>
                        }
                      </div>
                      <p class="admin-post-desc admin-event-title-line">
                        @if (post.type === 'event' && post.eventName) {
                          <strong>{{ post.eventName }}</strong>
                        } @else {
                          {{ post.description }}
                        }
                      </p>
                      <div class="admin-post-meta">
                        <span>{{ post.location }}</span>
                        <span>{{ post.userName }}</span>
                        <span>{{ post.createdAt | date:'short' }}</span>
                      </div>
                    </div>
                    <div class="admin-post-actions">
                      @if (!isPostArchived(post) && !post.resolved) {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="resolvePost(post.id)">Resolve</button>
                      }
                      @if (!isPostArchived(post)) {
                        <button type="button" class="btn btn-outline btn-sm" (click)="archivePost(post.id)">Archive</button>
                      }
                      <button type="button" class="btn btn-danger btn-sm" (click)="deletePost(post.id)">Delete permanently</button>
                    </div>
                  </div>

                  <details class="event-proposal-details">
                    <summary class="event-proposal-summary">View full post details</summary>
                    <div class="event-proposal-body">
                      <div class="event-detail-grid">
                        <div class="event-detail-item">
                          <span class="event-detail-label">Type</span>
                          <span class="event-detail-value">{{ post.type }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Status</span>
                          <span class="event-detail-value">
                            @if (post.type === 'event' && post.eventStatus) { {{ post.eventStatus }} }
                            @else if (post.resolved) { Resolved }
                            @else { Active }
                          </span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Location</span>
                          <span class="event-detail-value">{{ post.location }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Date</span>
                          <span class="event-detail-value">{{ post.date | date:'mediumDate' }}</span>
                        </div>
                        @if (post.eventEndDate) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">End date</span>
                            <span class="event-detail-value">{{ post.eventEndDate | date:'mediumDate' }}</span>
                          </div>
                        }
                        <div class="event-detail-item">
                          <span class="event-detail-label">Contact</span>
                          <span class="event-detail-value">{{ post.contactInfo }}</span>
                        </div>
                        @if (post.urgencyLevel) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Urgency</span>
                            <span class="event-detail-value">{{ post.urgencyLevel }}</span>
                          </div>
                        }
                        @if (post.breed) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Breed</span>
                            <span class="event-detail-value">{{ post.breed }}</span>
                          </div>
                        }
                        @if (post.age) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Age</span>
                            <span class="event-detail-value">{{ post.age }}</span>
                          </div>
                        }
                        @if (post.healthCondition) {
                          <div class="event-detail-item event-detail-wide">
                            <span class="event-detail-label">Health condition</span>
                            <span class="event-detail-value">{{ post.healthCondition }}</span>
                          </div>
                        }
                        @if (post.adoptionRequirements) {
                          <div class="event-detail-item event-detail-wide">
                            <span class="event-detail-label">Adoption requirements</span>
                            <span class="event-detail-value">{{ post.adoptionRequirements }}</span>
                          </div>
                        }
                        @if (post.type === 'event' && post.eventCategory) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Event category</span>
                            <span class="event-detail-value">{{ formatEventCategory(post.eventCategory) }}</span>
                          </div>
                        }
                        @if (post.organizerName) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Organizer</span>
                            <span class="event-detail-value">{{ post.organizerName }}</span>
                          </div>
                        }
                        @if (post.expectedAttendees) {
                          <div class="event-detail-item">
                            <span class="event-detail-label">Expected attendees</span>
                            <span class="event-detail-value">{{ post.expectedAttendees }}</span>
                          </div>
                        }
                        <div class="event-detail-item">
                          <span class="event-detail-label">Posted by</span>
                          <span class="event-detail-value">
                            <a [routerLink]="['/profile', post.userId]" class="event-profile-link">{{ post.userName }}</a>
                          </span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Created</span>
                          <span class="event-detail-value">{{ post.createdAt | date:'medium' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Last updated</span>
                          <span class="event-detail-value">{{ post.updatedAt | date:'medium' }}</span>
                        </div>
                        <div class="event-detail-item event-detail-wide">
                          <span class="event-detail-label">Post ID</span>
                          <span class="event-detail-value event-detail-mono">{{ post.id }}</span>
                        </div>
                      </div>
                      <div class="event-description-block">
                        <span class="event-detail-label">Full description</span>
                        <p class="event-description-text">{{ post.description }}</p>
                      </div>
                      @if (postImages(post).length) {
                        <div class="event-image-preview">
                          <span class="event-detail-label">Attached images ({{ postImages(post).length }})</span>
                          <div class="event-image-gallery">
                            @for (url of postImages(post); track url) {
                              <a [href]="url" target="_blank" rel="noopener noreferrer" class="event-image-link">
                                <img [src]="url" [alt]="post.description" />
                              </a>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  </details>
                </div>
              } @empty {
                <p class="no-data">
                  @if (postSearchQuery() || postFilter() !== 'all') {
                    No posts match your search or filter. Try different keywords or clear the filters.
                  } @else {
                    No posts yet
                  }
                </p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'archives') {
          <div class="posts-section">
            <h1>Archived Posts</h1>
            <p class="admin-section-desc">Posts hidden from community feeds. Restore or permanently delete.</p>
            <div class="admin-posts-list">
              @for (post of filteredArchivedPosts(); track post.id) {
                <div class="admin-event-card card">
                  <div class="admin-post-item admin-event-summary-row">
                    <div class="admin-post-content">
                      <div class="admin-post-header">
                        <span class="badge badge-{{ post.type }}">{{ post.type }}</span>
                        <span class="badge badge-archived">Archived</span>
                        @if (post.type === 'event' && post.eventStatus === 'proposed') {
                          <span class="badge badge-event-proposed">Pending approval</span>
                        }
                      </div>
                      <p class="admin-post-desc">{{ post.description }}</p>
                      <div class="admin-post-meta">
                        <span>{{ post.userName }}</span>
                        @if (post.archivedAt) {
                          <span>Archived {{ post.archivedAt | date:'short' }}</span>
                        }
                      </div>
                    </div>
                    <div class="admin-post-actions">
                      <button type="button" class="btn btn-primary btn-sm" (click)="restorePost(post.id)">Restore</button>
                      <button type="button" class="btn btn-danger btn-sm" (click)="deletePost(post.id)">Delete permanently</button>
                    </div>
                  </div>
                </div>
              } @empty {
                <p class="no-data">No archived posts</p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'comments') {
          <div class="comments-section">
            <h1>All Comments</h1>
            <div class="admin-comments-list">
              @for (comment of allComments(); track comment.id) {
                <div class="admin-comment-item card">
                  <div class="admin-comment-avatar">
                    <img [src]="comment.userAvatarUrl" [alt]="comment.userName" />
                  </div>
                  <div class="admin-comment-content">
                    <div class="admin-comment-header">
                      <strong>{{ comment.userName }}</strong>
                      <span class="admin-comment-time">{{ comment.createdAt | date:'short' }}</span>
                    </div>
                    <p>{{ comment.content }}</p>
                    <span class="admin-comment-post">On post: {{ getPostDescription(comment.postId) }}</span>
                  </div>
                  <button class="btn btn-danger btn-sm" (click)="deleteComment(comment.id)">Delete</button>
                </div>
              } @empty {
                <p class="no-data">No comments yet</p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'users') {
          <div class="users-section">
            <h1>Registered Users</h1>
            <div class="admin-filters" style="margin-bottom: 1rem;">
              <button class="btn btn-sm" [class.btn-primary]="userListFilter() === 'active'" [class.btn-outline]="userListFilter() !== 'active'" (click)="userListFilter.set('active')">
                Active ({{ allUsers().length }})
              </button>
              <button class="btn btn-sm" [class.btn-primary]="userListFilter() === 'archived'" [class.btn-outline]="userListFilter() !== 'archived'" (click)="userListFilter.set('archived')">
                Archived ({{ archivedUsers().length }})
              </button>
            </div>
            <div class="admin-users-list">
              @for (user of displayedUsers(); track user.id) {
                <div class="admin-event-card card">
                  <div class="admin-user-item admin-event-summary-row">
                    <div class="admin-user-avatar">
                      <img [src]="user.avatarUrl" [alt]="user.name" />
                    </div>
                    <div class="admin-user-content">
                      <strong>{{ user.name }}</strong>
                      @if (user.archived) {
                        <span class="badge badge-archived">Archived</span>
                      }
                      <span class="admin-user-email">{{ user.email }}</span>
                      <span class="admin-user-meta">
                        {{ user.postCount }} posts · Joined {{ user.createdAt | date:'mediumDate' }}
                        @if (user.archivedAt) {
                          · Archived {{ user.archivedAt | date:'short' }}
                        }
                      </span>
                    </div>
                    <div class="admin-user-actions">
                      <button
                        type="button"
                        class="btn btn-outline btn-sm"
                        [attr.aria-expanded]="expandedUserId() === user.id"
                        (click)="openUserDetails(user.id)"
                      >
                        View profile
                      </button>
                      @if (!user.archived) {
                        <button type="button" class="btn btn-outline btn-sm" (click)="archiveUser(user.id)">Archive</button>
                      } @else {
                        <button type="button" class="btn btn-primary btn-sm" (click)="restoreUser(user.id)">Restore</button>
                      }
                    </div>
                  </div>

                  <details
                    class="event-proposal-details"
                    [open]="expandedUserId() === user.id"
                    (toggle)="onUserDetailsToggle($event, user.id)"
                  >
                    <summary class="event-proposal-summary">View full member details</summary>
                    <div class="event-proposal-body">
                      <div class="event-detail-grid">
                        <div class="event-detail-item">
                          <span class="event-detail-label">Display name</span>
                          <span class="event-detail-value">{{ user.name }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Email</span>
                          <span class="event-detail-value">{{ user.email }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Role</span>
                          <span class="event-detail-value">{{ user.role }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Joined</span>
                          <span class="event-detail-value">{{ user.createdAt | date:'medium' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Member for</span>
                          <span class="event-detail-value">{{ memberForLabel(user.createdAt) }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Total posts</span>
                          <span class="event-detail-value">{{ user.postCount }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Comments written</span>
                          <span class="event-detail-value">{{ userCommentCount(user.id) }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Adoption requests sent</span>
                          <span class="event-detail-value">{{ userReservationCount(user.id) }}</span>
                        </div>
                        <div class="event-detail-item event-detail-wide">
                          <span class="event-detail-label">User ID</span>
                          <span class="event-detail-value event-detail-mono">{{ user.id }}</span>
                        </div>
                      </div>

                      <div class="event-description-block">
                        <span class="event-detail-label">Posts by type</span>
                        <div class="user-type-breakdown">
                          <span class="badge badge-lost">Lost {{ userPostCountByType(user.id, 'lost') }}</span>
                          <span class="badge badge-found">Found {{ userPostCountByType(user.id, 'found') }}</span>
                          <span class="badge badge-rescue">Rescue {{ userPostCountByType(user.id, 'rescue') }}</span>
                          <span class="badge badge-adoption">Adoption {{ userPostCountByType(user.id, 'adoption') }}</span>
                          <span class="badge badge-adoption-seeking">Looking {{ userPostCountByType(user.id, 'adoption-seeking') }}</span>
                          <span class="badge badge-event">Events {{ userPostCountByType(user.id, 'event') }}</span>
                        </div>
                      </div>

                      @if (userRecentPosts(user.id).length > 0) {
                        <div class="event-description-block">
                          <span class="event-detail-label">Recent posts</span>
                          <ul class="user-recent-posts">
                            @for (p of userRecentPosts(user.id); track p.id) {
                              <li>
                                <span class="badge badge-{{ p.type }}">{{ p.type }}</span>
                                <span class="user-recent-desc">{{ p.type === 'event' && p.eventName ? p.eventName : p.description }}</span>
                                <span class="user-recent-time">{{ p.createdAt | date:'short' }}</span>
                              </li>
                            }
                          </ul>
                        </div>
                      }
                    </div>
                  </details>
                </div>
              } @empty {
                <p class="no-data">
                  @if (userListFilter() === 'archived') {
                    No archived users
                  } @else {
                    No users registered yet
                  }
                </p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'reservations') {
          <div class="reservations-section">
            <h1>Adoption</h1>
            <p class="section-hint">
              <strong>Listings</strong> are adoption posts in the feed.
              <strong>Requests</strong> are created when someone clicks “Submit adoption request” on a listing (not when they only send a Message).
              Listing owners approve or reject on their post; you can oversee or decide here if needed.
            </p>

            <h2 class="adoption-subheading">Adoption listings ({{ adoptionListings().length }})</h2>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="adoptionListingFilter() === 'all'" [class.btn-outline]="adoptionListingFilter() !== 'all'" (click)="adoptionListingFilter.set('all')">All</button>
              <button class="btn btn-sm" [class.btn-primary]="adoptionListingFilter() === 'available'" [class.btn-outline]="adoptionListingFilter() !== 'available'" (click)="adoptionListingFilter.set('available')">Available</button>
              <button class="btn btn-sm" [class.btn-primary]="adoptionListingFilter() === 'reserved'" [class.btn-outline]="adoptionListingFilter() !== 'reserved'" (click)="adoptionListingFilter.set('reserved')">Request pending</button>
              <button class="btn btn-sm" [class.btn-primary]="adoptionListingFilter() === 'adopted'" [class.btn-outline]="adoptionListingFilter() !== 'adopted'" (click)="adoptionListingFilter.set('adopted')">Adopted</button>
            </div>
            <div class="admin-adoption-listings">
              @for (post of filteredAdoptionListings(); track post.id) {
                <div class="admin-adoption-listing card">
                  @if (postImages(post).length) {
                    <div class="admin-post-image admin-adoption-thumb">
                      <img [src]="postImages(post)[0]" [alt]="post.description" />
                    </div>
                  }
                  <div class="admin-adoption-listing-body">
                    <div class="admin-post-header">
                      <span class="badge badge-adoption">adoption</span>
                      <span class="badge badge-listing-{{ adoptionListingStatus(post) }}">{{ adoptionListingStatusLabel(post) }}</span>
                      @if (post.resolved) {
                        <span class="badge badge-resolved">Closed</span>
                      }
                    </div>
                    <p class="admin-post-desc">{{ post.description }}</p>
                    <div class="admin-post-meta">
                      <span>{{ post.breed || '—' }} · {{ post.age || '—' }}</span>
                      <span>{{ post.location }}</span>
                      <span>by {{ post.userName }}</span>
                      <span>{{ post.createdAt | date:'short' }}</span>
                    </div>
                    @if (pendingRequestsForPost(post.id).length > 0) {
                      <span class="listing-request-count">{{ pendingRequestsForPost(post.id).length }} pending request(s)</span>
                    }
                  </div>
                </div>
              } @empty {
                <p class="no-data">No adoption listings yet. Users create them via Post for Adoption.</p>
              }
            </div>

            <h2 class="adoption-subheading">Adoption requests ({{ transactionService.reservations().length }})</h2>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="reservationFilter() === 'all'" [class.btn-outline]="reservationFilter() !== 'all'" (click)="reservationFilter.set('all')">All</button>
              <button class="btn btn-sm" [class.btn-primary]="reservationFilter() === 'pending'" [class.btn-outline]="reservationFilter() !== 'pending'" (click)="reservationFilter.set('pending')">Pending</button>
              <button class="btn btn-sm" [class.btn-primary]="reservationFilter() === 'approved'" [class.btn-outline]="reservationFilter() !== 'approved'" (click)="reservationFilter.set('approved')">Approved</button>
              <button class="btn btn-sm" [class.btn-primary]="reservationFilter() === 'rejected'" [class.btn-outline]="reservationFilter() !== 'rejected'" (click)="reservationFilter.set('rejected')">Rejected</button>
              <button class="btn btn-sm" [class.btn-primary]="reservationFilter() === 'cancelled'" [class.btn-outline]="reservationFilter() !== 'cancelled'" (click)="reservationFilter.set('cancelled')">Cancelled</button>
            </div>
            <div class="admin-reservations-list">
              @for (r of filteredReservations(); track r.id) {
                <div class="admin-reservation-item card">
                  <div class="reservation-status">
                    <span class="badge badge-status-{{ r.status }}">{{ r.status }}</span>
                  </div>
                  <div class="reservation-body">
                    <div class="reservation-line">
                      <strong>{{ r.requesterName }}</strong>
                      <span class="muted">wants to adopt from</span>
                      <strong>{{ r.postOwnerName }}</strong>
                    </div>
                    <p class="reservation-msg">"{{ r.message }}"</p>
                    <span class="reservation-meta">Listing: {{ r.postDescription }}</span>
                    <span class="reservation-meta">Submitted {{ r.createdAt | date:'short' }}@if (r.decidedAt) { <span> · Decided {{ r.decidedAt | date:'short' }}</span> }</span>
                  </div>
                  @if (r.status === 'pending') {
                    <div class="reservation-admin-actions">
                      <button type="button" class="btn btn-secondary btn-sm" (click)="approveAdoptionRequest(r.id)">Approve</button>
                      <button type="button" class="btn btn-outline btn-sm" (click)="rejectAdoptionRequest(r.id)">Reject</button>
                    </div>
                  }
                </div>
              } @empty {
                <p class="no-data">No formal adoption requests yet. They appear when someone uses “Submit adoption request” on a listing—not from Message chats alone.</p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'events') {
          <div class="events-section">
            <h1>Event Proposals</h1>
            <p class="section-hint">Community-submitted events awaiting moderation. Approving an event marks it as official; rejecting it hides it from the public feed.</p>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="eventFilter() === 'proposed'" [class.btn-outline]="eventFilter() !== 'proposed'" (click)="eventFilter.set('proposed')">Pending ({{ pendingEventCount() }})</button>
              <button class="btn btn-sm" [class.btn-primary]="eventFilter() === 'approved'" [class.btn-outline]="eventFilter() !== 'approved'" (click)="eventFilter.set('approved')">Approved</button>
              <button class="btn btn-sm" [class.btn-primary]="eventFilter() === 'rejected'" [class.btn-outline]="eventFilter() !== 'rejected'" (click)="eventFilter.set('rejected')">Rejected</button>
              <button class="btn btn-sm" [class.btn-primary]="eventFilter() === 'all'" [class.btn-outline]="eventFilter() !== 'all'" (click)="eventFilter.set('all')">All</button>
            </div>
            <div class="admin-posts-list">
              @for (post of filteredEvents(); track post.id) {
                <div class="admin-event-card card">
                  <div class="admin-post-item admin-event-summary-row">
                    @if (postImages(post).length) {
                      <div class="admin-post-image">
                        <img [src]="postImages(post)[0]" [alt]="post.eventName || post.description" />
                        @if (postImages(post).length > 1) {
                          <span class="admin-image-count">+{{ postImages(post).length - 1 }}</span>
                        }
                      </div>
                    }
                    <div class="admin-post-content">
                      <div class="admin-post-header">
                        <span class="badge badge-event">event</span>
                        @if (post.eventCategory) {
                          <span class="badge badge-event-cat">{{ formatEventCategory(post.eventCategory) }}</span>
                        }
                        @if (post.eventStatus === 'proposed') {
                          <span class="badge badge-event-proposed">Pending</span>
                        } @else if (post.eventStatus === 'approved') {
                          <span class="badge badge-event-approved">Approved</span>
                        } @else if (post.eventStatus === 'rejected') {
                          <span class="badge badge-event-rejected">Rejected</span>
                        }
                      </div>
                      <p class="admin-post-desc admin-event-title-line"><strong>{{ post.eventName }}</strong></p>
                      <div class="admin-post-meta">
                        <span>{{ post.location }}</span>
                        <span>{{ post.date | date:'mediumDate' }}@if (post.eventEndDate) { → {{ post.eventEndDate | date:'mediumDate' }} }</span>
                        <span>{{ post.organizerName || post.userName }}</span>
                      </div>
                    </div>
                    <div class="admin-post-actions">
                      @if (post.eventStatus === 'proposed') {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="approveEvent(post.id)">Approve</button>
                        <button type="button" class="btn btn-danger btn-sm" (click)="rejectEvent(post.id)">Reject</button>
                      } @else if (post.eventStatus === 'rejected') {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="approveEvent(post.id)">Re-approve</button>
                      } @else if (post.eventStatus === 'approved') {
                        <button type="button" class="btn btn-outline btn-sm" (click)="rejectEvent(post.id)">Revoke</button>
                      }
                      <button type="button" class="btn btn-outline btn-sm" (click)="archivePost(post.id)">Archive</button>
                      <button type="button" class="btn btn-danger btn-sm" (click)="deletePost(post.id)">Delete permanently</button>
                    </div>
                  </div>

                  <details class="event-proposal-details" [attr.open]="post.eventStatus === 'proposed' ? '' : null">
                    <summary class="event-proposal-summary">View full proposal details</summary>
                    <div class="event-proposal-body">
                      <div class="event-detail-grid">
                        <div class="event-detail-item">
                          <span class="event-detail-label">Category</span>
                          <span class="event-detail-value">{{ post.eventCategory ? formatEventCategory(post.eventCategory) : '—' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Venue</span>
                          <span class="event-detail-value">{{ post.location }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Starts</span>
                          <span class="event-detail-value">{{ post.date | date:'mediumDate' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Ends</span>
                          <span class="event-detail-value">{{ post.eventEndDate ? (post.eventEndDate | date:'mediumDate') : '—' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Contact</span>
                          <span class="event-detail-value">{{ post.contactInfo }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Expected attendees</span>
                          <span class="event-detail-value">{{ post.expectedAttendees || '—' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Organizer (listed)</span>
                          <span class="event-detail-value">{{ post.organizerName || '—' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Submitted by (account)</span>
                          <span class="event-detail-value">
                            <a [routerLink]="['/profile', post.userId]" class="event-profile-link">{{ post.userName }}</a>
                          </span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Submitted</span>
                          <span class="event-detail-value">{{ post.createdAt | date:'medium' }}</span>
                        </div>
                        <div class="event-detail-item">
                          <span class="event-detail-label">Last updated</span>
                          <span class="event-detail-value">{{ post.updatedAt | date:'medium' }}</span>
                        </div>
                        <div class="event-detail-item event-detail-wide">
                          <span class="event-detail-label">Post ID</span>
                          <span class="event-detail-value event-detail-mono">{{ post.id }}</span>
                        </div>
                      </div>
                      @if (post.eventDecidedBy) {
                        <p class="event-moderation-note">
                          Moderation: {{ post.eventStatus === 'approved' ? 'Approved' : 'Rejected' }} by {{ post.eventDecidedBy }}
                          @if (post.eventDecidedAt) { on {{ post.eventDecidedAt | date:'medium' }} }
                        </p>
                      }
                      <div class="event-description-block">
                        <span class="event-detail-label">Full description</span>
                        <p class="event-description-text">{{ post.description }}</p>
                      </div>
                      @if (postImages(post).length) {
                        <div class="event-image-preview">
                          <span class="event-detail-label">Attached images ({{ postImages(post).length }})</span>
                          <div class="event-image-gallery">
                            @for (url of postImages(post); track url) {
                              <a [href]="url" target="_blank" rel="noopener noreferrer" class="event-image-link">
                                <img [src]="url" [alt]="post.eventName || 'Event image'" />
                              </a>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  </details>
                </div>
              } @empty {
                <p class="no-data">No events match this filter</p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'reports') {
          <div class="reports-section">
            <h1>Post Reports</h1>
            <p class="section-hint">
              Community reports for inappropriate, offensive, or off-topic posts. Dismiss if no violation; delete the post if it breaks guidelines.
            </p>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="reportFilter() === 'pending'" [class.btn-outline]="reportFilter() !== 'pending'" (click)="reportFilter.set('pending')">
                Pending ({{ reportService.pendingReportCount() }})
              </button>
              <button class="btn btn-sm" [class.btn-primary]="reportFilter() === 'dismissed'" [class.btn-outline]="reportFilter() !== 'dismissed'" (click)="reportFilter.set('dismissed')">Dismissed</button>
              <button class="btn btn-sm" [class.btn-primary]="reportFilter() === 'actioned'" [class.btn-outline]="reportFilter() !== 'actioned'" (click)="reportFilter.set('actioned')">Actioned</button>
              <button class="btn btn-sm" [class.btn-primary]="reportFilter() === 'all'" [class.btn-outline]="reportFilter() !== 'all'" (click)="reportFilter.set('all')">All</button>
            </div>
            <div class="admin-reports-list">
              @for (report of filteredReports(); track report.id) {
                <div class="admin-report-item card">
                  <div class="admin-report-header">
                    <span class="badge badge-{{ report.postType }}">{{ report.postType }}</span>
                    <span class="badge badge-report-{{ report.status }}">{{ report.status }}</span>
                    <span class="badge badge-report-reason">{{ reportReasonLabel(report.reason) }}</span>
                  </div>
                  <p class="admin-report-snippet">"{{ report.postDescriptionSnippet }}"</p>
                  <div class="admin-report-meta">
                    <span>Reported by <strong>{{ report.reporterName }}</strong></span>
                    <span>Post owner: <strong>{{ report.postOwnerName }}</strong></span>
                    <span>{{ report.createdAt | date:'short' }}</span>
                  </div>
                  @if (report.details) {
                    <p class="admin-report-details">Reporter explanation: {{ report.details }}</p>
                  }
                  @if (report.reviewNote && report.status !== 'pending') {
                    <p class="admin-report-review">Review: {{ report.reviewNote }}</p>
                  }
                  <div class="admin-report-actions">
                    <button type="button" class="btn btn-outline btn-sm" (click)="viewReportedPost(report)">View post</button>
                    @if (report.status === 'pending') {
                      <button type="button" class="btn btn-ghost btn-sm" (click)="dismissReport(report.id)" [disabled]="reportActionBusy()">Dismiss</button>
                      <button type="button" class="btn btn-danger btn-sm" (click)="actionReport(report.id)" [disabled]="reportActionBusy()">
                        Delete post
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="no-data">No reports in this category.</p>
              }
            </div>
          </div>
        }

        @if (activeTab() === 'transactions') {
          <div class="transactions-section">
            <h1>Transaction Log</h1>
            <div class="tx-stats">
              <div class="tx-stat-card card">
                <div class="tx-stat-value">{{ committedCount() }}</div>
                <div class="tx-stat-label">Committed</div>
              </div>
              <div class="tx-stat-card card">
                <div class="tx-stat-value">{{ rolledBackCount() }}</div>
                <div class="tx-stat-label">Rolled back</div>
              </div>
              <div class="tx-stat-card card">
                <div class="tx-stat-value">{{ totalRetries() }}</div>
                <div class="tx-stat-label">Retries (isolation)</div>
              </div>
            </div>
            <div class="admin-filters">
              <button class="btn btn-sm" [class.btn-primary]="txOutcomeFilter() === 'all'" [class.btn-outline]="txOutcomeFilter() !== 'all'" (click)="setTxFilter('all')">All</button>
              <button class="btn btn-sm" [class.btn-primary]="txOutcomeFilter() === 'COMMITTED'" [class.btn-outline]="txOutcomeFilter() !== 'COMMITTED'" (click)="setTxFilter('COMMITTED')">Committed</button>
              <button class="btn btn-sm" [class.btn-primary]="txOutcomeFilter() === 'ROLLED_BACK'" [class.btn-outline]="txOutcomeFilter() !== 'ROLLED_BACK'" (click)="setTxFilter('ROLLED_BACK')">Rolled back</button>
              <button class="btn btn-sm" [class.btn-primary]="txOutcomeFilter() === 'retries'" [class.btn-outline]="txOutcomeFilter() !== 'retries'" (click)="setTxFilter('retries')">Isolation (↺)</button>
            </div>
            <div class="tx-table card">
              <div class="tx-row tx-head">
                <span>When</span>
                <span>Type</span>
                <span>Outcome</span>
                <span>Actor</span>
                <span>Details</span>
              </div>
              @for (log of filteredLogs(); track log.id) {
                <div class="tx-row">
                  <span class="tx-when">{{ log.createdAt | date:'short' }}</span>
                  <span class="tx-type">{{ log.type }}</span>
                  <span>
                    <span class="badge badge-tx-{{ log.outcome }}">{{ log.outcome }}</span>
                    @if ((log.retryCount || 0) > 0) {
                      <span class="tx-retry" title="Optimistic concurrency retries">↺{{ log.retryCount }}</span>
                    }
                  </span>
                  <span>{{ log.actorName }}</span>
                  <span class="tx-details">
                    {{ log.message }}
                    @if (log.errorReason) {
                      <em class="tx-error">— {{ log.errorReason }}</em>
                    }
                  </span>
                </div>
              } @empty {
                <p class="no-data">No transactions yet — try registering a user or reserving an adoption.</p>
              }
            </div>
          </div>
        }
      </main>
    </div>

    @if (reportPreviewPost(); as post) {
      <div
        class="admin-modal-backdrop"
        role="presentation"
        (click)="closeReportPreview()"
      >
        <div
          class="admin-modal card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-post-preview-title"
          (click)="$event.stopPropagation()"
        >
          <div class="admin-modal-header">
            <h2 id="admin-post-preview-title">Reported post</h2>
            <button type="button" class="btn btn-ghost btn-sm" (click)="closeReportPreview()">Close</button>
          </div>
          <app-admin-post-detail [post]="post" />
        </div>
      </div>
    }
  `,
  styles: [`
    .admin-page {
      display: grid;
      grid-template-columns: 240px 1fr;
      min-height: 100vh;
    }

    .admin-sidebar {
      background: var(--text-primary);
      color: white;
      padding: 1.5rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .admin-brand {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 800;
      font-size: 1.25rem;
      margin-bottom: 0.5rem;
    }

    .brand-icon {
      font-size: 1.5rem;
    }

    .admin-role-badge {
      background: var(--primary);
      color: white;
      padding: 0.375rem 0.75rem;
      border-radius: var(--radius-full);
      font-size: 0.75rem;
      font-weight: 700;
      text-align: center;
      margin-bottom: 1rem;
    }

    .admin-nav {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .admin-nav-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 0.75rem;
      border-radius: var(--radius);
      font-size: 0.875rem;
      font-weight: 600;
      color: rgba(255,255,255,0.7);
      background: transparent;
      transition: var(--transition);
      text-align: left;
    }

    .admin-nav-btn:hover {
      background: rgba(255,255,255,0.1);
      color: white;
    }

    .admin-nav-btn.active {
      background: var(--primary);
      color: white;
    }

    .admin-main {
      width: 100%;
      min-width: 0;
      padding: 2rem;
      overflow-y: auto;
      max-height: 100vh;
    }

    .admin-main h1 {
      font-size: 1.75rem;
      font-weight: 800;
      margin-bottom: 1.5rem;
    }

    .overview-section {
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
      width: 100%;
    }

    .overview-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .overview-header h1 {
      margin-bottom: 0.25rem;
    }

    .overview-subtitle {
      font-size: 0.9375rem;
      color: var(--text-muted);
      margin: 0;
      max-width: 36rem;
    }

    .overview-date {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-secondary);
      background: white;
      padding: 0.5rem 0.875rem;
      border-radius: var(--radius-full);
      box-shadow: var(--shadow-sm);
      margin: 0;
    }

    .overview-section-title {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      margin: 0 0 0.75rem;
    }

    .attention-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      width: 100%;
    }

    .attention-card {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.25rem;
      flex: 1 1 180px;
      padding: 1rem 1.125rem;
      text-align: left;
      border: 1px solid var(--border);
      transition: var(--transition);
      cursor: pointer;
    }

    .attention-card:hover {
      border-color: var(--primary);
      box-shadow: var(--shadow-md);
      transform: translateY(-1px);
    }

    .attention-card-urgent {
      border-color: rgba(239, 68, 68, 0.35);
      background: linear-gradient(135deg, #fff 0%, rgba(254, 242, 242, 0.9) 100%);
    }

    .attention-count {
      font-size: 1.75rem;
      font-weight: 800;
      color: var(--primary-dark);
      line-height: 1;
    }

    .attention-card-urgent .attention-count {
      color: #b91c1c;
    }

    .attention-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-primary);
    }

    .attention-cta {
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--primary-dark);
      margin-top: 0.25rem;
    }

    .overview-metrics {
      width: 100%;
    }

    .overview-metrics-grid {
      display: grid;
      grid-template-columns: minmax(240px, 280px) 1fr;
      gap: 1rem;
      width: 100%;
      align-items: stretch;
    }

    .metric-hero {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem 1.5rem;
      background: linear-gradient(135deg, #fff 0%, rgba(252, 211, 77, 0.12) 100%);
      border: 1px solid rgba(245, 158, 11, 0.2);
    }

    .metric-hero-body {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .metric-hero-label {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }

    .metric-hero-value {
      font-size: 2.5rem;
      font-weight: 800;
      color: var(--primary-dark);
      line-height: 1.1;
    }

    .metric-hero-meta {
      font-size: 0.8125rem;
      color: var(--text-muted);
      font-weight: 600;
    }

    .metric-hero-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 3rem;
      height: 3rem;
      flex-shrink: 0;
      border-radius: var(--radius);
      background: rgba(245, 158, 11, 0.15);
      color: var(--primary-dark);
    }

    .stats-grid {
      display: grid;
      gap: 0.75rem;
      width: 100%;
    }

    .stats-grid-all {
      grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    }

    .stat-card {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 1rem 1.125rem;
      min-height: 6.5rem;
      border: 1px solid var(--border);
    }

    .stat-icon {
      flex-shrink: 0;
      width: 2.5rem;
      height: 2.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius);
      background: rgba(245, 158, 11, 0.12);
      color: var(--primary-dark);
    }

    .stat-accent-lost .stat-icon { background: rgba(239, 68, 68, 0.12); color: #dc2626; }
    .stat-accent-found .stat-icon { background: rgba(16, 185, 129, 0.12); color: #059669; }
    .stat-accent-rescue .stat-icon { background: rgba(249, 115, 22, 0.12); color: #ea580c; }
    .stat-accent-adoption .stat-icon { background: rgba(59, 130, 246, 0.12); color: #2563eb; }
    .stat-accent-event .stat-icon { background: rgba(139, 92, 246, 0.12); color: #7c3aed; }
    .stat-accent-resolved .stat-icon { background: rgba(107, 114, 128, 0.12); color: #4b5563; }
    .stat-accent-users .stat-icon { background: rgba(14, 165, 233, 0.12); color: #0284c7; }
    .stat-accent-comments .stat-icon { background: rgba(236, 72, 153, 0.12); color: #db2777; }
    .stat-accent-archived .stat-icon { background: rgba(161, 98, 7, 0.12); color: #a16207; }

    .stat-value {
      font-size: 1.5rem;
      font-weight: 800;
      color: var(--text-primary);
      line-height: 1.2;
    }

    .stat-label {
      font-size: 0.6875rem;
      color: var(--text-muted);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .overview-body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 22vw);
      gap: 1.25rem;
      align-items: start;
      width: 100%;
    }

    .overview-recent {
      padding: 0;
      overflow: hidden;
    }

    .overview-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      background: var(--bg-soft, #fafafa);
    }

    .overview-panel-title {
      font-size: 1rem;
      font-weight: 800;
      margin: 0;
    }

    .overview-sidebar {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .overview-breakdown,
    .overview-quick {
      padding: 1.125rem 1.25rem;
    }

    .overview-breakdown .overview-panel-title,
    .overview-quick .overview-panel-title {
      margin-bottom: 1rem;
    }

    .breakdown-list {
      display: flex;
      flex-direction: column;
      gap: 0.875rem;
    }

    .breakdown-row-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin-bottom: 0.375rem;
    }

    .breakdown-count {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--text-secondary);
    }

    .breakdown-bar-track {
      height: 6px;
      background: var(--border);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .breakdown-bar-fill {
      height: 100%;
      border-radius: var(--radius-full);
      min-width: 4px;
      transition: width 0.3s ease;
    }

    .breakdown-fill-lost { background: #ef4444; }
    .breakdown-fill-found { background: #10b981; }
    .breakdown-fill-rescue { background: #f97316; }
    .breakdown-fill-adoption { background: #3b82f6; }
    .breakdown-fill-adoption-seeking { background: #06b6d4; }
    .breakdown-fill-event { background: #8b5cf6; }

    .quick-actions {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .quick-action-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.625rem 0.75rem;
      border-radius: var(--radius);
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-primary);
      background: var(--bg-soft, #f9fafb);
      border: 1px solid var(--border);
      text-align: left;
      transition: var(--transition);
    }

    .quick-action-btn:hover {
      border-color: var(--primary);
      background: rgba(245, 158, 11, 0.08);
      color: var(--primary-dark);
    }

    .quick-action-badge {
      background: var(--danger);
      color: white;
      font-size: 0.6875rem;
      font-weight: 700;
      padding: 0.125rem 0.5rem;
      border-radius: var(--radius-full);
      min-width: 1.25rem;
      text-align: center;
    }

    .recent-list {
      display: flex;
      flex-direction: column;
    }

    .recent-item {
      display: flex;
      gap: 0;
      border-bottom: 1px solid var(--border);
      transition: background 0.15s ease;
    }

    .recent-item:last-child {
      border-bottom: none;
    }

    .recent-item:hover {
      background: rgba(245, 158, 11, 0.04);
    }

    .recent-item-resolved {
      opacity: 0.72;
    }

    .recent-item-accent {
      width: 4px;
      flex-shrink: 0;
      background: var(--primary);
    }

    .recent-item-accent[data-type='lost'] { background: #ef4444; }
    .recent-item-accent[data-type='found'] { background: #10b981; }
    .recent-item-accent[data-type='rescue'] { background: #f97316; }
    .recent-item-accent[data-type='adoption'] { background: #3b82f6; }
    .recent-item-accent[data-type='adoption-seeking'] { background: #06b6d4; }
    .recent-item-accent[data-type='event'] { background: #8b5cf6; }

    .recent-item-main {
      flex: 1;
      min-width: 0;
      padding: 0.875rem 1.25rem;
    }

    .recent-item-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin-bottom: 0.375rem;
    }

    .recent-item-top .recent-item-time {
      margin-left: auto;
    }

    .recent-item-desc {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--text-primary);
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin: 0 0 0.375rem;
    }

    .recent-item-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin: 0;
    }

    .recent-item-time {
      font-size: 0.6875rem;
      color: var(--text-muted);
      font-weight: 600;
      flex-shrink: 0;
    }

    .no-data-compact {
      padding: 2rem 1.25rem;
    }

    .posts-section h2 {
      font-size: 1.25rem;
      font-weight: 800;
      margin-bottom: 1rem;
    }

    @media (max-width: 900px) {
      .overview-metrics-grid {
        grid-template-columns: 1fr;
      }

      .overview-body {
        grid-template-columns: 1fr;
      }

      .overview-sidebar {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
    }

    @media (max-width: 640px) {
      .stats-grid-all {
        grid-template-columns: repeat(2, 1fr);
      }

      .overview-sidebar {
        grid-template-columns: 1fr;
      }

      .attention-card {
        flex: 1 1 100%;
      }
    }

    .admin-posts-toolbar {
      margin-bottom: 1rem;
    }

    .admin-search-bar {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      background: white;
      border-radius: var(--radius);
      box-shadow: var(--shadow-sm);
      margin-bottom: 0.5rem;
    }

    .admin-search-input {
      flex: 1;
      min-width: 0;
      margin: 0;
    }

    .admin-search-clear {
      flex-shrink: 0;
    }

    .admin-posts-result-count {
      font-size: 0.8125rem;
      color: var(--text-muted);
      font-weight: 600;
      margin: 0 0 0.25rem;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .admin-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin-bottom: 1.25rem;
    }

    .admin-posts-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .admin-post-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
    }

    .admin-post-image {
      position: relative;
      width: 80px;
      height: 80px;
      border-radius: var(--radius);
      overflow: hidden;
      flex-shrink: 0;
    }

    .admin-post-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .admin-image-count {
      position: absolute;
      bottom: 0.25rem;
      right: 0.25rem;
      background: rgba(0, 0, 0, 0.65);
      color: #fff;
      font-size: 0.6875rem;
      font-weight: 700;
      padding: 0.125rem 0.375rem;
      border-radius: var(--radius);
    }

    .admin-post-content {
      flex: 1;
      min-width: 0;
    }

    .admin-post-header {
      display: flex;
      gap: 0.375rem;
      margin-bottom: 0.375rem;
    }

    .admin-post-desc {
      font-size: 0.875rem;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .admin-post-meta {
      display: flex;
      gap: 1rem;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 0.375rem;
    }

    .admin-post-actions {
      display: flex;
      gap: 0.375rem;
      flex-shrink: 0;
    }

    .admin-comments-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .admin-comment-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
    }

    .admin-comment-avatar {
      width: 36px;
      height: 36px;
      border-radius: var(--radius-full);
      overflow: hidden;
      flex-shrink: 0;
    }

    .admin-comment-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .admin-comment-content {
      flex: 1;
      min-width: 0;
    }

    .admin-comment-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.25rem;
    }

    .admin-comment-header strong {
      font-size: 0.875rem;
    }

    .admin-comment-time {
      font-size: 0.6875rem;
      color: var(--text-muted);
    }

    .admin-comment-content p {
      font-size: 0.8125rem;
      color: var(--text-secondary);
    }

    .admin-comment-post {
      font-size: 0.6875rem;
      color: var(--primary-dark);
      font-weight: 600;
    }

    .admin-users-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .admin-user-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
    }

    .admin-user-item.admin-event-summary-row .admin-user-content {
      flex: 1;
      min-width: 0;
    }

    .admin-user-avatar {
      width: 42px;
      height: 42px;
      border-radius: var(--radius-full);
      overflow: hidden;
      flex-shrink: 0;
    }

    .admin-user-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .admin-user-content {
      display: flex;
      flex-direction: column;
    }

    .admin-user-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      align-items: center;
      flex-shrink: 0;
    }

    .admin-user-content strong {
      font-size: 0.9375rem;
    }

    .admin-user-email {
      font-size: 0.75rem;
      color: var(--text-muted);
    }

    .admin-user-meta {
      font-size: 0.6875rem;
      color: var(--text-muted);
    }

    .no-data {
      text-align: center;
      color: var(--text-muted);
      padding: 2rem;
    }

    .section-hint {
      color: var(--text-muted);
      font-size: 0.875rem;
      margin: -0.75rem 0 1rem;
    }

    .section-hint code {
      background: rgba(0,0,0,0.05);
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      font-family: ui-monospace, monospace;
      font-size: 0.8125rem;
    }

    .admin-reservations-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .adoption-subheading {
      font-size: 1.125rem;
      font-weight: 800;
      margin: 1.5rem 0 0.75rem;
    }

    .admin-adoption-listings {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }

    .admin-adoption-listing {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding: 0.875rem 1rem;
    }

    .admin-adoption-thumb {
      width: 72px;
      height: 72px;
    }

    .admin-adoption-listing-body {
      flex: 1;
      min-width: 0;
    }

    .badge-listing-available { background: rgba(16, 185, 129, 0.15); color: #047857; }
    .badge-listing-reserved { background: rgba(245, 158, 11, 0.15); color: #b45309; }
    .badge-listing-adopted { background: rgba(99, 102, 241, 0.15); color: #4338ca; }

    .listing-request-count {
      display: inline-block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--primary-dark);
    }

    .admin-reservation-item {
      display: grid;
      grid-template-columns: 110px 1fr auto;
      gap: 1rem;
      padding: 0.875rem 1rem;
      align-items: start;
    }

    .reservation-admin-actions {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      flex-shrink: 0;
    }

    .reservation-body {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }

    .reservation-line {
      font-size: 0.875rem;
    }

    .reservation-msg {
      font-size: 0.8125rem;
      color: var(--text-secondary);
      font-style: italic;
    }

    .reservation-meta {
      font-size: 0.6875rem;
      color: var(--text-muted);
    }

    .badge-status-pending { background: rgba(245, 158, 11, 0.15); color: #b45309; }
    .badge-status-approved { background: rgba(16, 185, 129, 0.15); color: #047857; }
    .badge-status-rejected { background: rgba(239, 68, 68, 0.15); color: #b91c1c; }
    .badge-status-cancelled { background: rgba(107, 114, 128, 0.15); color: #374151; }

    .badge-event-cat { background: #EDE9FE; color: #5B21B6; }
    .badge-event-proposed { background: rgba(245, 158, 11, 0.18); color: #b45309; }
    .badge-event-approved { background: rgba(16, 185, 129, 0.18); color: #047857; }
    .badge-event-rejected { background: rgba(239, 68, 68, 0.18); color: #b91c1c; }

    .nav-badge {
      margin-left: auto;
      background: var(--danger);
      color: white;
      font-size: 0.6875rem;
      font-weight: 700;
      padding: 0.125rem 0.5rem;
      border-radius: var(--radius-full);
      min-width: 20px;
      text-align: center;
    }

    .admin-reports-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-top: 1rem;
    }

    .admin-report-item {
      padding: 1rem 1.25rem;
    }

    .admin-report-header {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin-bottom: 0.5rem;
    }

    .badge-report-pending {
      background: rgba(245, 158, 11, 0.18);
      color: #b45309;
    }

    .badge-report-dismissed {
      background: rgba(107, 114, 128, 0.15);
      color: #4b5563;
    }

    .badge-report-actioned {
      background: rgba(239, 68, 68, 0.15);
      color: #b91c1c;
    }

    .badge-report-reason {
      background: rgba(99, 102, 241, 0.12);
      color: #4338ca;
    }

    .admin-report-snippet {
      font-size: 0.9375rem;
      line-height: 1.4;
      margin-bottom: 0.5rem;
    }

    .admin-report-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }

    .admin-report-details,
    .admin-report-review {
      font-size: 0.8125rem;
      color: var(--text-secondary);
      margin-top: 0.5rem;
    }

    .admin-report-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.75rem;
    }

    .admin-event-card {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      padding: 0;
      overflow: hidden;
    }

    .admin-event-title-line {
      display: block;
      -webkit-line-clamp: unset;
      -webkit-box-orient: unset;
      overflow: visible;
      margin-bottom: 0.375rem;
    }

    .event-proposal-details {
      border-top: 1px solid var(--border);
      background: var(--bg-soft, #fafafa);
    }

    .event-proposal-summary {
      list-style: none;
      cursor: pointer;
      padding: 0.75rem 1rem;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--primary-dark);
      user-select: none;
    }

    .event-proposal-summary::-webkit-details-marker {
      display: none;
    }

    .event-proposal-summary::before {
      content: '▸';
      display: inline-block;
      margin-right: 0.5rem;
      transition: transform 0.15s ease;
    }

    details[open] > .event-proposal-summary::before {
      transform: rotate(90deg);
    }

    .event-proposal-body {
      padding: 0 1rem 1rem;
    }

    .event-detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 0.75rem 1.25rem;
      margin-bottom: 1rem;
    }

    .event-detail-item {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.8125rem;
    }

    .event-detail-wide {
      grid-column: 1 / -1;
    }

    .event-detail-label {
      font-size: 0.6875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-muted);
    }

    .event-detail-value {
      color: var(--text-primary);
      font-weight: 600;
      word-break: break-word;
    }

    .event-detail-mono {
      font-family: ui-monospace, monospace;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .event-profile-link {
      color: var(--primary-dark);
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .event-profile-link:hover {
      color: var(--primary);
    }

    .event-moderation-note {
      font-size: 0.8125rem;
      color: var(--text-secondary);
      padding: 0.5rem 0.75rem;
      background: white;
      border-radius: var(--radius);
      border-left: 3px solid var(--primary);
      margin-bottom: 1rem;
    }

    .event-description-block {
      margin-bottom: 1rem;
    }

    .event-description-text {
      margin-top: 0.375rem;
      font-size: 0.875rem;
      line-height: 1.55;
      color: var(--text-primary);
      white-space: pre-wrap;
      word-break: break-word;
      padding: 0.75rem 1rem;
      background: white;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }

    .event-image-preview {
      margin-top: 0.5rem;
    }

    .event-image-preview img {
      margin-top: 0.375rem;
      max-width: min(100%, 480px);
      max-height: 320px;
      object-fit: contain;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }

    .event-image-link {
      display: inline-block;
    }

    .event-image-gallery {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.375rem;
    }

    .event-image-gallery .event-image-link img {
      width: 120px;
      height: 120px;
      object-fit: cover;
    }

    .user-type-breakdown {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin-top: 0.375rem;
      padding: 0.625rem 0.75rem;
      background: white;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }

    .user-recent-posts {
      list-style: none;
      margin-top: 0.375rem;
      padding: 0.5rem 0.75rem;
      background: white;
      border-radius: var(--radius);
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .user-recent-posts li {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 0.625rem;
      font-size: 0.8125rem;
    }

    .user-recent-desc {
      color: var(--text-primary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .user-recent-time {
      color: var(--text-muted);
      font-size: 0.6875rem;
    }

    .tx-stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .tx-stat-card {
      padding: 1rem;
      text-align: center;
    }

    .tx-stat-value {
      font-size: 1.75rem;
      font-weight: 800;
      color: var(--primary-dark);
    }

    .tx-stat-label {
      font-size: 0.75rem;
      color: var(--text-muted);
      font-weight: 600;
    }

    .tx-table {
      padding: 0;
      overflow: hidden;
    }

    .tx-row {
      display: grid;
      grid-template-columns: 130px 170px 160px 130px 1fr;
      gap: 0.75rem;
      padding: 0.625rem 0.875rem;
      font-size: 0.8125rem;
      border-bottom: 1px solid var(--border);
      align-items: center;
    }

    .tx-row:last-child {
      border-bottom: none;
    }

    .tx-head {
      background: var(--bg-soft, #f9fafb);
      font-weight: 700;
      font-size: 0.75rem;
      text-transform: uppercase;
      color: var(--text-muted);
    }

    .tx-when {
      color: var(--text-muted);
    }

    .tx-type {
      font-family: ui-monospace, monospace;
      font-size: 0.75rem;
      color: var(--primary-dark);
      font-weight: 600;
    }

    .badge-tx-COMMITTED { background: rgba(16, 185, 129, 0.15); color: #047857; }
    .badge-tx-ROLLED_BACK { background: rgba(239, 68, 68, 0.15); color: #b91c1c; }

    .tx-retry {
      margin-left: 0.25rem;
      font-size: 0.6875rem;
      color: var(--text-muted);
    }

    .tx-details {
      font-size: 0.8125rem;
      color: var(--text-secondary);
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tx-error {
      color: var(--danger);
      font-style: italic;
    }

    .muted {
      color: var(--text-muted);
    }

    @media (max-width: 768px) {
      .tx-row {
        grid-template-columns: 1fr;
      }
      .tx-head { display: none; }
      .tx-stats { grid-template-columns: 1fr; }
    }

    .admin-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 200;
      background: rgba(15, 23, 42, 0.55);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 2rem 1rem;
      overflow-y: auto;
    }

    .admin-modal {
      width: min(100%, 720px);
      max-height: calc(100vh - 4rem);
      overflow-y: auto;
      padding: 1.25rem 1.5rem;
      margin: auto;
    }

    .admin-modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border);
    }

    .admin-modal-header h2 {
      font-size: 1.125rem;
      font-weight: 800;
      margin: 0;
    }

    @media (max-width: 768px) {
      .admin-page {
        grid-template-columns: 1fr;
      }

      .admin-sidebar {
        flex-direction: row;
        flex-wrap: wrap;
        padding: 1rem;
      }

      .admin-nav {
        flex-direction: row;
        flex-wrap: wrap;
      }

      .admin-main {
        max-height: none;
      }
    }
  `]
})
export class AdminComponent {
  private authService = inject(AuthService);
  postService = inject(PostService);
  commentService = inject(CommentService);
  transactionService = inject(TransactionService);
  reportService = inject(ReportService);
  private router = inject(Router);

  activeTab = signal<'overview' | 'posts' | 'archives' | 'comments' | 'users' | 'reservations' | 'events' | 'reports' | 'transactions'>('overview');
  postFilter = signal<string>('all');
  postSearchQuery = signal('');
  reservationFilter = signal<string>('all');
  adoptionListingFilter = signal<'all' | ReservationStatus>('all');
  txOutcomeFilter = signal<'all' | 'COMMITTED' | 'ROLLED_BACK' | 'retries'>('all');
  eventFilter = signal<'all' | 'proposed' | 'approved' | 'rejected'>('proposed');
  reportFilter = signal<'all' | 'pending' | 'dismissed' | 'actioned'>('pending');
  reportActionBusy = signal(false);
  reportPreviewPostId = signal<string | null>(null);

  reportPreviewPost = computed(() => {
    const id = this.reportPreviewPostId();
    if (!id) return null;
    return this.postService.getPostById(id) ?? null;
  });

  totalPosts = computed(() => this.postService.posts().length);
  lostCount = computed(() => this.postService.posts().filter(p => p.type === 'lost').length);
  foundCount = computed(() => this.postService.posts().filter(p => p.type === 'found').length);
  rescueCount = computed(() => this.postService.posts().filter(p => p.type === 'rescue').length);
  adoptionCount = computed(() => this.postService.posts().filter(p => p.type === 'adoption').length);
  eventCount = computed(() => this.postService.posts().filter(p => p.type === 'event').length);
  private activeEventPosts = computed(() =>
    this.postService.posts().filter(p => p.type === 'event' && !isPostArchived(p))
  );

  pendingEventCount = computed(() =>
    this.activeEventPosts().filter(p => p.eventStatus === 'proposed').length
  );
  resolvedCount = computed(() => this.postService.posts().filter(p => p.resolved && !isPostArchived(p)).length);
  archivedCount = computed(() => this.postService.posts().filter(p => isPostArchived(p)).length);
  userCount = computed(() => this.authService.getAllUsers().length);
  archivedUserCount = computed(() => this.authService.getArchivedUsers().length);
  userListFilter = signal<'active' | 'archived'>('active');
  expandedUserId = signal<string | null>(null);
  commentCount = computed(() => this.commentService.comments().length);

  activePostCount = computed(() =>
    this.postService.posts().filter(p => !isPostArchived(p)).length
  );

  recentPosts = computed(() =>
    [...this.postService.posts()]
      .filter(p => !isPostArchived(p))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8)
  );

  contentStats = computed((): OverviewStatItem[] => [
    { label: 'Lost Pets', value: this.lostCount(), icon: 'lost', accentClass: 'stat-accent-lost' },
    { label: 'Found Pets', value: this.foundCount(), icon: 'found', accentClass: 'stat-accent-found' },
    { label: 'Rescues', value: this.rescueCount(), icon: 'rescue', accentClass: 'stat-accent-rescue' },
    { label: 'Adoptions', value: this.adoptionCount(), icon: 'adoption', accentClass: 'stat-accent-adoption' },
    { label: 'Events', value: this.eventCount(), icon: 'event', accentClass: 'stat-accent-event' },
    { label: 'Resolved', value: this.resolvedCount(), icon: 'resolved', accentClass: 'stat-accent-resolved' }
  ]);

  communityStats = computed((): OverviewStatItem[] => [
    { label: 'Users', value: this.userCount(), icon: 'users', accentClass: 'stat-accent-users' },
    { label: 'Comments', value: this.commentCount(), icon: 'comments', accentClass: 'stat-accent-comments' },
    { label: 'Archived', value: this.archivedCount(), icon: 'archived', accentClass: 'stat-accent-archived' }
  ]);

  allOverviewStats = computed(() => [...this.contentStats(), ...this.communityStats()]);

  attentionItems = computed(() => {
    type AdminTab = 'overview' | 'posts' | 'archives' | 'comments' | 'users' | 'reservations' | 'events' | 'reports' | 'transactions';
    const items: { label: string; count: number; tab: AdminTab; urgent: boolean }[] = [];
    const pendingReports = this.reportService.pendingReportCount();
    if (pendingReports > 0) {
      items.push({ label: 'Pending reports', count: pendingReports, tab: 'reports', urgent: true });
    }
    const pendingEvents = this.pendingEventCount();
    if (pendingEvents > 0) {
      items.push({ label: 'Event proposals', count: pendingEvents, tab: 'events', urgent: false });
    }
    const pendingAdoptions = this.pendingAdoptionRequestCount();
    if (pendingAdoptions > 0) {
      items.push({ label: 'Adoption requests', count: pendingAdoptions, tab: 'reservations', urgent: false });
    }
    const archived = this.archivedCount();
    if (archived > 0) {
      items.push({ label: 'Archived posts', count: archived, tab: 'archives', urgent: false });
    }
    return items;
  });

  postTypeBreakdown = computed(() => {
    const active = this.postService.posts().filter(p => !isPostArchived(p));
    const types: PostType[] = ['lost', 'found', 'rescue', 'adoption', 'adoption-seeking', 'event'];
    const max = Math.max(1, ...types.map(t => active.filter(p => p.type === t).length));
    return types.map(type => {
      const count = active.filter(p => p.type === type).length;
      return { type, count, percent: Math.round((count / max) * 100) };
    }).filter(row => row.count > 0);
  });

  filteredAdminPosts = computed(() => {
    const f = this.postFilter();
    const q = this.postSearchQuery().trim().toLowerCase();
    const active = this.postService.posts().filter(p => !isPostArchived(p));
    const typeFiltered = f === 'all' ? active : active.filter(p => p.type === f);
    const searchFiltered = q
      ? typeFiltered.filter(p => this.postMatchesSearch(p, q))
      : typeFiltered;
    return [...searchFiltered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  filteredArchivedPosts = computed(() =>
    [...this.postService.posts()]
      .filter(p => isPostArchived(p))
      .sort((a, b) => {
        const aTime = a.archivedAt || a.updatedAt;
        const bTime = b.archivedAt || b.updatedAt;
        return new Date(bTime).getTime() - new Date(aTime).getTime();
      })
  );

  allComments = computed(() =>
    [...this.commentService.comments()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  );

  allUsers = computed(() => this.authService.getAllUsers());
  archivedUsers = computed(() => this.authService.getArchivedUsers());
  displayedUsers = computed(() =>
    this.userListFilter() === 'archived' ? this.archivedUsers() : this.allUsers()
  );

  filteredEvents = computed(() => {
    const f = this.eventFilter();
    const events = this.activeEventPosts();
    const filtered = f === 'all' ? events : events.filter(p => p.eventStatus === f);
    return [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  filteredReports = computed(() => {
    const f = this.reportFilter();
    const reports = this.reportService.reports();
    const filtered = f === 'all' ? reports : reports.filter(r => r.status === f);
    return [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  adoptionListings = computed(() =>
    [...this.postService.posts()]
      .filter(p => p.type === 'adoption' && !isPostArchived(p))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  );

  filteredAdoptionListings = computed(() => {
    const f = this.adoptionListingFilter();
    const posts = this.adoptionListings();
    if (f === 'all') return posts;
    return posts.filter(p => this.adoptionListingStatus(p) === f);
  });

  pendingAdoptionRequestCount = computed(() =>
    this.transactionService.reservations().filter(r => r.status === 'pending').length
  );

  filteredReservations = computed(() => {
    const f = this.reservationFilter();
    const all = [...this.transactionService.reservations()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return f === 'all' ? all : all.filter(r => r.status === f);
  });

  filteredLogs = computed(() => {
    const f = this.txOutcomeFilter();
    const logs = this.transactionService.logs();
    if (f === 'all') return logs;
    if (f === 'retries') return logs.filter(l => (l.retryCount ?? 0) > 0);
    return logs.filter(l => l.outcome === f);
  });

  committedCount = computed(() =>
    this.transactionService.logs().filter(l => l.outcome === 'COMMITTED').length
  );

  rolledBackCount = computed(() =>
    this.transactionService.logs().filter(l => l.outcome === 'ROLLED_BACK').length
  );

  totalRetries = computed(() =>
    this.transactionService.logs().reduce((sum, l) => sum + (l.retryCount || 0), 0)
  );

  getPostDescription(postId: string): string {
    const post = this.postService.getPostById(postId);
    return post ? post.description.substring(0, 50) + (post.description.length > 50 ? '...' : '') : 'Deleted post';
  }

  formatEventCategory(value: string): string {
    return value.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  overviewDateLabel(): string {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  recentPostTitle(post: Post): string {
    if (post.type === 'event' && post.eventName) {
      return post.eventName;
    }
    const text = post.description.trim();
    return text.length > 120 ? `${text.slice(0, 120)}…` : text;
  }

  goToTab(tab: 'overview' | 'posts' | 'archives' | 'comments' | 'users' | 'reservations' | 'events' | 'reports' | 'transactions'): void {
    this.activeTab.set(tab);
  }

  onPostSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.postSearchQuery.set(target?.value ?? '');
  }

  clearPostSearch(): void {
    this.postSearchQuery.set('');
  }

  setTxFilter(filter: 'all' | 'COMMITTED' | 'ROLLED_BACK' | 'retries'): void {
    this.txOutcomeFilter.set(filter);
  }

  private postMatchesSearch(post: Post, query: string): boolean {
    const text = [
      post.id,
      post.type,
      post.description,
      post.location,
      post.userName,
      post.contactInfo,
      post.breed,
      post.age,
      post.healthCondition,
      post.adoptionRequirements,
      post.eventName,
      post.organizerName,
      post.eventCategory ? this.formatEventCategory(post.eventCategory) : '',
      post.urgencyLevel,
      post.reservationStatus,
      post.eventStatus,
      post.resolved ? 'resolved' : 'active'
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return text.includes(query);
  }

  postImages(post: Post): string[] {
    return getPostImageUrls(post);
  }

  userCommentCount(userId: string): number {
    return this.commentService.comments().filter(c => c.userId === userId).length;
  }

  userReservationCount(userId: string): number {
    return this.transactionService.reservations().filter(r => r.requesterId === userId).length;
  }

  userPostCountByType(userId: string, type: PostType): number {
    return this.postService.posts().filter(p => p.userId === userId && p.type === type).length;
  }

  userRecentPosts(userId: string): Post[] {
    return [...this.postService.posts()]
      .filter(p => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }

  memberForLabel(createdAt: string): string {
    const start = new Date(createdAt).getTime();
    if (Number.isNaN(start)) return '—';
    const days = Math.max(0, Math.floor((Date.now() - start) / (1000 * 60 * 60 * 24)));
    if (days < 1) return 'Less than a day';
    if (days === 1) return '1 day';
    if (days < 30) return `${days} days`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} month${months === 1 ? '' : 's'}`;
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    return remMonths === 0 ? `${years} year${years === 1 ? '' : 's'}` : `${years}y ${remMonths}m`;
  }

  resolvePost(postId: string): void {
    this.postService.resolvePost(postId);
  }

  archivePost(postId: string): void {
    if (confirm('Archive this post? It will be hidden from community feeds.')) {
      this.postService.archivePost(postId);
    }
  }

  restorePost(postId: string): void {
    if (confirm('Restore this post to active community feeds?')) {
      this.postService.restorePost(postId);
    }
  }

  openUserDetails(userId: string): void {
    this.expandedUserId.set(userId);
  }

  onUserDetailsToggle(event: Event, userId: string): void {
    const details = event.target as HTMLDetailsElement;
    this.expandedUserId.set(details.open ? userId : null);
  }

  archiveUser(userId: string): void {
    if (confirm('Archive this user? They will be logged out and their posts hidden from feeds.')) {
      this.authService.archiveUser(userId);
    }
  }

  restoreUser(userId: string): void {
    if (confirm('Restore this user account? They can log in again and their posts will reappear.')) {
      this.authService.restoreUser(userId);
    }
  }

  async deletePost(postId: string): Promise<void> {
    if (!confirm('Permanently delete this post and all related comments and reservations? This cannot be undone.')) {
      return;
    }
    const result = await this.postService.deletePost(postId);
    if (!result.success) alert(result.error || 'Could not delete post.');
  }

  reportReasonLabel(reason: keyof typeof POST_REPORT_REASON_LABELS): string {
    return POST_REPORT_REASON_LABELS[reason];
  }

  viewReportedPost(report: PostReport): void {
    const post = this.postService.getPostById(report.postId);
    if (!post) {
      alert('This post no longer exists. It may have been deleted.');
      return;
    }
    this.reportPreviewPostId.set(report.postId);
  }

  closeReportPreview(): void {
    this.reportPreviewPostId.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.reportPreviewPostId()) {
      this.closeReportPreview();
    }
  }

  async dismissReport(reportId: string): Promise<void> {
    if (!confirm('Dismiss this report? The post will remain visible.')) return;
    this.reportActionBusy.set(true);
    const result = await this.reportService.dismissReport(reportId);
    this.reportActionBusy.set(false);
    if (!result.success) alert(result.error || 'Could not dismiss report.');
    else this.closeReportPreview();
  }

  async actionReport(reportId: string): Promise<void> {
    if (!confirm('Delete this post permanently? This removes comments and reservations and cannot be undone.')) {
      return;
    }
    this.reportActionBusy.set(true);
    const result = await this.reportService.actionReportDeletePost(reportId);
    this.reportActionBusy.set(false);
    if (!result.success) alert(result.error || 'Could not delete post.');
    else this.closeReportPreview();
  }

  /** Exposed for admin template bindings. */
  readonly isPostArchived = isPostArchived;

  deleteComment(commentId: string): void {
    if (confirm('Are you sure you want to delete this comment?')) {
      this.commentService.deleteComment(commentId);
    }
  }

  approveEvent(postId: string): void {
    if (confirm('Approve this proposed event?')) {
      this.postService.decideEvent(postId, 'approved');
    }
  }

  rejectEvent(postId: string): void {
    if (confirm('Reject this event proposal? It will be hidden from non-admin users.')) {
      this.postService.decideEvent(postId, 'rejected');
    }
  }

  adoptionListingStatus(post: Post): ReservationStatus {
    return post.reservationStatus ?? 'available';
  }

  adoptionListingStatusLabel(post: Post): string {
    const status = this.adoptionListingStatus(post);
    if (status === 'reserved') return 'Request pending';
    if (status === 'adopted') return 'Adopted';
    return 'Available';
  }

  pendingRequestsForPost(postId: string): Reservation[] {
    return this.transactionService.getReservationsForPost(postId).filter(r => r.status === 'pending');
  }

  async approveAdoptionRequest(reservationId: string): Promise<void> {
    if (!confirm('Approve this adoption request? The listing will be marked as adopted.')) return;
    const result = await this.transactionService.approveReservation(reservationId);
    if (!result.success) alert(result.error || 'Could not approve request.');
  }

  async rejectAdoptionRequest(reservationId: string): Promise<void> {
    if (!confirm('Reject this adoption request? The listing will be available again.')) return;
    const result = await this.transactionService.rejectReservation(reservationId);
    if (!result.success) alert(result.error || 'Could not reject request.');
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
