import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { PostService } from '../../core/services/post.service';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import {
  PostType,
  UrgencyLevel,
  EventCategory,
  PetType,
  PetSize,
  PetSex,
  MAX_POST_IMAGES
} from '../../core/models/post.model';

@Component({
  selector: 'app-create-post',
  standalone: true,
  imports: [FormsModule, NavbarComponent, RouterLink],
  template: `
    <app-navbar />

    <div class="create-page">
      <div class="create-container">
        <div class="create-header">
          <a routerLink="/feed" class="btn btn-ghost btn-sm">← Back to Feed</a>
          <h1>{{ pageTitle() }}</h1>
          <p>{{ pageDescription() }}</p>
        </div>

        @if (error()) {
          <div class="auth-error">{{ error() }}</div>
        }

        @if (success()) {
          <div class="success-msg">{{ success() }}</div>
        }

        <form class="create-form" (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label for="postType">Post Type *</label>
            <select id="postType" class="input-field" [(ngModel)]="selectedType" name="postType" required>
              @for (option of postTypeOptions; track option.value) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>

          <div class="form-group">
            <label for="imageFile">Photos (up to {{ maxPostImages }})</label>
            @if (imageUrls.length > 0) {
              <div class="image-previews">
                @for (url of imageUrls; track $index) {
                  <div class="image-preview-thumb">
                    <img [src]="url" alt="Preview {{ $index + 1 }}" />
                    <button type="button" class="remove-image" (click)="removeImage($index, $event)" aria-label="Remove photo">&times;</button>
                  </div>
                }
              </div>
            }
            @if (imageUrls.length < maxPostImages) {
              <div class="file-upload" (click)="fileInput.click()">
                <div class="upload-placeholder">
                  <span class="upload-icon">+</span>
                  <span>{{ imageUrls.length === 0 ? 'Click to upload photos' : 'Add more photos' }}</span>
                </div>
              </div>
            }
            <input #fileInput type="file" id="imageFile" accept="image/*" multiple class="file-input" (change)="onFilesSelected($event)" />
            <p class="upload-hint">Each image must be under 5MB. You can select multiple files at once.</p>
          </div>

          <div class="form-group">
            <label for="description">Description *</label>
            <textarea id="description" class="input-field" [(ngModel)]="description" name="description" placeholder="Describe the pet, situation, or animal..." required></textarea>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="location">{{ selectedType === 'event' ? 'Venue / Location *' : 'Location *' }}</label>
              <input id="location" type="text" class="input-field" [(ngModel)]="location" name="location" [placeholder]="selectedType === 'event' ? 'Venue, city, or full address' : 'City, area, or address'" required />
            </div>
            <div class="form-group">
              <label for="date">{{ selectedType === 'event' ? 'Event Start Date *' : 'Date *' }}</label>
              <input id="date" type="date" class="input-field" [(ngModel)]="date" name="date" required />
            </div>
          </div>

          <div class="form-group">
            <label for="contactInfo">Contact Info *</label>
            <input id="contactInfo" type="text" class="input-field" [(ngModel)]="contactInfo" name="contactInfo" placeholder="Phone number or email" required />
          </div>

          @if (selectedType === 'rescue') {
            <div class="form-group">
              <label for="urgencyLevel">Urgency Level *</label>
              <select id="urgencyLevel" class="input-field" [(ngModel)]="urgencyLevel" name="urgencyLevel" required>
                <option value="" disabled>Select urgency level</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          }

          @if (selectedType === 'adoption') {
            <div class="form-row">
              <div class="form-group">
                <label for="breed">Breed *</label>
                <input id="breed" type="text" class="input-field" [(ngModel)]="breed" name="breed" placeholder="e.g., Golden Retriever" />
              </div>
              <div class="form-group">
                <label for="age">Age *</label>
                <input id="age" type="text" class="input-field" [(ngModel)]="age" name="age" placeholder="e.g., 2 years" />
              </div>
            </div>
            <div class="form-group">
              <label for="healthCondition">Health Condition</label>
              <textarea id="healthCondition" class="input-field" [(ngModel)]="healthCondition" name="healthCondition" placeholder="Vaccination status, medical conditions..."></textarea>
            </div>
            <div class="form-group">
              <label for="adoptionRequirements">Adoption Requirements</label>
              <textarea id="adoptionRequirements" class="input-field" [(ngModel)]="adoptionRequirements" name="adoptionRequirements" placeholder="Home requirements, experience needed..."></textarea>
            </div>
          }

          @if (selectedType === 'adoption-seeking') {
            <div class="seeker-banner">
              Tell rescuers and pet owners what kind of companion you are hoping to find.
              Use your city or area for location — avoid posting your full home address.
            </div>
            <div class="form-group">
              <label for="petType">Pet Type *</label>
              <select id="petType" class="input-field" [(ngModel)]="petType" name="petType" required>
                <option value="" disabled>Select pet type</option>
                @for (option of petTypeOptions; track option.value) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="seekerBreed">Preferred Breed</label>
                <input id="seekerBreed" type="text" class="input-field" [(ngModel)]="breed" name="seekerBreed" placeholder="e.g., Shih Tzu, mixed small, or Any" />
              </div>
              <div class="form-group">
                <label for="seekerAge">Preferred Age</label>
                <input id="seekerAge" type="text" class="input-field" [(ngModel)]="age" name="seekerAge" placeholder="e.g., Puppy, 1–3 years, Senior OK" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="size">Preferred Size</label>
                <select id="size" class="input-field" [(ngModel)]="size" name="size">
                  <option value="">No preference</option>
                  @for (option of sizeOptions; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </div>
              <div class="form-group">
                <label for="sex">Preferred Sex</label>
                <select id="sex" class="input-field" [(ngModel)]="sex" name="sex">
                  <option value="">No preference</option>
                  @for (option of sexOptions; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </div>
            </div>
            <div class="form-group">
              <label for="seekerHealth">Health / Special Needs</label>
              <textarea id="seekerHealth" class="input-field" [(ngModel)]="healthCondition" name="seekerHealth" placeholder="e.g., OK with minor conditions, needs low-allergen coat..."></textarea>
            </div>
            <div class="form-group">
              <label for="seekerRequirements">Your Home &amp; Preferences</label>
              <textarea id="seekerRequirements" class="input-field" [(ngModel)]="adoptionRequirements" name="seekerRequirements" placeholder="Living situation, other pets, kids, experience..."></textarea>
            </div>
          }

          @if (selectedType === 'event') {
            <div class="event-banner">
              Proposed events appear in the feed immediately with a <strong>Pending Approval</strong> badge,
              and become officially highlighted once an admin approves them.
            </div>
            <div class="form-group">
              <label for="eventName">Event Name *</label>
              <input id="eventName" type="text" class="input-field" [(ngModel)]="eventName" name="eventName" placeholder="e.g., Spring Dog Show 2026" required />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="eventCategory">Event Category *</label>
                <select id="eventCategory" class="input-field" [(ngModel)]="eventCategory" name="eventCategory" required>
                  <option value="" disabled>Select a category</option>
                  @for (option of eventCategoryOptions; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </div>
              <div class="form-group">
                <label for="eventEndDate">Event End Date</label>
                <input id="eventEndDate" type="date" class="input-field" [(ngModel)]="eventEndDate" name="eventEndDate" [min]="date" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="organizerName">Organizer Name</label>
                <input id="organizerName" type="text" class="input-field" [(ngModel)]="organizerName" name="organizerName" placeholder="Defaults to your name" />
              </div>
              <div class="form-group">
                <label for="expectedAttendees">Expected Attendees</label>
                <input id="expectedAttendees" type="text" class="input-field" [(ngModel)]="expectedAttendees" name="expectedAttendees" placeholder="e.g., 50, 100+, open to all" />
              </div>
            </div>
          }

          <div class="form-actions">
            <button type="submit" class="btn btn-primary btn-lg" [disabled]="loading()">
              @if (loading()) {
                Posting...
              } @else {
                {{ selectedType === 'event' ? 'Submit Event Proposal' : 'Create Post' }}
              }
            </button>
            <a routerLink="/feed" class="btn btn-outline btn-lg">Cancel</a>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .create-page {
      max-width: 700px;
      margin: 0 auto;
      padding: 1.5rem 1rem;
    }

    .create-header {
      margin-bottom: 2rem;
    }

    .create-header h1 {
      font-size: 1.75rem;
      font-weight: 800;
      margin-top: 0.5rem;
    }

    .create-header p {
      color: var(--text-muted);
      margin-top: 0.25rem;
    }

    .auth-error {
      background: #FEE2E2;
      color: #DC2626;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      font-size: 0.875rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }

    .success-msg {
      background: #D1FAE5;
      color: #059669;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      font-size: 0.875rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }

    .create-form {
      background: white;
      padding: 1.5rem;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .form-group label {
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--text-secondary);
    }

    .file-upload {
      border: 2px dashed var(--border);
      border-radius: var(--radius);
      cursor: pointer;
      transition: var(--transition);
      overflow: hidden;
    }

    .file-upload:hover {
      border-color: var(--primary);
      background: var(--bg-secondary);
    }

    .file-input {
      display: none;
    }

    .upload-placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 2rem 1rem;
      color: var(--text-muted);
      gap: 0.5rem;
    }

    .upload-icon {
      font-size: 2rem;
      font-weight: 300;
      color: var(--primary);
    }

    .image-previews {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }

    .image-preview-thumb {
      position: relative;
      aspect-ratio: 1;
      border-radius: var(--radius);
      overflow: hidden;
    }

    .image-preview-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .upload-hint {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 0.375rem;
    }

    .remove-image {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      background: rgba(0,0,0,0.6);
      color: white;
      border: none;
      border-radius: var(--radius-full);
      width: 28px;
      height: 28px;
      font-size: 1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: var(--transition);
    }

    .remove-image:hover {
      background: var(--danger);
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .form-actions {
      display: flex;
      gap: 0.75rem;
      margin-top: 0.5rem;
    }

    .event-banner {
      background: #EDE9FE;
      color: #5B21B6;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      font-size: 0.8125rem;
      line-height: 1.45;
      border-left: 3px solid #7C3AED;
    }

    .event-banner strong {
      color: #4C1D95;
    }

    .seeker-banner {
      background: #FCE7F3;
      color: #9D174D;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      font-size: 0.8125rem;
      line-height: 1.45;
      border-left: 3px solid #DB2777;
    }

    @media (max-width: 600px) {
      .form-row {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class CreatePostComponent {
  private postService = inject(PostService);
  authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private routeType = this.route.snapshot.paramMap.get('type') as PostType | null;
  private isGenericCreatePage = this.routeType === null;
  postTypeOptions: { value: PostType; label: string }[] = [
    { value: 'lost', label: 'Lost Pet' },
    { value: 'found', label: 'Found Pet' },
    { value: 'rescue', label: 'Rescue Animal' },
    { value: 'adoption', label: 'Adoption (Pet Available)' },
    { value: 'adoption-seeking', label: 'Looking for Adoption' },
    { value: 'event', label: 'Propose Event / Program' }
  ];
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
    { value: 'any', label: 'Any size' }
  ];
  sexOptions: { value: PetSex; label: string }[] = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'any', label: 'Any' }
  ];
  eventCategoryOptions: { value: EventCategory; label: string }[] = [
    { value: 'dog-show', label: 'Dog Show' },
    { value: 'pet-show', label: 'Pet Show' },
    { value: 'adoption-drive', label: 'Adoption Drive' },
    { value: 'fundraiser', label: 'Fundraiser' },
    { value: 'workshop', label: 'Workshop / Training' },
    { value: 'vaccination-drive', label: 'Vaccination Drive' },
    { value: 'other', label: 'Other' }
  ];
  selectedType: PostType = this.routeType || 'lost';

  pageTitle = computed(() => {
    if (this.isGenericCreatePage) return 'Create Post';
    const titles: Record<PostType, string> = {
      lost: 'Report Lost Pet',
      found: 'Report Found Pet',
      rescue: 'Report Rescue Animal',
      adoption: 'Post Pet for Adoption',
      'adoption-seeking': 'Post: Looking for Adoption',
      event: 'Propose an Event or Program'
    };
    return titles[this.selectedType];
  });

  pageDescription = computed(() => {
    if (this.isGenericCreatePage) return 'Choose a post type and share details with the community';
    const descs: Record<PostType, string> = {
      lost: 'Help find your lost pet by providing details',
      found: 'Help reunite a found pet with its owner',
      rescue: 'Report an animal that needs urgent help',
      adoption: 'List a pet for adoption to find them a home',
      'adoption-seeking': 'Share what kind of pet you hope to adopt so rescuers and owners can reach out',
      event: 'Submit your dog show, pet show, fundraiser, or program for community review'
    };
    return descs[this.selectedType];
  });

  readonly maxPostImages = MAX_POST_IMAGES;
  imageUrls: string[] = [];
  description = '';
  location = '';
  date = new Date().toISOString().split('T')[0];
  contactInfo = '';
  urgencyLevel: UrgencyLevel | '' = '';
  petType: PetType | '' = '';
  breed = '';
  age = '';
  size: PetSize | '' = '';
  sex: PetSex | '' = '';
  healthCondition = '';
  adoptionRequirements = '';
  eventName = '';
  eventCategory: EventCategory | '' = '';
  eventEndDate = '';
  organizerName = '';
  expectedAttendees = '';

  error = signal('');
  success = signal('');
  loading = signal(false);

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const remaining = this.maxPostImages - this.imageUrls.length;
    if (remaining <= 0) {
      this.error.set(`You can attach up to ${this.maxPostImages} images per post`);
      input.value = '';
      return;
    }

    const files = Array.from(input.files).slice(0, remaining);
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        this.error.set('Only image files are allowed');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.error.set('Each image must be less than 5MB');
        continue;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (dataUrl && this.imageUrls.length < this.maxPostImages) {
          this.imageUrls = [...this.imageUrls, dataUrl];
        }
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }

  removeImage(index: number, event: Event): void {
    event.stopPropagation();
    this.imageUrls = this.imageUrls.filter((_, i) => i !== index);
  }

  onSubmit(): void {
    this.error.set('');
    this.success.set('');
    this.loading.set(true);

    const result = this.postService.createPost({
      type: this.selectedType,
      imageUrls: this.imageUrls.length ? this.imageUrls : undefined,
      description: this.description,
      location: this.location,
      date: this.date,
      contactInfo: this.contactInfo,
      urgencyLevel: this.urgencyLevel || undefined,
      petType: this.petType || undefined,
      breed: this.breed || undefined,
      age: this.age || undefined,
      size: this.size || undefined,
      sex: this.sex || undefined,
      healthCondition: this.healthCondition || undefined,
      adoptionRequirements: this.adoptionRequirements || undefined,
      eventName: this.eventName || undefined,
      eventCategory: this.eventCategory || undefined,
      eventEndDate: this.eventEndDate || undefined,
      organizerName: this.organizerName || undefined,
      expectedAttendees: this.expectedAttendees || undefined
    });

    this.loading.set(false);

    if (result.success) {
      const successMsg = this.selectedType === 'event'
        ? 'Event proposed! It will appear in the feed once an admin approves it.'
        : 'Post created successfully!';
      this.success.set(successMsg);
      const target =
        this.selectedType === 'event'
          ? '/events'
          : this.selectedType === 'adoption-seeking'
            ? '/looking-for-adoption'
            : this.selectedType === 'adoption'
              ? '/adoption'
              : '/feed';
      setTimeout(() => this.router.navigate([target]), 1200);
    } else {
      this.error.set(result.error || 'Failed to create post');
    }
  }
}
