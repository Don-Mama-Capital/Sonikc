import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { describe as describeError, logError, logInfo, redact } from '@/lib/server/log';

// Phase 6, lot 6.2, critère 1 : journaux sans données personnelles (emails, adresses IP) ni secrets.
describe('journaux nettoyés', () => {
  afterEach(() => vi.restoreAllMocks());

  it('retire emails, adresses IP, secrets, jetons et identifiants d’adresse', () => {
    const raw = [
      'acheteur lea.martin+test@exemple.fr depuis 92.184.105.7 et 2a01:cb00:8a3:1200::1',
      'clé sk_live_51AbCdEf123 sk_test_9zZ rk_test_x1 whsec_AbC123/= re_AbCdEfGh_12345',
      'jeton eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig Authorization: Bearer abc.def-ghi',
      'base postgres://postgres.abcd:MotDePasse!@aws-0-eu-west-3.pooler.supabase.com:5432/postgres',
    ].join('\n');
    const out = redact(raw);
    for (const leak of ['lea.martin', '92.184.105.7', '2a01:cb00', 'sk_live_', 'sk_test_9zZ', 'rk_test_', 'whsec_', 're_AbCd', 'eyJhbGci', 'abc.def-ghi', 'MotDePasse']) {
      expect(out).not.toContain(leak);
    }
    expect(out).toContain('[email]');
    expect(out).toContain('[ip]');
    expect(out).toContain('postgres://[identifiants]@aws-0-eu-west-3.pooler.supabase.com');
  });

  it('garde ce qui sert au diagnostic : contexte, identifiants techniques, pile', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('Refus de paiement pour lea@exemple.fr');
    logError('remboursement', err, 'ord_123', 42);
    const printed = spy.mock.calls.flat().join(' ');
    expect(printed).toContain('[erreur] remboursement ord_123 42');
    expect(printed).toContain('Error: Refus de paiement pour [email]');
    expect(printed).toMatch(/at .*log\.test\.ts/);
    expect(printed).not.toContain('lea@exemple.fr');
    expect(describeError('texte brut 10.0.0.1')).toBe('texte brut [ip]');
  });

  it('les informations sont nettoyées aussi, données comprises', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logInfo('ménage', { compte: 'a@b.fr', supprimés: 3 });
    expect(spy.mock.calls[0][0]).toBe('ménage {"compte":"[email]","supprimés":3}');
  });

  it('aucun appel direct à console.* dans l’app et le worker (sauf le module de journaux et le mail de développement)', async () => {
    const files: string[] = [];
    const walk = async (dir: string) => {
      for (const d of await readdir(dir, { withFileTypes: true })) {
        const p = path.join(dir, d.name);
        if (d.isDirectory()) await walk(p);
        else if (/\.(ts|tsx)$/.test(d.name)) files.push(p);
      }
    };
    await walk(path.resolve('src'));
    await walk(path.resolve('worker'));
    const offenders: string[] = [];
    for (const f of files) {
      const rel = path.relative(process.cwd(), f);
      if (rel === path.join('src', 'lib', 'server', 'log.ts')) continue;
      (await readFile(f, 'utf8')).split('\n').forEach((line, i) => {
        if (!/console\.(log|error|warn|info|debug)\(/.test(line)) return;
        if (rel === path.join('src', 'lib', 'server', 'mail.ts') && line.includes("e.NODE_ENV === 'development'")) return;
        offenders.push(`${rel}:${i + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
