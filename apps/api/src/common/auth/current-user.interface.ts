export interface CurrentUser {
  id: string;
  email?: string;
  role?: 'USER' | 'ADMIN';
  tier?: 'FREE' | 'PREMIUM';
}
