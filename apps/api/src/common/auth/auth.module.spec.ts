import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { AuthModule } from './auth.module.js';

describe('AuthModule', () => {
  it('succeeds onModuleInit in test and development environments without AUTH_SECRET', () => {
    const module = new AuthModule(new ConfigService({}));
    const originalEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'test';
      expect(() => module.onModuleInit()).not.toThrow();

      process.env.NODE_ENV = 'development';
      expect(() => module.onModuleInit()).not.toThrow();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('throws in production when AUTH_SECRET is missing or uses a dev default (fails closed)', () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.AUTH_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.AUTH_SECRET;

      expect(() => new AuthModule(new ConfigService({})).onModuleInit()).toThrow(
        /strong AUTH_SECRET/i,
      );

      expect(() =>
        new AuthModule(
          new ConfigService({
            AUTH_SECRET: 'career-switch-assistant-dev-secret-key-32-chars-long!',
          }),
        ).onModuleInit(),
      ).toThrow(/strong AUTH_SECRET/i);

      expect(() =>
        new AuthModule(new ConfigService({ AUTH_SECRET: 'short' })).onModuleInit(),
      ).toThrow(/strong AUTH_SECRET/i);
    } finally {
      process.env.NODE_ENV = originalEnv;
      if (originalSecret !== undefined) {
        process.env.AUTH_SECRET = originalSecret;
      }
    }
  });

  it('throws in staging or when NODE_ENV is unset without AUTH_SECRET (fails closed)', () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.AUTH_SECRET;
    try {
      delete process.env.AUTH_SECRET;

      process.env.NODE_ENV = 'staging';
      expect(() => new AuthModule(new ConfigService({})).onModuleInit()).toThrow(
        /strong AUTH_SECRET/i,
      );

      delete process.env.NODE_ENV;
      expect(() => new AuthModule(new ConfigService({})).onModuleInit()).toThrow(
        /strong AUTH_SECRET/i,
      );
    } finally {
      process.env.NODE_ENV = originalEnv;
      if (originalSecret !== undefined) {
        process.env.AUTH_SECRET = originalSecret;
      }
    }
  });

  it('succeeds in production and staging when a strong AUTH_SECRET is configured', () => {
    const strongSecret = 'a'.repeat(64);

    expect(() =>
      new AuthModule(
        new ConfigService({ NODE_ENV: 'production', AUTH_SECRET: strongSecret }),
      ).onModuleInit(),
    ).not.toThrow();

    expect(() =>
      new AuthModule(
        new ConfigService({ NODE_ENV: 'staging', AUTH_SECRET: strongSecret }),
      ).onModuleInit(),
    ).not.toThrow();
  });
});
