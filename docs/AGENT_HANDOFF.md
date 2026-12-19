# RELÈVE PRIORITAIRE — 6 décembre 2026 (LIVE seulement)

**Repo** : `takatakca/isexy` sur `main`. **Dernier SHA avant diagnostic** : `f1b8539460f4bf654b8f9b1f66f259e39040fbde`. Cette intervention ajoute un commit; relire le HEAD actuel.

## Tâche terminée
Analyse des logs GitHub des runs `47603501183` (SHA public différent malgré 40 lectures; Render `live`) et `47603427291` (PostgREST HTTP 406). Ajout de diagnostics non destructifs au `smoke-test`, sans modifier son exigence d'un SHA public exact, puis création de `docs/LIVE_RELEASE_RECOVERY.md`. Note Drive : https://docs.google.com/document/d/1HMI1tqQWs8txveItJnSqJ9Zb7P5i-uYGlYHWE_kq40w/edit?usp=drivesdk.

## Fichiers modifiés
`.github/workflows/ci-cd.yml`, `docs/LIVE_RELEASE_RECOVERY.md`, `WORKLOG.md`, `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`, `docs/AGENT_HANDOFF.md`, `docs/DEPLOYMENT.md`, `docs/DECISIONS.md`.

## Vérifications et état des services
- GitHub : `main`, PR/issues ouvertes (aucune), 8 derniers commits, logs d'échec exacts, autres checks CI verts.
- Render : service `srv-db37s2s9v7es73b8g60g`, `main`, autoDeploy `yes`, `f1b85394` `live` au contrôle.
- Public : `isexy.ca` a renvoyé un ancien SHA dans la CI. Dernier SHA exact **non confirmé publiquement**; problème de publication à résoudre dans Coolify `vuvhnbmedq5gr4sajmsx2cg7`.
- TAKATAK V1 : migrations ISEXY 0001–0016 déjà présentes et 25 fonctions ACTIVE. **Ne rien rejouer ni réécrire.**
- Drive : nouvelle relève liée ci-dessus; anciennes notes KLEAN d'octobre historiques et non preuve actuelle.
- Aucun achat, paiement, remboursement, courriel, SMS, appel, test fournisseur ni quota reset effectué. Secrets non lus ni affichés.

## Travail en cours / blocages
1. Accès LIVE Coolify pour vérifier SHA/branche/webhook/build/DNS/TLS; ne pas modifier DNS ou basculer l'hébergement sans décision.
2. HTTP 406 de PostgREST : vérifier l'URL du projet et l'exposition du schéma `isexy`, sans ajouter de nouveau projet.
3. Conflit d'architecture : backend existant V1/Supabase PostgreSQL contre souhait auto-hébergé Coolify; décision du propriétaire nécessaire avant toute migration.
4. Secrets LIVE Stripe, Cron, Twilio, SMTP, TURN, IA : contrôle de *présence uniquement*; aucune rotation/révocation; aucune communication/achat sans oui par item.
5. Livraison fournisseur Cuba, IAP, Auth, 18+, parcours réels restent non certifiés.

## Prochaine action exacte
1. Lire le HEAD `main` et les jobs CI de ce diagnostic (le smoke peut rester rouge tant que Coolify sert l'ancien SHA); récupérer les SHA Render et public **sans les confondre**.
2. Avec accès Coolify légitime, inspecter l'application `vuvhnbmedq5gr4sajmsx2cg7`, GitHub App et logs d'auto-déploiement, puis faire corriger la publication autorisée.
3. Réconcilier les réglages Data API `isexy` et le service Coolify. Vérifier le statut Cron à partir des journaux seulement.
4. Documenter les preuves dans GitHub + note Drive ci-dessus; ne lever les autres P0 qu'avec contrôles LIVE effectivement autorisés.

**Règles permanentes** : pas d'achat, pas d'envoi externe sans « oui » de Matt **par item**. LIVE seulement. Aucun changement du backend V1, secrets, DNS ou migrations par supposition.

---

# RELÈVE IMMÉDIATE — 16 octobre 2026, boost Stripe transactionnel

**Dépôt :** `takatakca/isexy`, branche `main`.
**Dernier commit applicatif (avant cette relève documentaire) :**
`445fc8295b15cb581eb31d599f9a41bd7dcbe397`.

## Dernière tâche terminée

- Migration `supabase/isexy-migrations/0012_atomic_boost_checkout.sql`
  créée, testée sur Postgres isolé et **appliquée** à la base existante
  `pcjfahhlozsseqqevimi` (schéma `isexy` uniquement).
- Empreinte SHA256 :
  `b6efb8f9e9daa9c11868cf4102be0e8bbb846ec7bcd1faaced89f0460196d905`.
  Total : **12 migrations** enregistrées; ne jamais les réécrire.
- RPC `fulfill_stripe_boost_purchase(uuid,text,text)` exécutable par
  `service_role` uniquement; grants anon/authenticated refusés;
  index d'unicité sessions Stripe créé. Écrit portefeuille et
  transaction d'achat atomiquement; rejeu de session idempotent.
- `supabase/functions/isexy-stripe-webhook/index.ts` utilise ce RPC;
  Edge Function **v6 ACTIVE** après CI et migration.
- CI run `38951304397` **SUCCESS** ; Render `445fc829`
  observé **live**. Aucun achat réel simulé sur la base partagée.
- Intégrations antérieures confirmées : 0011 crédits/minutes,
  webhook identité TAKATAK (sans mapping email),
  `isexy-send-ticket-confirmation` v2 ACTIVE,
  `isexy-reset-allowances` v3 ACTIVE avec JWT.

## Fichiers modifiés

`supabase/isexy-migrations/0012_atomic_boost_checkout.sql`,
`scripts/isexy/test/atomic-boost-checkout.sql`,
`supabase/functions/isexy-stripe-webhook/index.ts`,
`.github/workflows/ci-cd.yml`,
`WORKLOG.md`,
`docs/PROJECT_STATUS.md`,
`docs/TASK_QUEUE.md`,
`docs/AGENT_HANDOFF.md`,
`docs/DEPLOYMENT.md`,
`docs/DECISIONS.md`.

## Vérifications réalisées

- GitHub `main`, AGENTS/WORKLOG, open PR/issues, jobs et CI.
- PostgreSQL sur V1 stand-in en CI : achats quatre familles de
  boosts, refus authenticated, idempotence, montant, journal et
  produits inconnus; tests réussis.
- Supabase SQL réel : checksum `0012` enregistré, grants service-only,
  index unique, zéro `boost_transactions` avant/après application.
- Edge Function déployée via Supabase : webhook v6 ACTIVE
  (`verify_jwt=false` car signature Stripe requise).
- Render : statut `live` du commit applicatif `445fc829`.
- Pas de paiement, refund, SMS, email ou appel téléphonique réels.

## Tâche en cours / obstacles

1. Terminer l'idempotence et la traçabilité des **cadeaux/dons/
   recharges et colis Cuba**, sans supprimer les parcours Cuba.
   Actuellement certaines lignes sont marquées `completed` dès
   paiement Stripe : prouver livraison fournisseur ou conserver
   un état `pending` lorsque nécessaire.
2. Stripe : tester checkout et webhook signés en **mode sandbox**,
   avec un compte TAKATAK autorisé; prévoir reprise des événements
   échoués, abonnement annulé, remboursements et erreurs fournisseur.
3. GitHub → Supabase : les secrets `ISEXY_DB_URL` et
   `SUPABASE_ACCESS_TOKEN` manquent ou ne sont pas accessibles
   aux jobs de publication; CI verte ne les installe pas.
4. Cron : secret `ISEXY_CRON_SECRET` du workflow GitHub non
   vérifié, première exécution HTTP 200 non observée.
5. Domaine `isexy.ca`, Coolify, DNS/TLS, Auth Google/SMS/email,
   Resend, IA et VoIP sans recette réelle. La déclaration 100 %
   serait incorrecte.
6. Les deux Edge Functions seed fictif et abonnement resets restent
   volontairement non déployées; ne pas contourner la quarantaine.

## Prochaine action exacte

1. Lire ce document, `AGENTS.md`, le HEAD réel après ce commit
   de docs et les jobs GitHub récents; confirmer SHA Render.
2. Auditer les tables `isexy.gift_transactions`/`isexy.donations`
   et leurs codes de paiement; sécuriser le statut de livraison
   et l'idempotence par session via migration/test si nécessaire.
3. Après tests et migrations, publier uniquement les changements
   permis et vérifiés, sans toucher à `public/auth` ni aux
   données d'autres produits TAKATAK.
4. Avec accès autorisé, configurer les secrets GitHub déploiement
   et Cron; vérifier leurs journaux, Coolify/ISEXY.CA et les
   transactions fournisseurs en sandbox.
5. Actualiser WORKLOG et cinq documents à chaque relève.

---

# Relève immédiate — 16 octobre 2026, sécurité des paiements et tickets

## Dernier travail réellement terminé
- `takatakca/isexy` branche `main`. Dernier SHA de code avant cette mise à jour : `dd06a77ba9616c46670287614fba7310ce505d63`. La nouvelle relève génère un commit de documentation ultérieur; relever le nouveau HEAD avant toute action.
- `1d2d5e77` — CI run `38949682815` success; remplacement de l'attribution Stripe par email par l'identité `user_id` de session + propriétaire du client. `isexy-stripe-webhook` **v4 ACTIVE** publié après CI.
- `a2bb95b1` — CI `38950001783` success; `isexy-send-ticket-confirmation` **v2 ACTIVE** : propriétaire ou staff seulement, méthode POST, email marqué envoyé après réponse du fournisseur.
- `9fa72736` — CI `38950381063` success; Premium attribué uniquement si statut Stripe `active` ou `trialing`, paiement incomplet ne donnant plus accès.
- `dd06a77b` — contrôle d'erreurs du webhook sur les écritures d'abonnements, droits Premium et revocations, et statut chat non payé. **CI run `38950628292` non finalisée** à la dernière lecture; **webhook de ce SHA non encore déployé** à Supabase.
- Render `dd06a77b` observé `live`. Pas de preuve directe d'accès `isexy.ca` ou à Coolify.

## Fichiers modifiés dans cette session
- `supabase/functions/_shared/stripe-identity.ts`
- `supabase/functions/isexy-stripe-webhook/index.ts`
- `scripts/isexy/test/stripe-identity.test.ts`
- `supabase/functions/_shared/ticket-confirmation-auth.ts`
- `supabase/functions/isexy-send-ticket-confirmation/index.ts`
- `scripts/isexy/test/ticket-confirmation-auth.test.ts`
- `supabase/functions/_shared/subscription-entitlement.ts`
- `scripts/isexy/test/subscription-entitlement.test.ts`
- `.github/workflows/ci-cd.yml`, `WORKLOG.md`, les cinq documents de suivi.

## Vérifications réellement exécutées
- Relecture AGENTS, WORKLOG, 5 documents, dernier HEAD, open PR/issues (aucun), jobs CI 38884419476, 38949682815, 38950001783, 38950381063 et 38950628292.
- Liste de déploiements Render et SHA `live`.
- Supabase : 11 migrations ISEXY confirmées (dont 0011), contrôle des privilèges RPC, 25 fonctions ISEXY; publication directe des fonctions v4 webhook et v2 confirmation de tickets avec leurs dépendances.
- Tests Deno/GitHub des nouveaux helpers réussis dans les runs indiqués. Aucun test Stripe payé, OTP, appel, ou email réellement envoyé.
- Vérification réseau `isexy.ca` et `isexy.onrender.com` non concluante depuis les outils de navigation réseau; ne pas extrapoler.

## Blocages et accès manquants
1. `dd06a77b` : CI finale à vérifier, puis seulement déployer le webhook Stripe avec `_shared/stripe-identity.ts`, `_shared/subscription-entitlement.ts`, `_shared/env.ts` et `_shared/supabase.ts`, `verify_jwt=false` car signature Stripe contrôlée.
2. GitHub → Supabase ignore encore la publication automatique (secrets `ISEXY_DB_URL`, `SUPABASE_ACCESS_TOKEN` non accessibles au job).
3. Cron : `isexy-reset-allowances` v3 JWT vrai, méthode POST, `ISEXY_CRON_SECRET` GitHub non confirmé et aucune exécution réelle.
4. Coolify/ISEXY.CA, DNS/TLS, identité TAKATAK email/SMS, Stripe sandbox, fonctions de dons/boosts idempotentes, remboursement et notifications réelles non validés.
5. `isexy-send-ticket-confirmation` requiert maintenant un membre propriétaire ou staff; pour visiteurs anonymes ne pas prétendre qu'un email a été envoyé automatiquement. Contrôler la compatibilité Resend et les mails de service en recette.

## Prochaine action exacte
1. Vérifier la conclusion du run `38950628292` et corriger les erreurs éventuelles.
2. Si vert, publier le dernier `isexy-stripe-webhook` et lire son état ACTIVE/version. Vérifier Render `main` et `release.json` avec SHA de publication.
3. Poursuivre les P0 indépendants : config GitHub backend, Cron et hébergement cible Coolify/ISEXY.CA, tests Stripe test-mode et réconciliation des événements partiels.
4. Continuer de corriger les workflows selon les journaux, documenter avant toute session suivante. Ne pas éditer les migrations 0001–0011 déjà appliquées, ne pas toucher aux autres schémas V1 ni supprimer Cuba.

---

# PRIORITÉ RELÈVE — 16 octobre 2026

## 16 octobre 2026 — migration 0011 et Cron (publication conditionnelle)

- Dernier commit de code vérifié avant cette note : `7778ede04ba8653ceb15352066a00f351d84d807`, branche `main`.
- La migration `0011_atomic_credit_checkout.sql` et `fulfill_stripe_credit_purchase` ajoutent une transaction atomique, protégée par session Stripe, pour les achats de crédits/minutes. **Non appliquées à Supabase** : CI initiale `38883496854` en échec sur la fixture SQL (`id` ambigu); test corrigé au commit `7778ede`, nouveau run `38884128241` à vérifier.
- En production, les migrations ISEXY appliquées restent `0001`–`0010`; le webhook Stripe publié reste **v2** (sans RPC 0011).
- Le workflow `.github/workflows/isexy-allowance-cron.yml` (commit `3a6b4188`) prévoit une exécution quotidienne à 04:13 UTC avec **JWT anon Supabase + secret Cron privé**, sans désactiver `verify_jwt`. Le handler modifié refuse GET et exige un secret d'au moins 16 caractères. Le handler actualisé n'est pas encore déployé; secret GitHub `ISEXY_CRON_SECRET` non vérifié, aucune exécution du Cron confirmée.
- CI verte confirmée : run `38883203014` (SHA `abb2b0bd`); Render observé `08b41aa6` live; les SHA ultérieurs et leur CI sont à revérifier.
- Blocages inchangés : secrets de déploiement GitHub → Supabase, Coolify/ISEXY.CA, Stripe sandbox et idempotence des autres produits, OTP, SMS, téléphonie et messagerie réels.



**Fichiers touchés depuis la relève précédente :**
`supabase/isexy-migrations/0011_atomic_credit_checkout.sql`,
`scripts/isexy/test/atomic-credit-checkout.sql`,
`supabase/functions/isexy-stripe-webhook/index.ts`,
`supabase/functions/isexy-reset-allowances/index.ts`,
`.github/workflows/ci-cd.yml`,
`.github/workflows/isexy-allowance-cron.yml`,
`WORKLOG.md`, et les cinq fichiers de suivi `docs/`.

**Contrôles effectués :** GitHub CI/jobs/logs (erreur précise relevée),
GitHub main, Render `live`, introspection SQL des colonnes/contraintes
et comptages de transactions (0 crédit, 0 webhook), sans mutation métier.
Aucun essai Stripe réel, aucun reset Cron réel.

**Prochaine action exacte :**
1. Relire `main`, `docs/AGENT_HANDOFF.md` puis le run `38884128241`.
2. Si toutes les validations passent, appliquer 0011 (schema `isexy`
   uniquement) avec checksum, vérifier le RPC et ses privilèges de
   service puis déployer `isexy-stripe-webhook` mis à jour.
3. Vérifier la CI du nouveau workflow Cron, déployer
   `isexy-reset-allowances` en conservant `verify_jwt=true`,
   approvisionner `ISEXY_CRON_SECRET` GitHub via accès sécurisé et
   vérifier un run autorisé. Si la CI échoue, corriger plutôt que déployer.
4. Résoudre les secrets `ISEXY_DB_URL` et `SUPABASE_ACCESS_TOKEN`
   de GitHub, les contrôles Coolify/ISEXY.CA et les tests fournisseurs.

**Blocages et autorisations** : aucune valeur de secret documentée;
GitHub backend auto-deploy saute actuellement ses étapes. La relève
ne constitue pas un orchestrateur de redémarrage automatique.

---

# Relève immédiate — 16 octobre 2026, vérifications Stripe et Data API

**Dépôt :** `takatakca/isexy`, branche `main`.
**Dernier SHA de code avant ce commit documentaire :**
`f6e6a0297cc8936246ced9ab922f52b697a342b3`.
Relire le nouveau SHA `main` après la présente sauvegarde.

## Terminé et publié

- Commit `830c1062` : sécurisation des métadonnées client au checkout
  (nouveau `_shared/checkout-metadata.ts`, tests Deno).
  Tests GitHub `38882342512` SUCCESS.
  Edge Function `isexy-create-one-time-payment` déployée **ACTIVE v3**.
- Commit `5b9a6845` : webhook Stripe n'acquitte plus les événements
  non traités; paiements uniques crédités seulement lorsque
  `payment_status=paid`; prise en charge de
  `checkout.session.async_payment_succeeded`.
  Tests GitHub `38882538662` SUCCESS;
  `isexy-stripe-webhook` déployé **ACTIVE v2**.
- Commit `705cc269` : état de paiement de l'interface sécurisé en
  échec fermé, autorisation checkout conditionnelle et redirection
  limitée à l'hôte Stripe; contrôle serveur plus strict des clés.
  Tests GitHub `38882680228` SUCCESS;
  `isexy-payments-gate-status` déployé **ACTIVE v2**.
- Commit `f6e6a029` : ajout du smoke test de Data API
  `/rest/v1/ticket_categories` sur le schéma `isexy` dans
  `.github/workflows/ci-cd.yml`. Render de ce SHA observé **live**.
  GitHub Actions run `38882814481` en cours au dernier relevé.
- Préservation : migrations 0001–0010 déjà appliquées, 25 Edge
  Functions ISEXY (deux quarantaines), identité TAKATAK V1,
  aucune donnée Cuba supprimée.

## Fichiers modifiés durant cette session

`WORKLOG.md`;
`supabase/functions/_shared/checkout-metadata.ts`;
`supabase/functions/isexy-create-one-time-payment/index.ts`;
`supabase/functions/isexy-stripe-webhook/index.ts`;
`supabase/functions/isexy-payments-gate-status/index.ts`;
`src/hooks/usePaymentsGate.ts`;
`src/pages/Premium.tsx`;
`scripts/isexy/test/checkout-metadata.test.ts`;
`.github/workflows/ci-cd.yml`;
et les cinq documents de suivi dans `docs/`.

## Contrôles réellement exécutés

- Relecture AGENTS, WORKLOG, décisions, queue et ancienne relève,
  branche `main`, PR et issues ouvertes (aucune), CI et jobs,
  service et SHA de déploiement Render.
- GitHub : Deno tests metadata, vérifications TypeScript, build,
  migrations PostgreSQL V1 stand-in et contrôles de séparation réussis
  sur `830c1062`, `5b9a6845`, `705cc269`.
- Supabase : consultation des 10 migrations et des grants au schéma
  `isexy`; déploiement direct avec retour ACTIVE des trois
  fonctions Stripe (one-time v3, webhook v2, gate v2).
- Web : tentative directe de `https://isexy.onrender.com/release.json`
  et `https://isexy.ca`, non accessible depuis l'outil web;
  Render et smoke CI servent de source de statut de publication.
- Aucun débit Stripe, remboursement, OTP, appel téléphonique, ni
  réinitialisation de quotas réel n'a été déclenché.

## Risques et accès nécessaires

1. Le webhook protège les duplications de statut, mais les écritures
   des avantages/transactions ne sont pas toutes atomiques.
   Un événement `failed` retourne 503 sur répétition et nécessite
   rapprochement manuel; **ne pas déclarer le traitement commercial prêt**.
2. `ISEXY_DB_URL` et `SUPABASE_ACCESS_TOKEN` sont toujours absents
   ou indisponibles dans GitHub Actions : jobs backend sautés.
3. `isexy-reset-allowances` nécessite toujours JWT Gateway et secret
   Cron. Pas de job périodique confirmé. Une tentative antérieure de
   modification de la configuration avait été bloquée; ne pas
   contourner les contrôles de sécurité.
4. `isexy.ca` et Coolify non vérifiés en conditions réelles.
   Secrets Stripe, Twilio, fournisseur mail/IA et Auth TAKATAK
   non validés de bout en bout.
5. N'afficher ni enregistrer les clés privées en documentation ou logs.

## Prochaine action exacte

1. Vérifier le run `38882814481` (en particulier le nouveau
   test `ISEXY Data API`) et le SHA `main` puis Render `live`.
2. Si le test REST renvoie 406, vérifier l'exposition du schéma
   `isexy` sur le projet existant, sans toucher aux schémas
   `public` et `auth`. Si 401/403, inspecter la clé publiable
   et les grants RLS appropriés.
3. Remplacer les écritures Stripe non atomiques par une transaction
   vérifiée/idempotente et un chemin de reprise d'événement.
   Effectuer ensuite les tests d'achat fictifs en mode Stripe test.
4. Résoudre le déploiement backend automatisé, le Cron et le domaine
   Coolify avec les accès réellement autorisés; terminer les P0
   de `docs/TASK_QUEUE.md`.

---

## Relève additionnelle — 15 octobre 2026, corrections après le commit de statut

Dernier commit de code **avant le présent commit documentaire** :
`e05bcba8eb07177dcb8d930ca8f816e31ef2f4e6` sur `main`.
Relire toujours le SHA réel de `main`.

- `0978d574` a introduit `dist/release.json` et son contrôle SHA
  côté GitHub Actions; son run `38792318115` s'est terminé **SUCCESS**.
- `62ca7c10` : la bannière marketing 50 % non matérialisée dans Stripe
  a été retirée de `src/pages/Premium.tsx`; le bouton d'achat est
  désactivé lorsque le contrôle de paiements le bloque.
  CI `38792435198` : les validations build/DB ont réussi, mais
  le **smoke test a échoué** parce qu'un autre commit était déjà
  déployé. Ne pas présenter ce run comme entièrement vert.
- `470f9ee2` : le contrôle SHA sait maintenant reconnaître et ignorer
  explicitement un run remplacé par un nouveau commit sur `main`.
- `e05bcba8` : `src/pages/ContactUs.tsx` n'annonce plus
  faussement une confirmation email; seul `data.success=true`
  venant du service d'email prouve son envoi.
- Dernier statut des plateformes observé lors de cette mise à jour :
  Render `c0891259` **live**, `e05bcba8` encore en construction;
  GitHub Actions pour `e05bcba8` **en cours**. Ce ne sont pas
  des échecs certifiés ni des succès de la dernière version.
- Le backend Supabase V1 conserve les migrations `0001` à `0010`,
  les politiques tickets corrigées et les six fonctions Stripe en v2
  ACTIVE. Aucun nouveau projet Supabase payant créé.
- Blocages identiques : GitHub Actions saute la publication backend
  faute de secrets, Coolify/ISEXY.CA non prouvés, Cron/JWT non validé,
  Stripe live, Auth SMS et emails en recette réelle non testés.

**Prochaine action exacte** : vérifier les jobs CI du dernier `main`,
puis comparer Render `live` avec ce SHA et `/release.json`. En cas
d'échec de smoke test, lire le journal et distinguer un commit supplanté
d'un vrai retard de Render. Continuer ensuite la file P0
(`docs/TASK_QUEUE.md`) et ne déclarer la production prête
qu'après vérification réelle des fournisseurs et du domaine.

---

# Relève prioritaire du 15 octobre 2026 — tickets, Stripe et preuve de version

**Repository :** `takatakca/isexy`, branche `main`. Dernier commit applicatif poussé **avant** cette mise à jour documentaire : `470f9ee2a23a9fcee5378f501e5c412d064c7415`. Relire `main` pour retrouver le SHA du commit documentaire ajouté ensuite.

## Dernières tâches terminées

1. Migrations `0009_protect_support_ticket_staff_fields.sql` et `0010_support_ticket_rls_uses_verified_claims.sql`, appliquées uniquement au schéma `isexy` de TAKATAK V1. Empreintes enregistrées dans `isexy.schema_migrations` :
   - 0009 : `98c44df82118a09921c02acb7e65a7d923973a221a2bb68505a6d046ee5953fa`
   - 0010 : `98c6f7a1d6693e604a2c3f31d04565ba06f086c85f29d2e16ac2b6cc8a6589ee`
2. Le trigger `isexy_support_ticket_staff_fields_guard` est activé. Un membre authentifié peut enrichir son ticket, pas inventer une réponse ou changer son statut. Les politiques RLS ne demandent plus de SELECT direct sur `auth.users`.
3. `RestorePurchase.tsx` crée un ticket réellement stocké avec confirmation visible et référence de suivi, plutôt qu'un toast fictif.
4. Fonction partagée `_shared/stripe-customer.ts` : aucune réattribution d'un client Stripe déjà lié à un autre UID ISEXY. Six Edge Functions publiées **v2 ACTIVE**. `_shared/app-url.ts` forme les redirections depuis `ISEXY_APP_URL`, à défaut le domaine Render.
5. Suppression du faux compte à rebours 50 %; CTA Premium désactivé lorsque la passerelle paiement signale un blocage.
6. `release.json` public contient le SHA du build; CI vérifie le SHA servi et distingue les runs dépassés.

## Fichiers modifiés

- `supabase/isexy-migrations/0009_*.sql`, `0010_*.sql`
- `scripts/isexy/test/support-ticket-staff-fields.sql`
- `scripts/isexy/test/stripe-customer.test.ts`
- `src/pages/RestorePurchase.tsx`, `src/pages/Premium.tsx`
- `supabase/functions/_shared/stripe-customer.ts`, `app-url.ts`
- `supabase/functions/isexy-create-{checkout,credit-purchase,minute-purchase,one-time-payment}/index.ts`
- `scripts/generate-seo.mjs`, `.github/workflows/ci-cd.yml`
- `WORKLOG.md`, et les cinq fichiers de suivi `docs/`

## Vérifications exécutées

- GitHub : lecture des branches, commits, PR/issues, jobs et journaux d'erreur. Une première tentative CI a échoué parce qu'une politique ticket référençait `auth.users`. Correction dans migration 0010. Runs `38791730778`, `38791823170` et `38792318115` ensuite **SUCCESS**.
- PostgreSQL TAKATAK V1 : vérification du trigger activé, policies `pg_policies`, versions et checksums de migrations 0009–0010.
- Supabase Functions : après déploiement direct des six fonctions Stripe, toutes confirmées `ACTIVE` en version 2.
- Render : la release `0978d574` observée `live`, SHA ultérieur `470f9ee2` encore en cours de build à la dernière lecture.
- Attention : aucune réservation, paiement réel, appel ni profil client final n'a été exécuté.

## Tâche en cours et blocages

1. Confirmer que la plus récente CI `main` est verte ET que `release.json` annonce le SHA actif de Render.
2. **GitHub → Supabase toujours désactivé** : les secrets `ISEXY_DB_URL` et `SUPABASE_ACCESS_TOKEN` ne sont pas disponibles dans les jobs de déploiement, les étapes sont `skipped`. Ne pas prétendre que l'autodéploiement du backend est opérationnel.
3. Coolify, DNS/TLS et `https://isexy.ca` ne sont pas vérifiés. La cible ISEXY réelle n'est pas certifiée.
4. `isexy-reset-allowances` requiert un JWT d'accès à la Gateway **et** le secret Cron; aucun déclenchement planifié validé.
5. Intégrations d'identité TAKATAK Auth Google/SMS/email, Stripe test/live, téléphonie, IA, transfert d'achat réel et email support : recette à effectuer.
6. Fonctions `isexy-seed-profiles` et `isexy-subscription-resets` intentionnellement exclues des déploiements (risques documentés); 25 fonctions `isexy-*` actives.
7. Les données Cuba historiques restent intactes conformément aux décisions du propriétaire.

## Prochaine action exacte

1. Lire `main`, le dernier run `CI/CD` GitHub et la liste des déploiements Render. Vérifier `/release.json` du SHA le plus récent, y compris les éventuels échecs du smoke-test.
2. Faire la recette réelle des tickets (création et accès membre), des fonctions Stripe v2 avec compte TAKATAK uniquement SMS, sans enregistrer de paiement réel avant validation.
3. Fournir les accès/secrets manquants par canaux sécurisés et activer GitHub → Supabase puis Coolify/ISEXY.CA, et vérifier DNS/TLS et la version servie.
4. Continuer les P0 de `TASK_QUEUE.md`, puis consigner les commits, tests et déploiements dans cette relève.

---

## Relève supplémentaire — 15 octobre 2026, dernier correctif d'allocations

- Dernier commit applicatif avant cette mise à jour : `59496103ecc185d3da49cf5302c3667ed902865c` sur `main`.
- `supabase/functions/isexy-reset-allowances/index.ts` :
  la fonction répond désormais HTTP 500 si un RPC de remise à niveau
  hebdomadaire, mensuelle ou d'expiration de promotions échoue.
- Publication directe confirmée dans Supabase : `isexy-reset-allowances`
  version **2**, état ACTIVE, **verify_jwt=true** conservé.
- `731a6e2e` : CI GitHub SUCCESS et release Render LIVE.
  `59496103` : dernier job CI en cours et Render en cours
  à la lecture avant le commit documentaire; reconsulter ensuite.
- Les fonctions privilégiées `*_unchecked`, l'accès par adresse e-mail et
  les cinq RPC contrôlés restent non exécutables par les rôles publics.
- **Blocage non résolu** : le scheduler doit posséder un JWT valide
  pour passer la Gateway ainsi que `ISEXY_CRON_SECRET` pour passer
  le handler. L'accès à la configuration effective et une vérification
  programmée manquent. Ne pas supprimer la vérification JWT par défaut.
- Les autres P0 restent ouverts : GitHub → Supabase, Coolify,
  isexy.ca/DNS/TLS, secrets et tests fournisseurs.
- Prochaine action : relever la conclusion CI du dernier `main`, vérifier
  le SHA Render publié, résoudre le Cron de façon autorisée puis
  reprendre `docs/TASK_QUEUE.md`. Aucune exécution en arrière-plan
  n'a été configurée.

---

# Relève prioritaire — 15 octobre 2026

## Dernière tâche terminée

- Audit des privilèges côté SQL, migrations `0007_secure_allowance_resets.sql`
  et `0008_restrict_privileged_maintenance_rpcs.sql` enregistrées et
  appliquées dans `pcjfahhlozsseqqevimi`. 0007 empêche des réinitialisations
  anonymes et bloque les grants de boost répétés; 0008 réserve nettoyage OTP
  et télémétrie au service, et restreint l'annuaire administratif au personnel.
- Le 15 octobre, les permissions des cinq RPC sensibles ont été contrôlées
  via `has_function_privilege` pour anon, authenticated et service_role.
- `src/pages/CubanSignup.tsx` ne crée plus un profil avec la fausse
  date `2000-01-01` et n'enregistre plus une vérification si un transfert
  de justificatif échoue.
- `.github/workflows/ci-cd.yml` exclut toujours le semeur de faux profils
  et l'ancien global reset du déploiement automatique.

## Tâche actuellement en cours / blocage identifié

- Le Cron d'allocations `isexy-reset-allowances` reste avec
  `verify_jwt=true`, alors que le handler exige `x-cron-secret`.
  La tentative de sécuriser la configuration et le retour d'erreur n'a
  pas pu être poussée : **action refusée par un contrôle de sécurité**
  de l'outil, aucun code ni service modifié dans cette tentative.
  Examiner une solution approuvée et maintenir les RPC protégés.
- Contrôler ensuite Coolify, `isexy.ca`, Auth TAKATAK, secrets de production,
  événements Stripe et les scénarios utilisateurs.

## Dernier SHA, versions, résultats

- **Dernier SHA applicatif avant ce document** :
  `f889e93111a5821dacd5c9a75b59cbad324d5127` sur `main`.
  Comparer avec la branche car la présente relève constitue un commit
  documentaire ultérieur.
- Render statique `srv-db37s2s9v7es73b8g60g` :
  commit `f889e931` observé **live**.
- CI : `e353ede9` et `e12c3ade` réussis;
  `f889e931` en cours à la dernière vérification;
  les jobs de publication Supabase/SSH restent sautés faute de secrets.
- Supabase : 69 tables ISEXY; 25 fonctions `isexy-*` ACTIVE (manquent
  `isexy-seed-profiles` volontairement et `isexy-subscription-resets`
  mis en quarantaine).
- Migrations 0007 et 0008 présentes dans `isexy.schema_migrations` avec :
  0007 `d6e961cd67886798e84638a9e42752851ad9a6ac798cc25182c9d7e690b20cbc`;
  0008 `36ff15f2626dd6e837138d776720a768aa16ae8bee6c6f0f2b34333951af01a2`.
- Fichiers changés depuis la relève précédente :
  `src/pages/CubanSignup.tsx`, `.github/workflows/ci-cd.yml`,
  `supabase/isexy-migrations/0007_*.sql`,
  `supabase/isexy-migrations/0008_*.sql`,
  `scripts/isexy/test/allowance-rpc-permissions.sql`,
  `scripts/isexy/test/privileged-rpc-permissions.sql`,
  `WORKLOG.md` et les cinq documents de suivi.

## Vérifications effectuées

- GitHub : lecture de `main`, WORKLOG, issues/PR ouvertes, CI et jobs
  (dernier run vert prouvé : `e353ede9`).
- Render : liste des déploiements de service, SHA `f889e931` live.
- Supabase : `execute_sql` (permissions, migrations et définitions),
  `list_edge_functions`, `get_advisors(type=security)`.
- Aucun test utilisateur OTP, appel, paiement réel ou diagnostic Coolify
  n'a été certifié. Les lectures publiques directes du domaine ISEXY
  n'ont pas fourni de preuve indépendante de santé.

## Accès manquants, sans secrets

- `ISEXY_DB_URL` et `SUPABASE_ACCESS_TOKEN` dans GitHub Actions
  pour les migrations/functions automatiques.
- Console Coolify, preuve DNS/TLS pour `isexy.ca`, contrôle du SHA servi.
- Confirmation des secrets `ISEXY_*` (Stripe, Anthropic, cron, Twilio,
  courrier), des webhooks fournisseurs et Auth redirect URLs.

## Prochaine action exacte

1. Lire le dernier SHA `main` et les conclusions des jobs CI post-0008,
   puis comparer à la dernière release Render live.
2. Résoudre le décalage Cron/JWT sans exposer l'endpoint ; tester un appel
   sans secret (401) et un appel du scheduler autorisé (200 ou erreur
   explicite). Ne pas exécuter une réinitialisation sur des utilisateurs
   réels pour un test.
3. Configurer les secrets GitHub de production avec accès autorisé,
   puis confirmer que migrations et fonctions ne sont plus `skipped`.
4. Vérifier Coolify, domaine, Auth, Stripe et les autres P0 de
   `docs/TASK_QUEUE.md`. Mettre à jour WORKLOG et ce document.

---

## Mise à jour de relève — 2026-10-14 18:18 UTC

- Dernier SHA applicatif poussé avant cette mise à jour documentaire :
  `b668f2cdd3678af80950465027c3a918d5f38932` (`main`).
  **Lire `main` pour le dernier SHA documentaire**, car cette page est
  mise à jour dans un nouveau commit.
- `0006_require_adult_profiles.sql` enregistrée/appliquée dans V1 avec
  empreinte `80725d01a8d7c4537f4501e0149326ee74f3b9e2fbdc4fba667a5004fe772b62`.
  Le déclencheur refuse les dates de naissance correspondant à moins de
  18 ans. Test du schéma ajouté au job migrations GitHub.
- `src/pages/MySubscription.tsx` ne présente plus le forfait gratuit comme
  un résultat fiable lorsqu'une vérification Stripe échoue.
- `isexy-verify-iap-receipt` v2 déployée sur V1 : retourne HTTP 501 en
  absence de vraie vérification d'achats mobiles; ne crédite pas de droit.
- Render `isexy` : SHA `b668f2cd` confirmé **live** à 18:18 UTC.
- GitHub Actions : dernière CI pleinement verte vérifiée `75139c2`
  (run `38612705942`); `e0f9a445` a été annulée avant ses tests,
  `b668f2cd` était encore en attente. Revenir lire les nouveaux runs.
- Prochaine action : contrôler le run le plus récent, puis confirmer
  Coolify/ISEXY.CA, les secrets de publication et les parcours utilisateurs.

---

# ISEXY — Relève de l'agent

Date : 2026-10-14 (heure Montréal). Repository : `takatakca/isexy`,
branche publication `main`. Lire d'abord `AGENTS.md`, `WORKLOG.md`,
`docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md` et les décisions.

## Dernière tâche terminée

Migration de performance ISEXY `0005_core_relationship_indexes.sql` :
12 index ciblés codés, commités et appliqués au schéma `isexy` du projet
Supabase `pcjfahhlozsseqqevimi`. L'advisor FK passe de 82 à 71.
Migration précédente `0004_pin_normalize_gender_search_path.sql`
appliquée et avis sécurité associé disparu.

## Tâche actuellement en cours

Confirmer l'exécution CI et la publication Render du SHA de la migration
0005 puis déterminer l'état réel de Coolify et `isexy.ca`, avant la recette
des intégrations. Le suivi de travail est revendiqué dans `WORKLOG.md`.

## Fichiers modifiés dans cette reprise

- `WORKLOG.md` (revendication et progression).
- `supabase/isexy-migrations/0005_core_relationship_indexes.sql`.
- `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`,
  `docs/AGENT_HANDOFF.md`, `docs/DECISIONS.md`, `docs/DEPLOYMENT.md`.

## Commits et vérifications réelles

- Dernier SHA **fonctionnel** avant les fichiers de relève :
  `75139c2018a2f02271303a6dca5663b99aa7f912`. Lire
  `git rev-parse HEAD` ou la branche GitHub pour le SHA documentaire
  ultérieur : ne pas déduire que le même commit sert déjà en production.
- CI complète `38612389598` sur `eabe0204` : SUCCESS.
  CI `38612705942` sur `75139c2` : en cours à la dernière lecture.
- Render statique `srv-db37s2s9v7es73b8g60g` : publication
  `dep-db7s9f60tbcc73er35vg` de `eabe0204` observée `live`
  (`main`, autoDeploy=yes, `dist`).
- Supabase SQL : 69 tables, 68 avec RLS; 0 profils; migrations
  0001–0005; empreinte 0005
  `822305b838f1d1e8b5f484ecc3a66ccf2914a36341b80531b604923c6ccd383b`.
- Edge Functions : 25 des 27 `isexy-*` ACTIVE. Exceptions :
  `isexy-subscription-resets` et `isexy-seed-profiles` non publiées.
- Vérifications réalisées via connexions GitHub, Supabase et Render.
  Aucun essai utilisateur final Stripe/OTP/appel n'a été réalisé.

## Blocages et accès nécessaires (ne pas publier de valeurs)

- GitHub Actions : `ISEXY_DB_URL`, `SUPABASE_ACCESS_TOKEN` absents
  de l'environnement de déploiement ou non disponibles pour le job;
  les étapes GitHub de migration / Edge Functions sont **SKIPPED**.
- Coolify : URL du panel connue `coolify.takatak.ca`, mais pas
  d'attestation de configuration, de SHA déployé ou de redirection DNS.
- Domaine `isexy.ca` : état SSL/DNS et santé des routes non prouvés.
- Secrets fournisseurs `ISEXY_STRIPE_*`, `ISEXY_ANTHROPIC_API_KEY`,
  téléphonie et SMTP/Resend : présence/fonctionnement non certifiés.
- Deux fonctions non publiées : contrôler l'authentification,
  l'idempotence et la destination avant un éventuel déploiement.
  Ne jamais injecter de faux profils en production.

## Prochaine action exacte

1. Lire la dernière exécution de
   `https://github.com/takatakca/isexy/actions`; vérifier le SHA
   en tête de `main`, les 4 jobs de vérification et tout step SKIPPED.
2. Interroger Render pour le dernier `live` sur
   `srv-db37s2s9v7es73b8g60g` et comparer au SHA `main`.
3. Vérifier la vraie app Coolify, son domaine et les routes profondes.
4. Reprendre le premier P0 encore ouvert de `TASK_QUEUE.md`; garder
   `WORKLOG.md` à jour à chaque commit.

**Ne jamais** prétendre que ISEXY est entièrement en production tant que
les services d'identité, de paiement, d'appel et le domaine principal n'ont
pas été vérifiés de bout en bout.


## Successor checkpoint — 2026-12-14 08:19 EST (Interac RLS diverted to ISEXY)

### Project selection and scope
- The requested Interac RLS work was not duplicated: takatakca/Facturations PR #318 was OPEN/DRAFT and updated at 13:11 UTC, with the corresponding Drive handoff updated at 13:12 UTC. RentAuto PR #48 and its handoff were also updated at 13:00 UTC. ISEXY was selected as an independent project; this is not an Interac RLS completion.
- Continue the existing branch `fix/isexy-smtp-remaining-20261208` and PR #12; do not create a duplicate PR. PR #12 remains OPEN/DRAFT.

### Code and test work completed
- Commit `b40260c70a21a9bba903b4a9323e8f14606b020c` adds POST-only request handling (OPTIONS preflight), JSON content-type enforcement, a 4 KiB streamed request limit, 400/413/415/405 responses, strict canonical UUID validation and strict Bearer parsing for the verification-notification endpoint.
- Verification notification copy no longer uses dating/matching CTA language.
- Durable notification claim table migration 0017 revokes all privileges from PUBLIC, anon, authenticated and service_role, then grants INSERT only to service_role. Smoke assertions verify member privileges, service_role insert-only access, RLS, exact composite key, FK cascade and decision-status constraint.
- Tests: 8 HTTP boundary tests; 4 delivery/idempotency tests; isolated PostgreSQL migration smoke and concurrent claim tests. The ambiguous SMTP timeout remains fail-closed and cannot auto-resend.

### Exact-head CI
- Commit `b40260c70a21a9bba903b4a9323e8f14606b020c`; six PR workflows SUCCESS: CI/CD run 49299020518, Typography 49299020559, Signup/mobile Chromium 49299020467, locked dependency audit 49299020489, major dependency compatibility 49299020553, development security 49299020545. Push CI/CD run 49299007863 SUCCESS.
- CI/CD: V1 safety rules SUCCESS; ISEXY migrations on V1 stand-in SUCCESS; typecheck/build/functions SUCCESS. Deployment, website publish and live smoke jobs were SKIPPED because this was a PR run.
- Verification notification HTTP tests 8/8; delivery tests 4/4; migration 0017 security smoke PASS; concurrent PostgreSQL claims PASS. Existing migration suite also reported 101 smoke assertions, 135 security assertions and 54 live-function compatibility assertions passed.
- Chromium suite: 13 signup/mobile scenarios PASS at 320, 390 and 430 px. Typography fixture screenshots identical at 320, 390 and 1280 px. npm audit production/all: 0 vulnerabilities.

### Direct production evidence — TAKATAK V1
- Supabase project `pcjfahhlozsseqqevimi` is ACTIVE_HEALTHY.
- Read-only SQL: 16 recorded ISEXY migrations; migration `0017_verification_notification_claims` absent; `isexy.verification_notification_claims` absent.
- PostgREST `authenticator` setting is `pgrst.db_schemas=public,graphql_public,rentauto,foodhub`; `isexy` is not exposed.
- RLS inventory: 74 ISEXY tables; 73 RLS-enabled. `isexy.schema_migrations` is the only RLS-disabled table and has no anon/authenticated SELECT/INSERT/UPDATE/DELETE privileges. The reviewed write policies use auth.uid() ownership checks or admin checks. `ticket_categories` grants table operations to anon/authenticated but RLS limits public SELECT to active rows and management to admins.
- Supabase security advisor: no current security issues; health advisor: no current health issues. Performance advisor warnings returned against `isexy_partial_20261009`, not the live `isexy` schema.
- Direct Edge Function reads: `isexy-send-notification-email` v3, `isexy-send-ticket-status-update` v3, `isexy-send-verification-notification` v3 and `isexy-send-ticket-confirmation` v4 are ACTIVE but still use Resend; none contains the new SMTP transport/durable-claim implementation. Branch source has SMTP code but is not deployed.
- No secret values were read. No SMTP email was sent. No production migration, function deployment, schema exposure, merge or purchase was performed.

### Public-site and remaining owner gates
- Current web open attempts for `/`, `/auth`, `/discover`, `/faq`, `/knowledge-base` and `/release.json` were unavailable in this chat browser; Browser connector also requires an originating browser context. Do not claim current public-site LIVE proof.
- Last available runner smoke evidence is historical (2026-12-11): public release marker `0bf6ed51` differed from expected/main and Render SHA `c66c1bfc`; Data API returned HTTP 406; deployment/publish/live-smoke jobs were skipped. Recheck with fresh runner/domain access after owner gates.
- Remaining NO-GO: owner review/approval for PostgREST schema exposure and the existing RLS/grant surface; SMTP secret readiness (do not read secret values); deploy migration 0017 and four SMTP function versions only after those gates; then verify public release SHA, routes, Data API and function behavior directly.
- No merge, deployment, email, external message, reset, purchase, logout or account change performed in this successor pass.