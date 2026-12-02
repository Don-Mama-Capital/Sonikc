/**
 * Essai libre par le propriétaire (docs/recette.md, E1) : annonce l'adresse en commentaire sur la PR, garde l'essai ouvert
 * jusqu'à l'heure prévue ou jusqu'au retrait de l'étiquette « essai-libre », puis rend la main (fermeture et nettoyage :
 * étapes suivantes du workflow). Le mot de passe n'est jamais écrit : seul le propriétaire le connaît.
 */
const PUBLIC_URL = process.env.PUBLIC_URL;
if (!PUBLIC_URL) throw new Error('variable PUBLIC_URL manquante');
const HOURS = Math.min(Math.max(Number(process.env.HEURES || 3), 0.25), 5);
const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER, TUNNEL_SERVICE } = process.env;
const api = (p: string, init?: RequestInit) => fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${p}`, {
  ...init, headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
});
const hour = (d: Date) => d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });

async function comment(body: string) {
  console.log(`\n${body}\n`);
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY || !PR_NUMBER) return;
  const r = await api(`/issues/${PR_NUMBER}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  if (!r.ok) console.log(`Commentaire refusé par GitHub (${r.status}).`);
}

/** Le propriétaire ferme l'essai plus tôt en retirant l'étiquette. */
async function labelRemoved() {
  if (!GITHUB_TOKEN || !PR_NUMBER) return false;
  const r = await api(`/issues/${PR_NUMBER}/labels`).catch(() => null);
  if (!r?.ok) return false;
  const labels = await r.json() as { name: string }[];
  return !labels.some((l) => l.name === 'essai-libre');
}

const deadline = new Date(Date.now() + HOURS * 3_600_000);
const pinggy = TUNNEL_SERVICE === 'pinggy';
await comment([
  '## 🧪 Essai libre ouvert',
  '',
  `**App : ${PUBLIC_URL}**`,
  `**Boîte mail de test : ${PUBLIC_URL}/_boite**`,
  '',
  `Ouvert jusqu'à **${hour(deadline)}** (heure de Paris)${pinggy ? ', mais l’adresse de secours utilisée ne dure que 60 minutes' : ''}. Pour fermer avant : retire l'étiquette \`essai-libre\` de cette PR.`,
  '',
  '- Le navigateur demande un identifiant et un mot de passe : identifiant au choix, mot de passe = celui que tu as enregistré dans le secret `ESSAI_MOT_DE_PASSE`.',
  '- Adresses à utiliser : `recette+` puis ce que tu veux, en `@sonikc.test` (exemple : `recette+moi@sonikc.test`). Les codes de connexion arrivent dans la boîte mail de test.',
  '- Paiements en mode test : carte `4242 4242 4242 4242`, date `12/34`, code `123`.',
  '- La connexion avec Google n’est pas disponible pendant l’essai.',
  '',
  'À la fermeture, tous les comptes en `@sonikc.test` et leurs fichiers sont supprimés.',
].join('\n'));

let early = false;
while (Date.now() < deadline.getTime()) {
  await new Promise((r) => setTimeout(r, 60_000));
  if (await labelRemoved()) { early = true; break; }
}
await comment(`## 🔒 Essai libre fermé${early ? ' (étiquette retirée)' : ''}\n\nLes comptes de test et leurs fichiers sont maintenant supprimés.`);

export {};
