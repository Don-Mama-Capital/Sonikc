/**
 * Au démarrage du serveur (phase 6, lot 6.1) : la configuration est vérifiée tout de suite. En production, une
 * variable manquante ou un pilote de test (stockage, emails, faux Stripe, faux Google) arrête le serveur, au lieu
 * d'échouer plus tard devant un utilisateur. L'hébergeur voit alors un démarrage en échec et garde l'ancienne version.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { env } = await import('./lib/server/env');
  const { logError } = await import('./lib/server/log');
  try {
    env();
  } catch (e) {
    logError('configuration invalide, arrêt du serveur', e);
    process.exit(1);
  }
}
