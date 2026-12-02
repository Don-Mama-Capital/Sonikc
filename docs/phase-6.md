# Phase 6 — Passage en réel (cadrage du 02/12/2026)

Décisions du propriétaire (02/12) : une société sera créée pour porter Sonikc ; tout ce qui est gratuit d'abord, chaque
dépense attend son feu vert ; hébergement le plus économe possible sans fragiliser l'app.

## Hébergement retenu (proposition, à valider au moment de payer)

| Élément | Choix | Coût au lancement | Pourquoi |
|---|---|---|---|
| App (Next.js) et worker audio | Fly.io, région Paris, une machine chacun (1 Go) | environ 12 $/mois | Le worker (ffmpeg, tâches de fond) exige un conteneur ; l'app y va aussi : une seule plateforme, un seul déploiement, pas de frais par membre d'équipe. Vercel Pro coûterait 20 $/mois de plus sans gain utile ici. |
| Base, comptes, fichiers audio | Supabase Pro, région Paris | 25 $/mois | L'offre gratuite limite les fichiers à 50 Mo, le stockage à 1 Go et se met en pause après une semaine sans activité. Pro : 100 Go de fichiers, 250 Go de trafic, sauvegardes quotidiennes. |
| Nom de domaine, DNS, cache, protection | Cloudflare (offre gratuite) | 0 € | Cache des fichiers statiques et protection contre les attaques, sans frais. |
| Emails | Resend, offre gratuite | 0 € | 3 000 emails par mois, 100 par jour. Passage à l'offre payante (20 $/mois) seulement quand les envois le demandent. |
| Domaines | sonikc.com et sonikc.fr | environ 25 €/an | |

Total au lancement : environ 37 $ par mois, plus les domaines. Les conteneurs restent portables : changer d'hébergeur
plus tard ne demande pas de réécrire l'app. Piste pour plus tard (registre) : stockage audio sans frais de trafic
(Cloudflare R2) si l'écoute dépasse les 250 Go inclus.

## Lots

Chaque lot : critères ci-dessous, preuves objectives, 3 itérations au plus. Les lots 6.3 à 6.6 sont préparés
gratuitement mais exécutés seulement quand leur prérequis payant ou administratif est levé.

### 6.1 Déploiement prêt à l'emploi (gratuit)
| # | Critère bloquant | Preuve |
|---|---|---|
| 1 | Image Docker de l'app (sortie autonome de Next.js) et image du worker construites à chaque PR | CI |
| 2 | Les deux images démarrent en CI contre une base jetable ; `/api/health` répond 200 quand la base répond, 503 sinon | CI |
| 3 | Aucun secret ni fichier de développement dans les images ; l'app refuse de démarrer en production avec un pilote local (stockage, emails, faux Stripe) | test + CI |
| 4 | Configuration Fly.io (région Paris) pour l'app et le worker, et workflow de déploiement manuel : migrations, puis worker, puis app ; il s'arrête proprement tant que les secrets de production manquent | CI |
| 5 | Guide pas à pas pour le propriétaire : créer les comptes, ajouter les secrets, lancer le premier déploiement | docs/mise-en-ligne.md |

### 6.2 Exploitation (gratuit)
| # | Critère bloquant | Preuve |
|---|---|---|
| 1 | Journaux de l'app sans données personnelles (emails, adresses IP) ni secrets | test |
| 2 | Surveillance de disponibilité gratuite décrite pas à pas (alerte par email si `/api/health` ne répond plus) | guide |
| 3 | Fiche d'incident : restaurer une sauvegarde, changer une clé compromise, panne de Stripe ou de Supabase | docs/exploitation.md |

### 6.3 Emails réels (après achat du domaine)
Domaine vérifié chez Resend (SPF, DKIM, DMARC), `MAIL_DRIVER=resend`, en-tête de désinscription présent ; un email
de connexion et une campagne reçus dans une vraie boîte de test, hors spam.

### 6.4 Connexion Google en production (après achat du domaine)
Écran de consentement publié au nom de Sonikc, domaine vérifié, liens vers les pages légales ; connexion réelle réussie.

### 6.5 Stripe en réel (après création de la société)
Activation au nom de la société ; configuration par script (adresse des webhooks, événements, Connect, conversion des
devises gardée) ; relances des paiements ratés réglées ; clés réelles seulement dans les secrets de production.

### 6.6 Recette de mise en ligne
Sur la production : inscription, envoi d'un beat, partage, écoute, email reçu, connexion Google, achat réel de 1 €
remboursé, abonnement résilié, suppression de compte. Contrôle automatique de la production après chaque déploiement.

## Démarches du propriétaire, dans l'ordre

1. Gratuit, maintenant : pré-recherche de la marque « Sonikc » (INPI et EUIPO) ; vérifier que les domaines sont libres.
2. Création de la société, avec un expert-comptable (forme, banque professionnelle, numéro SIREN et de TVA).
3. Juriste : textes légaux (passages « À compléter ») ; conseil en propriété industrielle si la pré-recherche montre un risque.
4. Dépenses, chacune avec feu vert : domaines (environ 25 €/an), dépôt INPI (190 € + 40 € par classe : 310 € pour les
   classes 9, 35, 41 et 42), Supabase Pro et Fly.io (environ 37 $/mois) à l'ouverture.
5. Activation de Stripe au nom de la société.
