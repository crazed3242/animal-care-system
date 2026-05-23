import { Component, inject, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getFocusedPostId, withFocusedPost } from '../../core/utils/post-list-focus';
import { PostService } from '../../core/services/post.service';
import { CommentService } from '../../core/services/comment.service';
import { MessageService } from '../../core/services/message.service';
import { PostCardComponent } from '../../shared/post-card/post-card.component';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { Post } from '../../core/models/post.model';
import { navigateToMessageFromPost } from '../../core/utils/message-navigation';
import { isPostActive } from '../../core/utils/post-visibility';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-adoption',
  standalone: true,
  imports: [PostCardComponent, NavbarComponent, RouterLink],
  template: `
    <app-navbar />

    <div class="category-page">
      <div class="category-header">
        <div class="category-info">
          <h1>Pets for Adoption</h1>
          <p>Find your perfect companion. Use <strong>Submit adoption request</strong> to apply; <strong>Message</strong> is for questions only.</p>
        </div>
        <a routerLink="/create-post/adoption" class="btn btn-primary">+ Post Pet for Adoption</a>
      </div>

      <div class="page-tabs">
        <span class="tab-active">Pets for Adoption</span>
        <a routerLink="/looking-for-adoption" class="btn btn-outline btn-sm">People Looking to Adopt</a>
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
            <h3>No adoption listings yet</h3>
            <p>List a pet for adoption and find them a loving home!</p>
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
      max-width: 36rem;
    }

    .page-tabs {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }

    .tab-active {
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--primary-dark);
      padding: 0.375rem 0.75rem;
      background: var(--bg-secondary);
      border-radius: var(--radius);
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
export class AdoptionComponent {
  postService = inject(PostService);
  commentService = inject(CommentService);
  messageService = inject(MessageService);
  authService = inject(AuthService);
  private router = inject(Router);

  filteredPosts = computed(() => {
    const viewer = this.authService.getPostViewerContext();
    const sorted = this.postService.posts()
      .filter(p => p.type === 'adoption')
      .filter(p => isPostActive(p, viewer))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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
