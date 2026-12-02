import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, fixture, signUp, test, trackIds, upload } from '../recette/kit';

/**
 * Achat de test fait par le propriétaire (docs/recette.md, B3 bis) : un producteur de test, « Nova », met deux beats
 * en vente. Le propriétaire les achète ensuite lui-même, dans son navigateur, par l'adresse publique temporaire.
 */
test('Boutique de test prête', async ({ persona }) => {
  test.setTimeout(600_000);
  const nova = await persona('Nova');
  const p = nova.page;
  const me = await signUp(p, 'Nova');
  await upload(p, [fixture('ref07_120_Emin.wav'), fixture('ref02_90_Cmaj.mp3')], 2, 300_000);
  const ids = Object.values(await trackIds(p));
  for (const id of ids) {
    const r = await p.request.patch(`/api/share/track/${id}`, { data: { visibility: 'for_sale' } });
    expect(r.ok()).toBe(true);
  }
  // La page publique montre bien les deux beats en vente, avec leurs licences.
  await p.goto(`/${me.handle}`);
  await expect(p.getByTestId('store-track')).toHaveCount(2);
  await writeFile(path.resolve('.data/recette/achat.json'), JSON.stringify({ handle: me.handle, sellerEmail: me.email }));
});
