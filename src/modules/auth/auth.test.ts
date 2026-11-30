import { describe, expect, it } from 'vitest';
import { isSuperadminEmail, resolveEffectiveRole } from './types';

describe('auth role resolution', () => {
  it('recognizes tanbaobg@gmail.com and tanbaodl@gmail.com as superadmin', () => {
    expect(isSuperadminEmail('tanbaobg@gmail.com')).toBe(true);
    expect(isSuperadminEmail('TANBAODL@GMAIL.COM')).toBe(true);
    expect(isSuperadminEmail('other@bagia.edu.vn')).toBe(false);
  });

  it('overrides dbRole to superadmin for privileged emails', () => {
    expect(resolveEffectiveRole('tanbaobg@gmail.com', 'member')).toBe('superadmin');
    expect(resolveEffectiveRole('tanbaodl@gmail.com', 'admin')).toBe('superadmin');
    expect(resolveEffectiveRole('teacher@bagia.edu.vn', 'admin')).toBe('admin');
    expect(resolveEffectiveRole('teacher@bagia.edu.vn', null)).toBe('member');
  });
});
