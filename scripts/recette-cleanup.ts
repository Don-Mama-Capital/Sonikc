import postgres from 'postgres';

/**
 * Recette réelle : supprime, par le parcours normal de suppression de compte (fichiers, client Stripe, anonymisation),
 * les comptes de recette restés actifs après un parcours interrompu. Lancé par le workflow « Recette », niveau réel.
 * Seuls les comptes du domaine de test réservé `@sonikc.test` sont concernés (recette, achat de test, essai libre).
 */
const { deleteAccount } = await import('../src/lib/server/account');
const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });
const rows = await sql<{ id: string; email: string; handle: string | null }[]>`
  select u.id, u.email, p.handle from users u left join profiles p on p.user_id = u.id
  where u.email like '%@sonikc.test' and u.deleted_at is null`;
// Ventes de recette restées « en cours » (parcours interrompu avant le paiement) : expirées, sinon la suppression attend.
await sql`update orders set status = 'expired' where status = 'pending'
  and seller_id in (select id from users where email like '%@sonikc.test')`;
await sql.end();
let failed = 0;
for (const r of rows) {
  try {
    const out = await deleteAccount(r.id, r.handle ?? r.email, { renounceCents: Number.MAX_SAFE_INTEGER });
    console.log(`supprimé : ${r.email} (${out.outcome})`);
  } catch (e) {
    failed++;
    console.error(`::warning::non supprimé : ${r.email} — ${(e as Error).message}`);
  }
}
console.log(`${rows.length - failed}/${rows.length} compte(s) de recette supprimé(s).`);
process.exit(0);
