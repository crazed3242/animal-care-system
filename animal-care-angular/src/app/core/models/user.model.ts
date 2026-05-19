/** Whether a user account is deactivated (hidden from the app, login blocked). */
export function isUserArchived(user: Pick<User, 'archived'>): boolean {
  return user.archived === true;
}

export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  avatarUrl: string;
  role: 'admin' | 'user';
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  role: 'admin' | 'user';
  createdAt: string;
  postCount: number;
  archived?: boolean;
  archivedAt?: string;
  archiveReason?: string;
}
