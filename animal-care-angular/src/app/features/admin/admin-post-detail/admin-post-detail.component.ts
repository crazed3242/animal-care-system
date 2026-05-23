import { Component, Input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Post, getPostImageUrls, isPostArchived } from '../../../core/models/post.model';

@Component({
  selector: 'app-admin-post-detail',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="admin-post-detail">
      <div class="admin-post-detail-badges">
        <span class="badge badge-{{ post.type }}">{{ post.type }}</span>
        @if (isPostArchived(post)) {
          <span class="badge badge-archived">Archived</span>
        }
        @if (post.resolved) {
          <span class="badge badge-resolved">Resolved</span>
        }
        @if (post.type === 'event' && post.eventStatus) {
          <span class="badge badge-event-{{ post.eventStatus }}">{{ post.eventStatus }}</span>
        }
        @if (post.type === 'adoption' && post.reservationStatus) {
          <span class="badge badge-status-{{ post.reservationStatus }}">{{ post.reservationStatus }}</span>
        }
      </div>

      <div class="event-detail-grid">
        <div class="event-detail-item">
          <span class="event-detail-label">Status</span>
          <span class="event-detail-value">
            @if (post.type === 'event' && post.eventStatus) { {{ post.eventStatus }} }
            @else if (post.resolved) { Resolved }
            @else if (isPostArchived(post)) { Archived }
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
        @if (post.petType) {
          <div class="event-detail-item">
            <span class="event-detail-label">Pet type</span>
            <span class="event-detail-value">{{ post.petType }}</span>
          </div>
        }
        @if (post.size) {
          <div class="event-detail-item">
            <span class="event-detail-label">Size</span>
            <span class="event-detail-value">{{ post.size }}</span>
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
        @if (post.type === 'event' && post.eventName) {
          <div class="event-detail-item event-detail-wide">
            <span class="event-detail-label">Event name</span>
            <span class="event-detail-value">{{ post.eventName }}</span>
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
        <div class="event-detail-item">
          <span class="event-detail-label">Posted by</span>
          <span class="event-detail-value">{{ post.userName }}</span>
        </div>
        <div class="event-detail-item">
          <span class="event-detail-label">Created</span>
          <span class="event-detail-value">{{ post.createdAt | date:'medium' }}</span>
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

      @if (postImages.length) {
        <div class="event-image-preview">
          <span class="event-detail-label">Attached images ({{ postImages.length }})</span>
          <div class="event-image-gallery">
            @for (url of postImages; track url) {
              <a [href]="url" target="_blank" rel="noopener noreferrer" class="event-image-link">
                <img [src]="url" [alt]="post.description" />
              </a>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-post-detail-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin-bottom: 1rem;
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
      background: var(--bg-secondary, #f9fafb);
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }

    .event-image-gallery {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.375rem;
    }

    .event-image-gallery img {
      width: 120px;
      height: 120px;
      object-fit: cover;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }
  `]
})
export class AdminPostDetailComponent {
  @Input({ required: true }) post!: Post;

  readonly isPostArchived = isPostArchived;

  get postImages(): string[] {
    return getPostImageUrls(this.post);
  }

  formatEventCategory(value: string): string {
    return value.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
}
