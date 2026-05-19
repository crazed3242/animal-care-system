import type { User } from '../models/user.model';
import { isUserArchived } from '../models/user.model';

export interface UserViewerContext {
  viewerId?: string | null;
  isAdmin?: boolean;
}

/**
 * Whether a user account is active in the community (not admin-deactivated).
 */
export function isUserActive(user: User): boolean {
  return !isUserArchived(user);
}

/**
 * Whether a profile may be shown to the current viewer.
 * Archived accounts are visible only to admins.
 */
export function canViewUserProfile(user: User, ctx: UserViewerContext): boolean {
  if (!isUserArchived(user)) {
    return true;
  }
  return !!ctx.isAdmin;
}
