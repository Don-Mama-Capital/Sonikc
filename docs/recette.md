# Recette utilisateurs — Sonikc V1

But : vérifier l'app et son environnement comme si de vrais utilisateurs s'en servaient, en même temps, du début à la fin.
Critères écrits avant le code (boucle du projet). Une anomalie trouvée = corrigée si c'est une régression (test à l'appui),
sinon notée au registre. 3 itérations au plus.

## Deux niveaux

| Niveau | Où | Quoi |
| --- | --- | --- |
| A. Simulation complète | En local et à chaque PR (CI) | App compilée (`next start`, mode production), **worker réel** dans son propre processus (ffmpeg, tâches périodiques), Postgres, stockage local, faux Stripe et faux Google, emails dans une boîte locale. Plusieurs utilisateurs en parallèle, ordinateur et mobile. |
| B. Environnement réel | GitHub, lancé à la main (onglet Actions → « Recette ») | Même app et même worker sur la machine GitHub, mais **base et stockage Supabase dev** et **vrai Stripe en mode test** (webhooks reçus par la CLI Stripe). Comptes de recette reconnaissables (`recette+…@sonikc.test`) et supprimés à la fin. |

L'app n'a pas encore d'hébergement : le niveau B fait tourner l'app sur la machine GitHub. La même recette pourra viser l'adresse
de l'hébergement le jour où il existera (`RECETTE_URL`).

## Personnages

| Qui | Rôle |
| --- | --- |
| Lina | Productrice, offre gratuite, sur téléphone puis ordinateur |
| Max | Producteur, offre Studio, vend ses beats, a un collaborateur |
| Sami | Collaborateur de Max (part de 30 %) |
| Inès | Artiste, écoute connectée, reçoit des envois, garde des liens dans « Reçus » |
| Visiteurs | Auditeurs anonymes : certains refusent les cookies, d'autres acceptent |
| Jules | Acheteur sans compte |
| Nora | Productrice qui teste l'offre Pro puis résilie |

## Parcours et critères bloquants (niveau A)

| # | Parcours | Critère bloquant | Preuve |
| --- | --- | --- | --- |
| R1 | Lina s'inscrit (code email), crée son profil, envoie des beats (WAV, MP3, ZIP), les range (dossier, renommer, corbeille, restaurer), ajoute une version, écoute | Chaque beat est analysé (BPM et tonalité affichés) par le worker réel ; rien de perdu ; mobile utilisable | test + captures mobile et ordinateur |
| R2 | Lina partage ; visiteurs (refus / accord) et Inès (connectée) écoutent, Inès met en favori, télécharge, garde le lien dans « Reçus » | Sans accord : aucun cookie de mesure ; Lina voit les écoutes, le nom d'Inès, les notifications ; lien avec mot de passe refusé en gratuit avec le bon message | test + captures |
| R3 | Max importe des contacts, crée un groupe, envoie un beat avec relance ; un destinataire ouvre l'email, écoute, se désinscrit | Emails partis, lien suivi, désinscription respectée (aucun nouvel envoi) | test |
| R4 | Max met en vente avec licences et une part pour Sami (invitation acceptée) ; Jules achète (case de renonciation), reçoit fichiers, licence et facture ; Max voit la vente ; une vente est remboursée ; une exclusive ne se vend qu'une fois | Montants, TVA, part de Sami et email de livraison justes ; exclusive retirée de la vente | test |
| R5 | Nora atteint une limite de l'offre gratuite, prend l'essai Pro, la limite saute ; elle résilie ; un nouveau compte avec la même adresse n'a pas de second essai | Message de limite clair ; offre appliquée et retirée au bon moment | test |
| R6 | Inès exporte ses données puis supprime son compte ; Sami (argent dû) doit choisir entre activer ses reversements et renoncer | Export complet ; plus de connexion possible ; ventes de Max intactes | test |
| R7 | Un utilisateur essaie d'ouvrir ce qui n'est pas à lui (bibliothèque, statistiques, fichiers, lien révoqué, mauvais mot de passe) ; titres piégés (`<img onerror>`) | Toujours refusé (401/403/404), jamais d'exécution de script, fichiers audio seulement par URL signée | test |
| R8 | Charge : 5 producteurs et 40 auditeurs en même temps sur les mêmes liens | 0 erreur serveur ; pages publiques p95 < 1,5 s (local) ; écoutes comptées exactement | rapport chiffré |
| R9 | Sur tous les parcours : erreurs de la console, réponses 5xx, accessibilité (axe) des écrans clés | 0 erreur console imprévue, 0 réponse 5xx, 0 problème d'accessibilité « grave » ou « critique » | rapport |

## Niveau B — environnement réel

| # | Critère bloquant | Preuve |
| --- | --- | --- |
| B1 | Inscription, envoi d'un beat stocké dans Supabase, analyse par le worker, écoute par URL signée Supabase | journal du workflow |
| B2 | Partage et écoutes enregistrées dans la base Supabase (rôles et RLS réels) | journal |
| B3 | Achat avec le vrai Stripe en mode test : session Checkout, paiement par carte de test, webhook reçu, livraison | journal (si Stripe affiche une vérification anti-robot, le paiement est marqué « non vérifiable automatiquement », pas réussi) |
| B4 | Charge réduite (2 producteurs, 15 auditeurs) : 0 erreur serveur, temps relevés | rapport |
| B5 | Nettoyage : tous les comptes de recette supprimés par le parcours de suppression ; aucun fichier de recette laissé | journal |

## B3 bis — achat de test fait par le propriétaire (01/12)

B3 n'est pas automatisable (page Stripe Checkout : cadres sécurisés, portefeuille Link, contrôle anti-robot). Le
propriétaire fait donc l'achat lui-même, dans son navigateur, sur l'environnement réel (Supabase dev + vrai Stripe en
mode test). Lancement : étiquette `achat-test` sur une PR (workflow `.github/workflows/achat-test.yml`).

| # | Critère bloquant | Preuve |
|---|---|---|
| T1 | Un seul geste pour lancer ; la boutique de test est ouverte par une adresse https temporaire, donnée en commentaire sur la PR avec l'heure de fermeture | commentaire de la PR |
| T2 | Rien de réel : Stripe en mode test, emails gardés dans une boîte locale (aucun envoi), adresse d'acheteur fictive en `@sonikc.test` | journal |
| T3 | Après le paiement, Stripe ramène l'acheteur sur sa page de commande (fichiers et facture) | le propriétaire |
| T4 | Vérifié automatiquement pour chaque achat payé : commande payée, facture numérotée, renonciation au droit de rétractation enregistrée, livraison faite, email de livraison écrit ; montant reçu en euros et montant payé dans la devise de l'acheteur | commentaire de la PR |
| T5 | La boutique reste ouverte au moins 15 minutes après le premier achat (téléchargement possible), puis ferme ; 40 minutes au plus en tout | journal |
| T6 | À la fermeture, même en cas d'erreur : comptes de test supprimés, aucun restant (B5) | journal |
| T7 | Aucun secret dans les journaux ni les commentaires | journal |
| T8 | Ajout du 02/12 : si le tunnel Cloudflare refuse (limite 429 vue deux fois), 3 essais espacés puis deux services gratuits de secours (localhost.run, Pinggy) | journal |

## Essai libre par le propriétaire (02/12)

Le propriétaire utilise l'app lui-même, sur son ordinateur et son téléphone, sur l'environnement réel (Supabase dev +
vrai Stripe en mode test), sans rien installer. Lancement : étiquette `essai-libre` sur une PR (workflow
`.github/workflows/essai-libre.yml`). Le dépôt étant public, tout lien publié est lisible par tous : l'accès est donc
protégé par un mot de passe choisi par le propriétaire (secret GitHub `ESSAI_MOT_DE_PASSE`, jamais affiché).

| # | Critère bloquant | Preuve |
|---|---|---|
| E1 | Un seul geste pour ouvrir ; adresse https temporaire donnée en commentaire avec l'heure de fermeture (3 h) ; fermeture plus tôt en retirant l'étiquette | commentaire de la PR |
| E2 | Toute l'app et la boîte mail de test demandent le mot de passe ; sans le secret, l'essai ne démarre pas | test + journal |
| E3 | Boîte mail de test lisible dans le navigateur (codes de connexion, emails de livraison, campagnes) : aucun email réellement envoyé | test |
| E4 | Tout fonctionne comme en vrai derrière l'adresse : inscription, envoi de fichiers, écoute, partage, achat et abonnement Stripe en mode test, retour depuis Stripe | journal + le propriétaire |
| E5 | Utilisable sur téléphone (mot de passe demandé une fois par navigateur) | le propriétaire |
| E6 | À la fermeture, même en cas d'erreur : tous les comptes en `@sonikc.test` supprimés, aucun restant | journal |
| E7 | Aucun secret ni mot de passe dans les journaux, les commentaires ou le code | relecture |
