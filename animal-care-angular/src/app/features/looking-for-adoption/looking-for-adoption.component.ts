import { Component, inject, computed, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PostService } from '../../core/services/post.service';
import { CommentService } from '../../core/services/comment.service';
import { AuthService } from '../../core/services/auth.service';
import { PostCardComponent } from '../../shared/post-card/post-card.component';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { Post, PetType, PetSize } from '../../core/models/post.model';
import { navigateToMessageFromPost } from '../../core/utils/message-navigation';
import { getFocusedPostId, withFocusedPost } from '../../core/utils/post-list-focus';
import { isPostActive } from '../../core/utils/post-visibility';

@Component({
  selector: 'app-looking-for-adoption',
  standalone: true,
  imports: [PostCardComponent, NavbarComponent, RouterLink],
  template: `
    <app-navbar />

    <div class="category-page">
      <div class="category-header">
        <div class="category-info">
          <h1>People Looking to Adopt</h1>
          <p>
            Browse adopters searching for a pet. Have a match?
            <strong>Message</strong> them to connect directly.
          </p>
        </div>
        <a routerLink="/create-post/adoption-seeking" class="btn btn-primary">
          + Post: Looking for Adoption
        </a>
      </div>

      <div class="filters card">
        <div class="filter-group">
          <span class="filter-label">Pet type</span>
          <div class="filter-buttons">
            <button
              class="btn btn-sm"
              [class.btn-primary]="petTypeFilter() === 'all'"
              [class.btn-outline]="petTypeFilter() !== 'all'"
              (click)="petTypeFilter.set('all')"
            >All</button>
            @for (option of petTypeOptions; track option.value) {
              <button
                class="btn btn-sm"
                [class.btn-primary]="petTypeFilter() === option.value"
                [class.btn-outline]="petTypeFilter() !== option.value"
                (click)="petTypeFilter.set(option.value)"
              >{{ option.label }}</button>
            }
          </div>
        </div>
        <div class="filter-group">
          <span class="filter-label">Size</span>
          <div class="filter-buttons">
            <button
              class="btn btn-sm"
              [class.btn-primary]="sizeFilter() === 'all'"
              [class.btn-outline]="sizeFilter() !== 'all'"
              (click)="sizeFilter.set('all')"
            >All</button>
            @for (option of sizeOptions; track option.value) {
              <button
                class="btn btn-sm"
                [class.btn-primary]="sizeFilter() === option.value"
                [class.btn-outline]="sizeFilter() !== option.value"
                (click)="sizeFilter.set(option.value)"
              >{{ option.label }}</button>
            }
          </div>
        </div>
        <input
          class="input-field"
          type="search"
          placeholder="Search by description, breed, location..."
          [value]="searchQuery()"
          (input)="onSearchInput($event)"
        />
      </div>

      <div class="page-tabs">
        <a routerLink="/adoption" class="btn btn-outline btn-sm">Pets for Adoption</a>
        <span class="tab-active">People Looking to Adopt</span>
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
            <h3>No one is looking yet</h3>
            <p>Be the first to post what kind of pet you would love to adopt!</p>
            <a routerLink="/create-post/adoption-seeking" class="btn btn-primary">
              Post: Looking for Adoption
            </a>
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
      align-items: flex-start;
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
      line-height: 1.45;
    }

    .filters {
      padding: 1rem;
      margin-bottom: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .filter-label {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .filter-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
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

    .empty-state h3 {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 0.5rem;
    }

    .empty-state p {
      color: var(--text-muted);
      margin-bottom: 1.25rem;
    }
  `]
})
export class LookingForAdoptionComponent {
  postService = inject(PostService);
  commentService = inject(CommentService);
  authService = inject(AuthService);
  private router = inject(Router);

  petTypeFilter = signal<PetType | 'all'>('all');
  sizeFilter = signal<PetSize | 'all'>('all');
  searchQuery = signal('');

  petTypeOptions: { value: PetType; label: string }[] = [
    { value: 'dog', label: 'Dog' },
    { value: 'cat', label: 'Cat' },
    { value: 'bird', label: 'Bird' },
    { value: 'other', label: 'Other' }
  ];

  sizeOptions: { value: PetSize; label: string }[] = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
    { value: 'any', label: 'Any' }
  ];

  filteredPosts = computed(() => {
    const viewer = this.authService.getPostViewerContext();
    const petType = this.petTypeFilter();
    const size = this.sizeFilter();
    const q = this.searchQuery().trim().toLowerCase();

    const sorted = this.postService.posts()
      .filter(p => p.type === 'adoption-seeking')
      .filter(p => isPostActive(p, viewer))
      .filter(p => petType === 'all' || p.petType === petType)
      .filter(p => size === 'all' || p.size === size || !p.size || p.size === 'any')
      .filter(p => {
        if (!q) return true;
        const text = [
          p.description,
          p.location,
          p.userName,
          p.contactInfo,
          p.breed,
          p.age,
          p.petType,
          p.healthCondition,
          p.adoptionRequirements
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return text.includes(q);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return withFocusedPost(sorted, getFocusedPostId(this.router), id => this.postService.getPostById(id));
  });

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchQuery.set(target?.value ?? '');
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
