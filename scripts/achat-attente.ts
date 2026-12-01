import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';

/**
 * Achat de test fait par le propriétaire (docs/recette.md, B3 bis).
 * Annonce la boutique de test en commentaire sur la PR, attend les achats, vérifie chacun (T4) et publie le résultat,
 * puis rend la main (fermeture et nettoyage : étapes suivantes du workflow). Aucun secret n'est écrit nulle part.
 */
const PUBLIC_URL = need('PUBLIC_URL');
const DB_URL = need('SUPABASE_DB_URL');
const STRIPE_KEY = need('STRIPE_SECRET_KEY');
const MAIL_DIR = path.resolve('.data/recette/mail');
const TOTAL_MIN = Number(process.env.MINUTES || 40);
const AFTER_FIRST_MIN = Number(process.env.AFTER_FIRST_MIN || 15);
const { handle } = JSON.parse(await readFile(path.resolve('.data/recette/achat.json'), 'utf8')) as { handle: string };

function need(k: string) {
  const v = process.env[k];
  if (!v) throw new Error(`variable ${k} manquante`);
  return v;
}

const hour = (d: Date) => d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

/** Commentaire sur la PR (le propriétaire est notifié). Sans jeton ni PR : seulement le journal. */
async function comment(body: string) {
  console.log(`\n${body}\n`);
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY || !PR_NUMBER) return;
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/issues/${PR_NUMBER}/comments`, {
    method: 'POST',
    headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!r.ok) console.log(`Commentaire refusé par GitHub (${r.status}) : le résultat reste dans ce journal.`);
}

/** Montant réellement présenté à l'acheteur (conversion automatique des devises de Stripe), si différent de l'euro. */
async function presentment(sessionId: string) {
  const base = process.env.STRIPE_API_BASE ?? 'https://api.stripe.com';
  const r = await fetch(`${base}/v1/checkout/sessions/${sessionId}`, { headers: { authorization: `Bearer ${STRIPE_KEY}` } }).catch(() => null);
  if (!r?.ok) return null;
  const s = await r.json() as { presentment_details?: { presentment_amount: number; presentment_currency: string } };
  return s.presentment_details ?? null;
}

async function deliveryMail(to: string) {
  for (const f of await readdir(MAIL_DIR).catch(() => [] as string[])) {
    const m = JSON.parse(await readFile(path.join(MAIL_DIR, f), 'utf8')) as { to: string; tag: string };
    if (m.to === to && m.tag === 'order') return true;
  }
  return false;
}

type Order = {
  id: string; status: string; buyer_email: string; country: string; track_title: string; licence: { name: string };
  gross_cents: number; vat_cents: number; net_cents: number; invoice_no: string | null; paid_at: Date | null;
  delivered_at: Date | null; withdrawal_waived_at: Date | null; checkout_session_id: string | null; shares: number;
};

const sql = postgres(DB_URL, { prepare: false, max: 1 });
const start = new Date();
let deadline = new Date(start.getTime() + TOTAL_MIN * 60_000);
const shop = `${PUBLIC_URL}/${handle}`;

await comment([
  '## 🛒 Boutique de test ouverte',
  '',
  `**Lien : ${shop}**`,
  '',
  `Ouverte jusqu'à **${hour(deadline)}** (heure de Paris), puis tout est effacé. Mode test : aucun vrai paiement, aucun email réellement envoyé.`,
  '',
  '- Email à saisir : `toi+location_FR@sonikc.test` (acheteur en France, prix en euros) ou `toi+location_US@sonikc.test` (acheteur aux États-Unis, prix converti en dollars)',
  '- Carte de test : `4242 4242 4242 4242`, date `12/34`, code `123`, nom au choix',
  '',
  'Le résultat de chaque achat sera publié ici automatiquement.',
].join('\n'));

const seen = new Set<string>();
let firstPaid: Date | null = null;
while (Date.now() < deadline.getTime()) {
  const orders = await sql<Order[]>`select o.id, o.status, o.buyer_email, o.country, o.track_title, o.licence, o.gross_cents, o.vat_cents, o.net_cents,
      o.invoice_no, o.paid_at, o.delivered_at, o.withdrawal_waived_at, o.checkout_session_id,
      (select count(*)::int from order_shares s where s.order_id = o.id and s.status = 'scheduled') as shares
    from orders o join profiles p on p.user_id = o.seller_id
    where p.handle = ${handle} and o.status = 'paid'`;
  for (const o of orders) {
    if (seen.has(o.id)) continue;
    // La livraison suit le paiement de quelques secondes (worker) : jusqu'à 3 minutes d'attente.
    if (!o.delivered_at && Date.now() - o.paid_at!.getTime() < 180_000) continue;
    seen.add(o.id);
    if (!firstPaid) {
      firstPaid = new Date();
      const close = new Date(firstPaid.getTime() + AFTER_FIRST_MIN * 60_000);
      if (close < deadline) deadline = close;
    }
    const mailed = await deliveryMail(o.buyer_email);
    const pres = o.checkout_session_id ? await presentment(o.checkout_session_id) : null;
    const checks: [string, boolean][] = [
      ['Commande payée', o.status === 'paid' && !!o.paid_at],
      [`Facture numérotée (${o.invoice_no ?? 'aucune'})`, !!o.invoice_no],
      ['Renonciation au droit de rétractation enregistrée', !!o.withdrawal_waived_at],
      ['Livraison faite (fichiers et licence)', !!o.delivered_at],
      ['Email de livraison écrit (boîte de test, non envoyé)', mailed],
      ['Part du producteur programmée pour le virement', o.shares > 0],
    ];
    const ok = checks.every(([, v]) => v);
    console.log(`Achat ${o.id} : ${ok ? 'conforme' : 'NON CONFORME'}`);
    if (!ok) process.exitCode = 1;
    await comment([
      `## ${ok ? '✅' : '❌'} Achat reçu : ${o.track_title}, licence ${o.licence.name}`,
      '',
      ...checks.map(([label, v]) => `- ${v ? '✅' : '❌'} ${label}`),
      '',
      `- Montant de la facture : ${money(o.gross_cents, 'eur')} dont TVA ${money(o.vat_cents, 'eur')} (pays : ${o.country})`,
      pres
        ? `- Payé par l'acheteur dans sa monnaie : **${money(pres.presentment_amount, pres.presentment_currency)}** (conversion de Stripe) ; Sonikc reçoit ${money(o.gross_cents, 'eur')}`
        : '- Payé en euros (pas de conversion)',
      '',
      `La boutique ferme à **${hour(deadline)}** : tu as le temps de télécharger tes fichiers et ta facture depuis la page de commande.`,
    ].join('\n'));
  }
  await new Promise((r) => setTimeout(r, 10_000));
}

await comment(seen.size
  ? `## 🔒 Boutique de test fermée\n\n${seen.size} achat(s) vérifié(s). Les comptes de test sont maintenant supprimés.`
  : `## 🔒 Boutique de test fermée\n\nAucun achat reçu avant ${hour(deadline)}. Pour recommencer : retire puis repose l'étiquette \`achat-test\`.`);
await sql.end();
