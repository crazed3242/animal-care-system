import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { PostService } from './post.service';
import { scrollAndHighlightPost } from '../utils/post-scroll';

/**
 * After navigation, scrolls to and highlights a post when `?postId=` is present.
 */
@Injectable({ providedIn: 'root' })
export class PostFocusService {
  private router = inject(Router);
  private postService = inject(PostService);

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.focusPostFromCurrentRoute());
  }

  private focusPostFromCurrentRoute(): void {
    const postId = this.getPostIdFromRoute();
    if (!postId) return;

    this.attemptFocus(postId, 25);
  }

  private attemptFocus(postId: string, remaining: number): void {
    const post = this.postService.getPostById(postId);
    if (post && scrollAndHighlightPost(postId)) {
      this.clearPostIdQueryParam();
      return;
    }

    if (remaining > 0) {
      window.setTimeout(() => this.attemptFocus(postId, remaining - 1), 150);
    }
  }

  private getPostIdFromRoute(): string | null {
    let route = this.router.routerState.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.snapshot.queryParamMap.get('postId');
  }

  private clearPostIdQueryParam(): void {
    void this.router.navigate([], {
      queryParams: { postId: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }
}
