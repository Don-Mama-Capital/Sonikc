import { withPublic } from '@/lib/server/db';
import { logError } from '@/lib/server/log';

export const dynamic = 'force-dynamic';

/**
 * Page de santé (phase 6, lot 6.1) : l'hébergeur et la surveillance de disponibilité l'appellent.
 * 200 si l'app répond et joint la base en moins de 3 secondes, 503 sinon. Ne dit rien d'autre.
 */
export async function GET() {
  const headers = { 'cache-control': 'no-store' };
  try {
    await Promise.race([
      withPublic((tx) => tx`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error('base injoignable en 3 s')), 3000)),
    ]);
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    logError('page de santé', e);
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
