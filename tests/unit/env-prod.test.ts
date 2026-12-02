import { afterEach, describe, expect, it } from 'vitest';
import { env } from '@/lib/server/env';

// Phase 6, lot 6.1, critère 3 : en production, aucun pilote local ni faux service.
const saved = { ...process.env };
const prod = {
  NODE_ENV: 'production', DATABASE_URL: 'postgres://x@localhost/x', APP_SECRET: 'x'.repeat(40),
  STORAGE_DRIVER: 'supabase', SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_SECRET_KEY: 's'.repeat(30),
  MAIL_DRIVER: 'resend', RESEND_API_KEY: 're_xxxxxxxxxxxx',
};
function withEnv(extra: Record<string, string | undefined>) {
  for (const k of Object.keys(process.env)) delete process.env[k];
  Object.assign(process.env, prod, extra);
  for (const [k, v] of Object.entries(extra)) if (v === undefined) delete process.env[k];
}

describe('configuration de production', () => {
  afterEach(() => {
    for (const k of Object.keys(process.env)) delete process.env[k];
    Object.assign(process.env, saved);
  });

  it('accepte une configuration de production complète', () => {
    withEnv({});
    expect(env().NODE_ENV).toBe('production');
  });

  it.each([
    ['emails locaux', { MAIL_DRIVER: 'local' }],
    ['stockage local', { STORAGE_DRIVER: 'local' }],
    ['faux Stripe', { STRIPE_API_BASE: 'http://127.0.0.1:54530' }],
    ['faux Google', { GOOGLE_AUTH_URL: 'http://127.0.0.1:54520/auth' }],
  ])('refuse en production : %s', (_label, extra) => {
    withEnv(extra);
    expect(() => env()).toThrow();
  });

  it('la recette explicite (ALLOW_LOCAL_DRIVERS) garde ses pilotes de test', () => {
    withEnv({ MAIL_DRIVER: 'local', STORAGE_DRIVER: 'local', STRIPE_API_BASE: 'http://127.0.0.1:54530', ALLOW_LOCAL_DRIVERS: '1' });
    expect(env().MAIL_DRIVER).toBe('local');
  });
});
