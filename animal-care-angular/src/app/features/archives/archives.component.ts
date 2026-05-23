import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getFocusedPostId, withFocusedPost } from '../../core/utils/post-list-focus';
import { PostService } from '../../core/services/post.service';
import { AuthService } from '../../core/services/auth.service';
import { PostCardComponent } from '../../shared/post-card/post-card.component';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { Post, PostType } from '../../core/models/post.model';
import { canViewArchivedPost } from '../../core/utils/post-visibility';

@Component({
  selector: 'app-archives',
  standalone: true,
  imports: [PostCardComponent, NavbarComponent, RouterLink],
  template: `
    <app-navbar />

    <div class="archives-page">
      <div class="archives-header">
        <div>
          <h1>Archives</h1>
          <p class="archives-subtitle">
            Posts you archived are hidden from the community but can be restored anytime.
          </p>
        </div>
        <a routerLink="/feed" class="btn btn-outline">Back to Feed</a>
      </div>

      <div class="archives-toolbar card">
        <div class="filter-buttons">
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'all'" [class.btn-outline]="filter() !== 'all'" (click)="filter.set('all')">All</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'lost'" [class.btn-outline]="filter() !== 'lost'" (click)="filter.set('lost')">Lost</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'found'" [class.btn-outline]="filter() !== 'found'" (click)="filter.set('found')">Found</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'rescue'" [class.btn-outline]="filter() !== 'rescue'" (click)="filter.set('rescue')">Rescue</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'adoption'" [class.btn-outline]="filter() !== 'adoption'" (click)="filter.set('adoption')">Adoption</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'adoption-seeking'" [class.btn-outline]="filter() !== 'adoption-seeking'" (click)="filter.set('adoption-seeking')">Looking</button>
          <button class="btn btn-sm" [class.btn-primary]="filter() === 'event'" [class.btn-outline]="filter() !== 'event'" (click)="filter.set('event')">Events</button>
        </div>
        <input
          class="input-field"
          type="search"
          placeholder="Search archived posts..."
          [value]="searchQuery()"
          (input)="onSearchInput($event)"
        />
      </div>

      @for (post of filteredPosts(); track post.id) {
        <app-post-card
          [post]="post"
          [archiveMode]="true"
          (restore)="onRestore($event)"
        />
      } @empty {
        <div class="empty-state card">
          <h3>No archived posts</h3>
          <p>When you archive a post, it will appear here. Archived posts are hidden from feeds but not deleted.</p>
          <a routerLink="/feed" class="btn btn-primary">Go to Feed</a>
        </div>
      }
    </div>
  `,
  styles: [`
    .archives-page {
      max-width: 800px;
      margin: 0 auto;
      padding: 1.5rem 1rem;
    }

    .archives-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .archives-header h1 {
      font-size: 1.75rem;
      font-weight: 800;
      margin-bottom: 0.25rem;
    }

    .archives-subtitle {
      color: var(--text-muted);
      font-size: 0.9375rem;
    }

    .archives-toolbar {
      padding: 1rem;
      margin-bottom: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .filter-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
    }

    .empty-state {
      padding: 2.5rem 1.5rem;
      text-align: center;
    }

    .empty-state h3 {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 0.5rem;
    }

    .empty-state p {
      color: var(--text-muted);
      margin-bottom: 1rem;
    }

    @media (max-width: 640px) {
      .archives-header {
        flex-direction: column;
      }
    }
  `]
})
export class ArchivesComponent {
  postService = inject(PostService);
  authService = inject(AuthService);
  private router = inject(Router);

  filter = signal<PostType | 'all'>('all');
  searchQuery = signal('');

  filteredPosts = computed(() => {
    const me = this.authService.currentUser();
    const viewer = { viewerId: me?.id, isAdmin: this.authService.isAdmin() };
    const posts = this.postService.posts().filter(p => canViewArchivedPost(p, viewer));
    const f = this.filter();
    const q = this.searchQuery().trim().toLowerCase();
    const typeFiltered = f === 'all' ? posts : posts.filter(p => p.type === f);
    const searchFiltered = q
      ? typeFiltered.filter(p => {
          const text = [p.description, p.location, p.userName, p.breed, p.eventName]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return text.includes(q);
        })
      : typeFiltered;

    const sorted = [...searchFiltered].sort((a, b) => {
      const aTime = a.archivedAt || a.updatedAt;
      const bTime = b.archivedAt || b.updatedAt;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });
    return withFocusedPost(sorted, getFocusedPostId(this.router), id => this.postService.getPostById(id));
  });

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchQuery.set(target?.value ?? '');
  }

  onRestore(postId: string): void {
    if (confirm('Restore this post to the community feeds?')) {
      this.postService.restorePost(postId);
    }
  }
}
