import { afterEach, describe, expect, it } from 'vitest';
import {
  getConfiguredAdminEmails,
  getPrimaryAdminEmail,
  isConfiguredAdminEmail,
  parseAdminEmails,
} from './admin-config.js';

describe('admin-config', () => {
  const originalAdminEmail = process.env.ADMIN_EMAIL;
  const originalAdminEmails = process.env.ADMIN_EMAILS;

  afterEach(() => {
    if (originalAdminEmail === undefined) {
      delete process.env.ADMIN_EMAIL;
    } else {
      process.env.ADMIN_EMAIL = originalAdminEmail;
    }
    if (originalAdminEmails === undefined) {
      delete process.env.ADMIN_EMAILS;
    } else {
      process.env.ADMIN_EMAILS = originalAdminEmails;
    }
  });

  it('parses and deduplicates normalized admin emails', () => {
    expect(
      parseAdminEmails(' Admin@Example.com, ops@example.com; ADMIN@example.com '),
    ).toEqual(['admin@example.com', 'ops@example.com']);
  });

  it('reads ADMIN_EMAIL and ADMIN_EMAILS from env and matches case-insensitively', () => {
    process.env.ADMIN_EMAIL = 'Primary@Example.com';
    process.env.ADMIN_EMAILS = 'secondary@example.com, primary@example.com';

    expect(getConfiguredAdminEmails()).toEqual([
      'secondary@example.com',
      'primary@example.com',
    ]);
    expect(getPrimaryAdminEmail()).toBe('secondary@example.com');
    expect(isConfiguredAdminEmail('PRIMARY@example.com')).toBe(true);
    expect(isConfiguredAdminEmail('other@example.com')).toBe(false);
  });

  it('returns empty list when no admin env variables are set', () => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_EMAILS;

    expect(getConfiguredAdminEmails()).toEqual([]);
    expect(getPrimaryAdminEmail()).toBeNull();
    expect(isConfiguredAdminEmail('admin@example.com')).toBe(false);
  });
});
