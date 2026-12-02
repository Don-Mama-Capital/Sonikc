import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

// Essai libre (docs/recette.md, E2 et E3) : la porte exige le mot de passe et montre la boîte mail de test.
let proxy: typeof import('../../scripts/essai-proxy');
beforeAll(async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'boite-'));
  await writeFile(path.join(dir, '1.json'), JSON.stringify({ to: 'recette+moi@sonikc.test', tag: 'login_code',
    subject: 'Ton code Sonikc : 123456', text: 'Code 123456 <b>\nhttps://exemple.test/commande/abc', sentAt: '2026-12-02T12:00:00Z' }));
  await writeFile(path.join(dir, '2.json'), JSON.stringify({ to: 'recette+autre@sonikc.test', tag: 'order',
    subject: 'Ta commande', text: 'Merci', sentAt: '2026-12-02T12:05:00Z' }));
  process.env.ESSAI_PASSWORD = 'mot-de-passe-essai';
  process.env.MAIL_DIR = dir;
  proxy = await import('../../scripts/essai-proxy');
});

const basic = (pwd: string) => `Basic ${Buffer.from(`essai:${pwd}`).toString('base64')}`;

describe('essai libre : porte protégée', () => {
  it('refuse sans mot de passe ou avec un mauvais, accepte le bon (identifiant libre)', () => {
    expect(proxy.allowed(undefined)).toBe(false);
    expect(proxy.allowed(basic('mauvais'))).toBe(false);
    expect(proxy.allowed(basic('mot-de-passe-essai-et-plus'))).toBe(false);
    expect(proxy.allowed(basic('mot-de-passe-essai'))).toBe(true);
    expect(proxy.allowed(`Basic ${Buffer.from('nimporte:mot-de-passe-essai').toString('base64')}`)).toBe(true);
  });

  it('boîte mail : la plus récente en haut, filtre par adresse, texte échappé et liens cliquables', async () => {
    const all = await proxy.mailbox(null);
    expect(all.indexOf('Ta commande')).toBeLessThan(all.indexOf('Ton code Sonikc'));
    expect(all).toContain('&lt;b&gt;');
    expect(all).toContain('<a href="https://exemple.test/commande/abc">');
    const one = await proxy.mailbox('autre');
    expect(one).toContain('Ta commande');
    expect(one).not.toContain('Ton code Sonikc');
  });
});
