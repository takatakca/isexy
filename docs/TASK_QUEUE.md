# ISEXY — File des tâches

## Actualisation vérifiée — 6 décembre 2026

- **P0 résolu : publication web.** Run `47615527673` a confirmé le SHA exact `9a23478c330a57810595be62edb540bb3d305cbb` sur `isexy.ca/release.json` (tentative 8); cinq routes principales HTTP 200.
- **P0 restant : Data API.** HTTP 406 / `PGRST106`. Le rôle `authenticator` expose `public,graphql_public,rentauto,foodhub`, pas `isexy`. Les USAGE schema et SELECT sur `ticket_categories` sont déjà présents. Aucun SQL ou paramètre API modifié. Action propriétaire suivie dans [issue #10](https://github.com/takatakca/isexy/issues/10) : ajouter `isexy` à API Settings → Exposed schemas, vérifier grants/RLS, relancer CI.
- **Supabase confirmé en lecture seule :** ACTIVE_HEALTHY, 16 migrations ISEXY, 25 fonctions ISEXY ACTIVE; ne pas rejouer les migrations.
- **Concurrent direct :** DistantFrenz; différenciateur utile = question quotidienne « Real Talk ». Adaptation ISEXY suivie dans [issue #11](https://github.com/takatakca/isexy/issues/11), sans dévier du positionnement amitié/conversation.
- **Toujours bloqué propriétaire :** accès Coolify actuel, arbitrage architecture V1 vs PostgreSQL auto-hébergé, présence secrets/Cron et autorisation item par item pour transactions/communications réelles.


Mise à jour : 2026-12-05 — Taktak.
Source de reprise : audit GitHub + TAKATAK V1, voir `docs/PROJECT_STATUS.md`.
Aucune tâche de cette liste ne justifie de rejouer les migrations 0001–0016.

## État déjà vérifié — ne pas refaire

- `main` consolidé : `1509e220`; PR #2, #5, #6, #9 fusionnées; 0 PR ouverte; 0 issue ouverte.
- CI `42370467080` SUCCESS : vérification, migrations sur V1 stand-in, règles de sécurité et smoke test du site live verts.
- Production TAKATAK V1 : projet sain; schéma `isexy`, 74 tables; migrations 0001–0016 enregistrées; 25/25 fonctions `isexy-*` ACTIVE.
- Les migrations 0013–0016 ont été appliquées le 2026-11-07. Ne pas les rejouer.
- Le job de publication V1 du run CI a SKIPPED ses étapes. La production a été vérifiée séparément en lecture seule; ne pas confondre les deux preuves.
- Les deux fonctions dangereuses `isexy-seed-profiles` et `isexy-subscription-resets` restent en quarantaine/non publiées. Ne pas les activer sans revue explicite.

## Diagnostic actualisé — 6 décembre 2026

- **SHA public non réconcilié :** CI `47603501183` rouge (site `isexy.ca` sur `1509e220` puis `4b7b7e9f` au lieu du HEAD `f1b85394`). Render `f1b85394` live mais n'est pas une preuve du domaine. Diagnostiquer Coolify service `vuvhnbmedq5gr4sajmsx2cg7`.
- **Data API instable/mal configurée :** CI `47603427291` HTTP 406. Vérifier correspondance clé publique/URL et exposition `isexy` dans PostgREST; ne pas réexécuter 0013–0016.
- **Action de code livrée :** diagnostics supplémentaires du smoke test sans affaiblir les échecs (sha Render/domaine, HTTP GET API, code PostgREST sécurisé), plus runbook `docs/LIVE_RELEASE_RECOVERY.md`.
- **Interdits maintenus :** LIVE seulement; aucun achat, paiement, remboursement ou communication externe sans autorisation explicite de Matt pour chaque item.

## Priorités restantes

| Priorité | Tâche | Critère d'acceptation / garde-fou |
| --- | --- | --- |
| P0 | Réconcilier l'architecture cible | Le dépôt et la production observés utilisent TAKATAK V1/Supabase PostgreSQL; la consigne propriétaire actuelle demande PostgreSQL auto-hébergé sur Coolify. Établir la cible et le rôle de TAKATAK V1/Auth avant toute nouvelle base, migration, bascule ou duplication de données. MongoDB interdit. |
| P0 | Vérifier le site Coolify en direct | Dans le panneau Coolify, confirmer service, branche, dernier déploiement, SHA servi, domaine `isexy.ca`, DNS, TLS et routes `/`, `/auth`, `/discover`; consigner les preuves. Le smoke test GitHub du run 42370467080 est vert, mais une sonde HTTP fraîche du 2026-12-05 n'a pas pu être obtenue dans cette session. |
| P0 | Vérifier la configuration des fournisseurs LIVE | Contrôler uniquement la présence et le rattachement des secrets/variables Stripe LIVE, prix ISEXY, SMTP/Resend, Twilio, Anthropic, VAPID, TURN et `ISEXY_CRON_SECRET`; ne jamais afficher ni copier les valeurs, ni supprimer/expirer/renouveler une clé Stripe existante. |
| P0 | Confirmer le Cron des allocations | `isexy-reset-allowances` ACTIVE v5 avec JWT requis. Vérifier le scheduler, son authentification et un succès HTTP 200 non destructif; ne jamais lancer de reset manuel sur les membres réels pour tester. |
| P0 | Recette réelle Auth et 18+ | Valider les parcours Google/email/SMS, RLS, âge minimum et modération sur des comptes de recette autorisés, sans créer de faux profils ni envoyer de communication sans accord par item. |
| P0 | Recette commerciale LIVE | Examiner checkout, webhook signé, abonnements, remboursements, crédits, minutes et boosts. Aucun achat, débit, remboursement ou événement fournisseur réel sans oui explicite de Matt pour le scénario concerné. Pas de sandbox selon la consigne actuelle LIVE seulement. |
| P1 | Cadeaux, dons, recharges et colis Cuba | Vérifier l'idempotence et distinguer paiement encaissé, traitement fournisseur et livraison confirmée; conserver `pending` tant que la livraison n'est pas prouvée; prévoir reprise des événements et remboursements. Ne supprimer aucune donnée ni parcours Cuba. |
| P1 | Achats Apple/Google | `isexy-verify-iap-receipt` reste un garde-fou HTTP 501 tant que la validation côté fournisseur n'est pas réellement implémentée et vérifiée. Ne pas activer de droits à partir d'un reçu non vérifié. |
| P1 | Appels et Phone Line | Vérifier TURN/STUN, appels audio/vidéo, appels Phone Line et IVR Twilio sur appareils de recette autorisés; aucune communication vers un vrai utilisateur sans accord. |
| P1 | Courriel et notifications | Confirmer SMTP seulement, domaine expéditeur vérifié, réponses fournisseur et consentements; aucun envoi de test externe sans le oui de Matt par item. |
| P1 | Automatisation de publication GitHub → backend | Le job de déploiement V1 a été SKIPPED dans le run 42370467080. Après décision d'architecture, décider si l'automatisation doit être rétablie; ne pas ajouter de secrets ni changer la cible avant accord et vérification du backend choisi. |
| P2 | Qualité produit | Continuer UX/a11y, performance mobile, i18n FR-CA/EN, lint et couverture e2e sans changer le positionnement. |
| P2 | Positionnement et Cuba | Garder ISEXY comme réseau social canadien 18+ axé sur l'amitié et la conversation. Aucun changement vers le dating ni nouveau code Cuba Connection sans décision explicite du propriétaire. |

## Règles de traitement

- Lire `AGENTS.md` et les 40 premières lignes de `WORKLOG.md` avant chaque reprise.
- Vérifier `main`, les PR et les issues avant tout travail; ne jamais refaire un travail déjà livré et vérifié.
- Travailler par changement minimal, vérifier CI et preuve de production, puis actualiser `WORKLOG.md`, `docs/PROJECT_STATUS.md` et cette file.
- PostgreSQL uniquement; MongoDB interdit. Aucun achat ni abonnement. LIVE seulement; pas de mode test.
- Courriels par SMTP seulement. Aucun envoi externe sans le oui explicite de Matt pour chaque item.
- Ne jamais supprimer, expirer ou renouveler une clé Stripe existante.
- Ne jamais exposer une valeur de secret. Ne jamais annoncer « 100 % » sans preuve de production pour chaque P0.

— Taktak
