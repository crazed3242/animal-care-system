export type PostType = 'lost' | 'found' | 'rescue' | 'adoption' | 'adoption-seeking' | 'event';
export type UrgencyLevel = 'low' | 'medium' | 'high';
export type PetType = 'dog' | 'cat' | 'bird' | 'other';
export type PetSize = 'small' | 'medium' | 'large' | 'any';
export type PetSex = 'male' | 'female' | 'any';
export type ReservationStatus = 'available' | 'reserved' | 'adopted';
export type EventCategory =
  | 'dog-show'
  | 'pet-show'
  | 'fundraiser'
  | 'workshop'
  | 'adoption-drive'
  | 'vaccination-drive'
  | 'other';
export type EventStatus = 'proposed' | 'approved' | 'rejected';

/** Whether a post is hidden from active community feeds (recoverable via restore). */
export function isPostArchived(post: Pick<Post, 'archived'>): boolean {
  return post.archived === true;
}

/** Maximum number of images that can be attached to a single post. */
export const MAX_POST_IMAGES = 10;

/**
 * Returns all image URLs for a post, including legacy single-image posts.
 */
export function getPostImageUrls(post: Pick<Post, 'imageUrl' | 'imageUrls'>): string[] {
  if (post.imageUrls?.length) return post.imageUrls;
  if (post.imageUrl) return [post.imageUrl];
  return [];
}

/** Human-readable label for post type badges. */
export function formatPostTypeLabel(type: PostType): string {
  const labels: Record<PostType, string> = {
    lost: 'Lost',
    found: 'Found',
    rescue: 'Rescue',
    adoption: 'For Adoption',
    'adoption-seeking': 'Looking for Adoption',
    event: 'Event'
  };
  return labels[type];
}

export function formatPetTypeLabel(value: PetType): string {
  const labels: Record<PetType, string> = {
    dog: 'Dog',
    cat: 'Cat',
    bird: 'Bird',
    other: 'Other'
  };
  return labels[value];
}

export function formatPetSizeLabel(value: PetSize): string {
  const labels: Record<PetSize, string> = {
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
    any: 'Any size'
  };
  return labels[value];
}

export function formatPetSexLabel(value: PetSex): string {
  const labels: Record<PetSex, string> = {
    male: 'Male',
    female: 'Female',
    any: 'Any'
  };
  return labels[value];
}

export interface Post {
  id: string;
  type: PostType;
  userId: string;
  userName: string;
  userAvatarUrl: string;
  /** @deprecated Use imageUrls. Kept for posts created before multi-image support. */
  imageUrl?: string;
  imageUrls?: string[];
  description: string;
  location: string;
  date: string;
  contactInfo: string;
  resolved: boolean;
  urgencyLevel?: UrgencyLevel;
  petType?: PetType;
  breed?: string;
  age?: string;
  size?: PetSize;
  sex?: PetSex;
  healthCondition?: string;
  adoptionRequirements?: string;
  reservationStatus?: ReservationStatus;
  reservedBy?: string;
  reservedByName?: string;
  reservedAt?: string;
  reservationId?: string;
  eventName?: string;
  eventCategory?: EventCategory;
  eventEndDate?: string;
  organizerName?: string;
  expectedAttendees?: string;
  eventStatus?: EventStatus;
  eventDecidedBy?: string;
  eventDecidedAt?: string;
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  createdAt: string;
  updatedAt: string;
  version?: number;
}

export interface CreatePostRequest {
  type: PostType;
  imageUrls?: string[];
  description: string;
  location: string;
  date: string;
  contactInfo: string;
  urgencyLevel?: UrgencyLevel;
  petType?: PetType;
  breed?: string;
  age?: string;
  size?: PetSize;
  sex?: PetSex;
  healthCondition?: string;
  adoptionRequirements?: string;
  eventName?: string;
  eventCategory?: EventCategory;
  eventEndDate?: string;
  organizerName?: string;
  expectedAttendees?: string;
}
