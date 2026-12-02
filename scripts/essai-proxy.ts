import { timingSafeEqual } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

/**
 * Essai libre par le propriétaire (docs/recette.md, E1 à E7) : porte d'entrée de l'adresse publique temporaire.
 * - Tout est protégé par le mot de passe du propriétaire (ESSAI_PASSWORD) : le dépôt est public, les liens aussi.
 * - /_boite : la boîte mail de test (les emails ne partent pas, ils sont lisibles ici).
 * - Le reste est relayé tel quel à l'app (port 3200). L'app n'est pas modifiée.
 */
const PASSWORD = process.env.ESSAI_PASSWORD ?? '';
const PORT = Number(process.env.ESSAI_PORT ?? 3300);
const TARGET = { host: '127.0.0.1', port: Number(process.env.ESSAI_TARGET_PORT ?? 3200) };
const MAIL_DIR = path.resolve(process.env.MAIL_DIR ?? '.data/recette/mail');
if (PASSWORD.length < 8) throw new Error('ESSAI_PASSWORD manquant ou trop court (8 caractères au moins)');

export function allowed(header: string | undefined, password = PASSWORD) {
  if (!header?.startsWith('Basic ')) return false;
  const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
  const given = Buffer.from(decoded.slice(decoded.indexOf(':') + 1));
  const expected = Buffer.from(password);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const linkify = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`);

type Mail = { to: string; subject: string; text: string; sentAt: string; tag: string };
export async function mailbox(filter: string | null) {
  const mails: Mail[] = [];
  for (const f of await readdir(MAIL_DIR).catch(() => [] as string[])) {
    if (!f.endsWith('.json')) continue;
    const m = JSON.parse(await readFile(path.join(MAIL_DIR, f), 'utf8')) as Mail;
    if (!filter || m.to.toLowerCase().includes(filter.toLowerCase())) mails.push(m);
  }
  mails.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const when = (d: string) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'medium' });
  const items = mails.map((m) => `<article><p class="meta">${esc(when(m.sentAt))} · à <b>${esc(m.to)}</b></p>
    <h2>${esc(m.subject)}</h2><pre>${linkify(m.text)}</pre></article>`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boîte mail de test</title><style>
body{font:15px/1.45 system-ui,sans-serif;margin:0 auto;max-width:760px;padding:16px;color:#111}
form{display:flex;gap:8px;margin:12px 0}input{flex:1;padding:8px;font:inherit}button,a.btn{padding:8px 12px;font:inherit}
article{border:1px solid #ddd;border-radius:8px;padding:12px;margin:12px 0}h2{font-size:16px;margin:4px 0}
.meta{color:#555;font-size:13px;margin:0}pre{white-space:pre-wrap;word-break:break-word;font:inherit;margin:8px 0 0}
</style></head><body><h1>Boîte mail de test</h1>
<p>Aucun email ne part vraiment pendant l'essai : ils arrivent ici, le plus récent en haut.</p>
<form><input name="a" placeholder="Filtrer par adresse" value="${esc(filter ?? '')}"><button>Filtrer</button><a class="btn" href="/_boite">Tout</a></form>
${items || '<p>Aucun email pour l’instant. Recharge la page après une action.</p>'}</body></html>`;
}

export function start() {
  const server = http.createServer(async (req, res) => {
    if (!allowed(req.headers.authorization)) {
      res.writeHead(401, { 'www-authenticate': 'Basic realm="Essai Sonikc", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8' });
      res.end('Mot de passe de l’essai demandé.');
      return;
    }
    const url = new URL(req.url ?? '/', 'http://essai');
    if (url.pathname === '/_boite') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(await mailbox(url.searchParams.get('a')));
      return;
    }
    const headers = { ...req.headers };
    delete headers.authorization; // le mot de passe de l'essai ne va pas jusqu'à l'app
    const up = http.request({ ...TARGET, method: req.method, path: req.url, headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    });
    up.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }); res.end('App indisponible, réessaie dans un instant.'); });
    req.pipe(up);
  });
  server.listen(PORT, () => console.log(`Porte de l'essai prête (port ${PORT}).`));
  return server;
}

if (process.argv[1]?.endsWith('essai-proxy.ts')) start();
