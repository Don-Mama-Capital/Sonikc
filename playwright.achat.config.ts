import { defineConfig } from '@playwright/test';
import base from './playwright.recette.config';

// Achat de test fait par le propriétaire (docs/recette.md, B3 bis) : prépare la boutique sur un environnement déjà
// lancé (scripts/recette-server.ts, RECETTE_URL obligatoire).
export default defineConfig({
  ...base,
  testDir: 'tests/achat',
  grep: undefined,
  workers: 1,
  webServer: undefined,
  reporter: [['list']],
  outputDir: 'test-results/achat',
});
