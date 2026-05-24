import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { CommentService } from '../../core/services/comment.service';
import { MessageService } from '../../core/services/message.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { PostCardComponent } from '../../shared/post-card/post-card.component';
import { Post } from '../../core/models/post.model';
import { isUserArchived } from '../../core/models/user.model';
import { navigateToMessageFromPost } from '../../core/utils/message-navigation';
import { isPostActive } from '../../core/utils/post-visibility';
import { DatePipe } from '@angular/common';
import type { UserProfile } from '../../core/models/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, NavbarComponent, RouterLink, PostCardComponent, DatePipe],
  template: `
    <app-navbar />

    <div class="profile-page">
      @if (profileNotFound()) {
        <div class="empty-state card profile-unavailable">
          <h2>User not found</h2>
          <p>This profile does not exist or the link is invalid.</p>
          <a routerLink="/feed" class="btn btn-primary">Back to Feed</a>
        </div>
      } @else if (profileUnavailable()) {
        <div class="empty-state card profile-unavailable">
          <h2>Account unavailable</h2>
          <p>This member's account is no longer active on AnimalCare.</p>
          <a routerLink="/feed" class="btn btn-primary">Back to Feed</a>
        </div>
      } @else {
        <div class="profile-layout">
          <aside class="profile-sidebar">
            <div class="profile-card card">
              <div class="profile-avatar-large">
                <img [src]="profile()?.avatarUrl" [alt]="profile()?.name" />
              </div>
              <h2 class="profile-name">{{ profile()?.name }}</h2>
              @if (profile()?.archived) {
                <span class="badge badge-archived profile-archived-badge">Archived account</span>
              }
              <p class="profile-email">{{ profile()?.email }}</p>
              <p class="profile-joined">Joined {{ profile()?.createdAt | date:'mediumDate' }}</p>
              <div class="profile-stats">
                <div class="stat">
                  <span class="stat-number">{{ profile()?.postCount }}</span>
                  <span class="stat-label">Posts</span>
                </div>
              </div>

              @if (isOwnProfile()) {
                <a routerLink="/archives" class="btn btn-outline btn-sm btn-block" style="margin-top: 0.75rem;">View Archives</a>
                <button
                  type="button"
                  class="btn btn-outline btn-sm btn-block profile-edit-trigger"
                  (click)="openEditModal()"
                >
                  Edit Profile
                </button>
              }

              @if (!isOwnProfile() && authService.isUser() && !profile()?.archived) {
                <a [routerLink]="['/messages', profile()?.id]" class="btn btn-primary btn-sm btn-block" style="margin-top: 0.75rem;">Message</a>
              }
            </div>
          </aside>

          <main class="profile-main">
            <h3>Posts by {{ profile()?.name }}</h3>
            @for (post of userPosts(); track post.id) {
              <app-post-card
                [post]="post"
                (resolve)="onResolve($event)"
                (archive)="onArchive($event)"
                (message)="onMessage($event)"
                (deleteComment)="onDeleteComment($event)"
                (addComment)="onAddComment($event)"
              />
            } @empty {
              <div class="empty-state">
                <h3>No posts yet</h3>
                <p>This user hasn't made any posts.</p>
              </div>
            }
          </main>
        </div>
      }

      @if (showEditModal()) {
        <div
          class="profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-edit-title"
          (click)="closeEditModal()"
        >
          <div class="profile-modal card" (click)="$event.stopPropagation()">
            <div class="profile-modal-header">
              <div class="profile-modal-avatar">
                <img [src]="profile()?.avatarUrl" [alt]="profile()?.name" />
              </div>
              <h2 id="profile-edit-title" class="profile-modal-name">{{ profile()?.name }}</h2>
              <p class="profile-modal-email">{{ profile()?.email }}</p>
              <p class="profile-modal-joined">Joined {{ profile()?.createdAt | date:'mediumDate' }}</p>
            </div>

            <div class="profile-modal-stats">
              <div class="stat">
                <span class="stat-number">{{ profile()?.postCount }}</span>
                <span class="stat-label">Posts</span>
              </div>
            </div>

            <a
              routerLink="/archives"
              class="btn btn-outline btn-sm btn-block"
              (click)="closeEditModal()"
            >
              View Archives
            </a>

            <div class="profile-modal-form">
              <label class="sr-only" for="profile-edit-name">Display name</label>
              <input
                id="profile-edit-name"
                type="text"
                class="input-field"
                [(ngModel)]="editName"
                placeholder="Your name"
                (keydown.enter)="saveProfile()"
              />
              <div class="profile-modal-actions">
                <button type="button" class="btn btn-primary btn-sm" (click)="saveProfile()">Save</button>
                <button type="button" class="btn btn-outline btn-sm" (click)="closeEditModal()">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .profile-page {
      max-width: 1000px;
      margin: 0 auto;
      padding: 1.5rem 1rem;
    }

    .profile-unavailable {
      max-width: 480px;
      margin: 3rem auto;
      padding: 2.5rem 1.5rem;
      text-align: center;
    }

    .profile-unavailable h2 {
      font-size: 1.25rem;
      font-weight: 800;
      margin-bottom: 0.5rem;
    }

    .profile-unavailable p {
      color: var(--text-muted);
      margin-bottom: 1.25rem;
    }

    .profile-archived-badge {
      display: inline-block;
      margin-top: 0.5rem;
    }

    .profile-layout {
      display: grid;
      grid-template-columns: 280px 1fr;
      gap: 1.5rem;
      align-items: start;
    }

    .profile-card {
      padding: 1.5rem;
      text-align: center;
    }

    .profile-avatar-large {
      width: 100px;
      height: 100px;
      border-radius: var(--radius-full);
      overflow: hidden;
      margin: 0 auto 1rem;
      border: 3px solid var(--primary-light);
    }

    .profile-avatar-large img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .profile-name {
      font-size: 1.25rem;
      font-weight: 800;
    }

    .profile-email {
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .profile-joined {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .profile-stats {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
    }

    .stat {
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .stat-number {
      font-size: 1.25rem;
      font-weight: 800;
      color: var(--primary-dark);
    }

    .stat-label {
      font-size: 0.75rem;
      color: var(--text-muted);
    }

    .profile-edit-trigger {
      margin-top: 0.75rem;
    }

    .profile-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 1rem;
    }

    .profile-modal {
      width: 100%;
      max-width: 320px;
      padding: 1.5rem;
      text-align: center;
    }

    .profile-modal-header {
      margin-bottom: 0;
    }

    .profile-modal-avatar {
      width: 88px;
      height: 88px;
      border-radius: var(--radius-full);
      overflow: hidden;
      margin: 0 auto 0.75rem;
      border: 3px solid var(--primary-light);
    }

    .profile-modal-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .profile-modal-name {
      font-size: 1.125rem;
      font-weight: 800;
    }

    .profile-modal-email {
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .profile-modal-joined {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .profile-modal-stats {
      display: flex;
      justify-content: center;
      margin: 1rem 0;
      padding: 1rem 0;
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
    }

    .profile-modal-form {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-top: 1rem;
      text-align: left;
    }

    .profile-modal-actions {
      display: flex;
      gap: 0.5rem;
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

    .profile-main h3 {
      font-size: 1.125rem;
      font-weight: 800;
      margin-bottom: 1rem;
    }

    .empty-state {
      text-align: center;
      padding: 3rem 1rem;
      background: white;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow);
    }

    .empty-state h3 {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 0.5rem;
    }

    .empty-state p {
      color: var(--text-muted);
    }

    @media (max-width: 768px) {
      .profile-layout {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class ProfileComponent implements OnInit {
  authService = inject(AuthService);
  postService = inject(PostService);
  commentService = inject(CommentService);
  messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  profile = signal<UserProfile | null>(null);
  isOwnProfile = signal(false);
  profileUnavailable = signal(false);
  profileNotFound = signal(false);
  showEditModal = signal(false);
  editName = '';

  userPosts = computed(() => {
    const p = this.profile();
    if (!p) return [];
    const viewer = this.authService.getPostViewerContext();
    return this.postService.posts()
      .filter(post => post.userId === p.id)
      .filter(post => isPostActive(post, viewer))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  ngOnInit(): void {
    const userId = this.route.snapshot.paramMap.get('id') || this.authService.currentUser()?.id;
    if (!userId) return;

    const user = this.authService.getUserById(userId);
    if (!user) {
      this.profileNotFound.set(true);
      return;
    }

    if (isUserArchived(user) && !this.authService.isAdmin()) {
      this.profileUnavailable.set(true);
      return;
    }

    const profile = this.authService.getUserProfile(userId);
    if (profile) {
      this.profile.set(profile);
      this.isOwnProfile.set(userId === this.authService.currentUser()?.id);
    }
  }

  openEditModal(): void {
    this.editName = this.profile()?.name || '';
    this.showEditModal.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
  }

  saveProfile(): void {
    if (!this.editName.trim()) return;
    const result = this.authService.updateProfile({ name: this.editName });
    if (result.success) {
      this.closeEditModal();
      const userId = this.authService.currentUser()?.id;
      if (userId) {
        this.profile.set(this.authService.getUserProfile(userId));
      }
    }
  }

  onResolve(postId: string): void {
    const post = this.postService.getPostById(postId);
    if (post) {
      post.resolved ? this.postService.unresolvePost(postId) : this.postService.resolvePost(postId);
    }
  }

  onArchive(postId: string): void {
    if (confirm('Archive this post? It will be hidden from feeds but you can restore it from Archives.')) {
      this.postService.archivePost(postId);
    }
  }

  onMessage(post: Post): void {
    navigateToMessageFromPost(this.router, post);
  }

  onDeleteComment(commentId: string): void {
    this.commentService.deleteComment(commentId);
  }

  onAddComment(event: { postId: string; content: string }): void {
    this.commentService.addComment(event.postId, event.content);
  }
}
