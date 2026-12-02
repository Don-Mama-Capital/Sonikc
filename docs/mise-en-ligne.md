# Mise en ligne de Sonikc — guide pas à pas (phase 6, lot 6.1)

Ce guide sert le jour où tu donnes le feu vert aux dépenses d'hébergement. Tant que ce jour n'est pas venu, rien
n'est payé ni mis en ligne : le déploiement s'arrête de lui-même en listant ce qui manque.

**Règles** : aucune clé ni aucun mot de passe dans le chat, dans un email ou dans le code. Les valeurs vont
seulement dans les secrets GitHub (Settings → Secrets and variables → Actions → New repository secret). Garde une
copie de chaque valeur dans ton gestionnaire de mots de passe.

Durée totale : environ 1 h la première fois. Coût : Supabase Pro (25 $/mois) et Fly.io (environ 12 $/mois).

## 1. Base de production Supabase (15 min, payant : Supabase Pro)

1. Ouvre https://supabase.com/dashboard. Clique sur **New project**.
2. Nom : `sonikc-prod`. Mot de passe de la base : clique sur **Generate a password**, puis copie-le dans ton
   gestionnaire de mots de passe. Région : **West EU (Paris)**. Clique sur **Create new project**.
3. Passe l'organisation en offre **Pro** : menu de gauche → **Organization settings** → **Billing** → **Change plan** → **Pro**.
4. Adresse de la base : bouton **Connect** (en haut) → onglet **Connection string** → choisis **Session pooler**.
   Copie l'adresse (elle commence par `postgresql://postgres.`) et remplace `[YOUR-PASSWORD]` par le mot de passe
   de l'étape 2. C'est le secret `PROD_DATABASE_URL`.
5. **Project Settings** → **Data API** : copie **Project URL** (secret `PROD_SUPABASE_URL`).
6. **Project Settings** → **API Keys** → onglet **API Keys** → section **Secret keys** : copie la clé secrète
   (elle commence par `sb_secret_`). C'est le secret `PROD_SUPABASE_SECRET_KEY`.

Le déploiement prépare lui-même la base (tables, accès publics fermés, compartiment audio privé) et vérifie un
aller-retour de fichier.

## 2. Compte Fly.io (10 min, payant à l'usage)

1. Ouvre https://fly.io/app/sign-up et crée le compte (une carte bancaire est demandée).
2. Jeton de déploiement : https://fly.io/dashboard → **Tokens** → **Create token** → type **Organization**,
   organisation `personal`, nom `github-deploiement`, durée 1 an. Copie le jeton (il commence par `FlyV1`) :
   secret `FLY_API_TOKEN`.
3. Les apps `sonikc` et `sonikc-worker` sont créées au premier déploiement. Si l'un de ces noms est déjà pris chez
   Fly.io, choisis-en un autre et ajoute-le dans **Settings → Secrets and variables → Actions → onglet Variables** :
   `FLY_APP` (app) ou `FLY_WORKER` (worker).

## 3. Secret de l'app (2 min, gratuit)

Dans ton gestionnaire de mots de passe, génère un mot de passe aléatoire de **64 caractères** (lettres et chiffres).
C'est le secret `PROD_APP_SECRET`. Ne le change plus ensuite : il signe les liens et les codes de connexion.

## 4. Emails (lot 6.3, après l'achat du domaine)

1. https://resend.com → **Domains** → **Add domain** → `sonikc.fr`. Resend affiche des enregistrements DNS :
   copie-les chez Cloudflare (**DNS** → **Records** → **Add record**), un par un, à l'identique.
2. Quand Resend affiche **Verified** : **API Keys** → **Create API key**, permission **Sending access**, domaine
   `sonikc.fr`. Secret `PROD_RESEND_API_KEY`.
3. Secret `PROD_MAIL_FROM` : `Sonikc <bonjour@sonikc.fr>`.

## 5. Stripe

Tant que la société n'existe pas, la production tourne en **mode test** (aucun vrai paiement) : l'app refuse
d'ailleurs une clé réelle avant le lot 6.5.

1. https://dashboard.stripe.com/test/apikeys : copie la clé secrète de test (`sk_test_…`). Secret `PROD_STRIPE_SECRET_KEY`.
2. https://dashboard.stripe.com/test/webhooks → **Add endpoint** → adresse `https://sonikc.fly.dev/api/stripe/webhook`
   (ou ton domaine quand il est branché). Événements à cocher :
   `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`,
   `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
3. Sur la page de l'endpoint créé : **Signing secret** → **Reveal**. Secret `PROD_STRIPE_WEBHOOK_SECRET` (`whsec_…`).

## 6. Adresse de l'app

Secret `PROD_APP_URL` : `https://sonikc.fly.dev` au début, puis `https://sonikc.fr` quand le domaine est branché
(étape 8). Après chaque changement de ce secret, relance un déploiement.

## 7. Premier déploiement (5 min d'attente)

1. GitHub → onglet **Actions** → **Déploiement en production** → **Run workflow** → branche `main` → **Run workflow**.
2. S'il manque des secrets, le résumé de l'exécution les liste et rien n'est modifié : ajoute-les, puis relance.
3. Sinon, l'exécution prépare la base, déploie le worker puis l'app, et vérifie la page de santé. Le résumé affiche
   **Déploiement réussi** avec l'adresse.
4. Vérifie toi-même : ouvre `https://sonikc.fly.dev/api/health` : la page doit afficher `{"ok":true}`.

## 8. Brancher le domaine (après l'achat, 10 min)

1. https://fly.io/dashboard → app `sonikc` → **Certificates** → **Add certificate** → `sonikc.fr`. Fly.io affiche les
   enregistrements DNS à créer.
2. Chez Cloudflare → **DNS** → **Records** : ajoute-les à l'identique, avec le nuage **gris** (« DNS only ») au début.
3. Quand Fly.io affiche le certificat comme **Issued** : change le secret `PROD_APP_URL` en `https://sonikc.fr`,
   change l'adresse du webhook Stripe (étape 5.2), puis relance un déploiement.

## Ensuite

Surveillance de disponibilité et fiche d'incident : `docs/exploitation.md`.
