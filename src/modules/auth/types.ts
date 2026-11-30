export type UserRole = 'superadmin' | 'admin' | 'member';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  departmentId?: string | null;
}

export const SUPERADMIN_EMAILS = ['tanbaobg@gmail.com', 'tanbaodl@gmail.com'] as const;

export function isSuperadminEmail(email?: string | null): boolean {
  if (!email) return false;
  return SUPERADMIN_EMAILS.includes(email.trim().toLowerCase() as (typeof SUPERADMIN_EMAILS)[number]);
}

export function resolveEffectiveRole(email: string, dbRole?: string | null): UserRole {
  if (isSuperadminEmail(email)) return 'superadmin';
  if (dbRole === 'admin' || dbRole === 'superadmin') return dbRole;
  return 'member';
}
