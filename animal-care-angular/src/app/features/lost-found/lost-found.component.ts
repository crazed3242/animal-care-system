import { Component, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { PostService } from '../../core/services/post.service';
import { CommentService } from '../../core/services/comment.service';
import { MessageService } from '../../core/services/message.service';
import { PostCardComponent } from '../../shared/post-card/post-card.component';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { Post } from '../../core/models/post.model';
import { navigateToMessageFromPost } from '../../core/utils/message-navigation';
import { getFocusedPostId, withFocusedPost } from '../../core/utils/post-list-focus';
import { isPostActive } from '../../core/utils/post-visibility';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-lost-found',
  standalone: true,
  imports: [PostCardComponent, NavbarComponent],
  template: `
    <app-navbar />

    <div class="category-page">
      <div class="category-header">
        <div class="category-info">
          <h1>Lost & Found Pets</h1>
          <p>Help reunite pets with their families</p>
        </div>
      </div>

      <div class="category-filters">
        <button class="btn btn-sm" [class.btn-primary]="filter() === 'all'" [class.btn-outline]="filter() !== 'all'" (click)="filter.set('all')">All</button>
        <button class="btn btn-sm" [class.btn-primary]="filter() === 'lost'" [class.btn-outline]="filter() !== 'lost'" (click)="filter.set('lost')">Lost Only</button>
        <button class="btn btn-sm" [class.btn-primary]="filter() === 'found'" [class.btn-outline]="filter() !== 'found'" (click)="filter.set('found')">Found Only</button>
      </div>

      <div class="posts-grid">
        @for (post of filteredPosts(); track post.id) {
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
            <h3>No lost or found reports yet</h3>
            <p>Help by reporting a lost or found pet!</p>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .category-page {
      max-width: 800px;
      margin: 0 auto;
      padding: 1.5rem 1rem;
    }

    .category-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .category-header h1 {
      font-size: 1.75rem;
      font-weight: 800;
    }

    .category-header p {
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .category-filters {
      display: flex;
      gap: 0.375rem;
      margin-bottom: 1.25rem;
    }

    .posts-grid {
      display: flex;
      flex-direction: column;
    }

    .empty-state {
      text-align: center;
      padding: 3rem 1rem;
      background: white;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow);
    }

    .empty-icon {
      font-size: 3rem;
      display: block;
      margin-bottom: 1rem;
    }

    .empty-state h3 {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 0.5rem;
    }

    .empty-state p {
      color: var(--text-muted);
    }
  `]
})
export class LostFoundComponent {
  postService = inject(PostService);
  commentService = inject(CommentService);
  messageService = inject(MessageService);
  authService = inject(AuthService);
  private router = inject(Router);

  filter = signal<'all' | 'lost' | 'found'>('all');

  filteredPosts = computed(() => {
    const viewer = this.authService.getPostViewerContext();
    const posts = this.postService.posts()
      .filter(p => p.type === 'lost' || p.type === 'found')
      .filter(p => isPostActive(p, viewer));
    const f = this.filter();
    const filtered = f === 'all' ? posts : posts.filter(p => p.type === f);
    const sorted = [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return withFocusedPost(sorted, getFocusedPostId(this.router), id => this.postService.getPostById(id));
  });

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
