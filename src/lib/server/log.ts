/**
 * Journaux de l'app et du worker (phase 6, lot 6.2) : jamais de données personnelles ni de secrets.
 * Les journaux partent chez l'hébergeur et y restent : on n'y écrit que le contexte, les identifiants techniques
 * (commande, tâche) et le message d'erreur nettoyé. Tout le code passe par ces fonctions, jamais par console.* directement.
 */
const RULES: [RegExp, string][] = [
  // Identifiants de connexion dans une adresse (postgres://utilisateur:motdepasse@hôte).
  [/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s/@]+@/gi, '$1[identifiants]@'],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]'],
  [/\b(?:sk|rk|pk)_(?:test|live)_[A-Za-z0-9]+/g, '[secret]'],
  [/\bwhsec_[A-Za-z0-9+/=]+/g, '[secret]'],
  [/\bre_[A-Za-z0-9_]{8,}/g, '[secret]'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?/g, '[jeton]'],
  [/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/g, '[autorisation]'],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]'],
  [/\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b/gi, '[ip]'],
];

/** Retire emails, adresses IP, secrets et jetons d'un texte destiné aux journaux. */
export function redact(text: string) {
  return RULES.reduce((s, [re, by]) => s.replace(re, by), text);
}

/** Message nettoyé d'une erreur, avec les lignes de pile (sans le message répété en tête de pile). */
export function describe(e: unknown) {
  if (!(e instanceof Error)) return redact(String(e));
  const frames = (e.stack ?? '').split('\n').filter((l) => l.trimStart().startsWith('at ')).slice(0, 8);
  return redact([`${e.name}: ${e.message}`, ...frames].join('\n'));
}

type Ref = string | number | null | undefined;

/** Erreur : contexte + identifiants techniques (jamais d'email ni de nom), message nettoyé. */
export function logError(context: string, e: unknown, ...refs: Ref[]) {
  console.error(redact([`[erreur] ${context}`, ...refs.filter((r) => r != null)].join(' ')), '\n', describe(e));
}

/** Information de fonctionnement (démarrage, compteurs de ménage, tâches). */
export function logInfo(message: string, data?: unknown) {
  console.log(redact(data === undefined ? message : `${message} ${JSON.stringify(data)}`));
}
