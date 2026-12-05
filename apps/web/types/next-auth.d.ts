import type { DefaultSession } from 'next-auth';
import type { UserRole, UserTier } from '@/lib/admin';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      apiToken?: string;
      role?: UserRole;
      tier?: UserTier;
    } & DefaultSession['user'];
  }

  interface User {
    id?: string;
    token?: string;
    role?: UserRole;
    tier?: UserTier;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    apiToken?: string;
    role?: UserRole;
    tier?: UserTier;
  }
}
