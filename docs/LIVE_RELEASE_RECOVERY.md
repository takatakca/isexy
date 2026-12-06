# ISEXY.CA — Procédure de reprise LIVE non destructive

## 6 décembre 2026 — actualisation vérifiée après le commit 9a23478c

- HEAD GitHub observé : `9a23478c330a57810595be62edb540bb3d305cbb`.
- Run CI `47615527673` : Verify, migrations sur stand-in, règles de sécurité et déploiement backend V1 = SUCCESS. Publication du site (job facultatif) = SUCCESS.
- Smoke test du domaine : `/`, `/auth`, `/discover`, `/knowledge-base` et `/faq` = HTTP 200. `/release.json` a d'abord servi `471008c3`, puis le SHA exact `9a23478c` à la tentative 8. Le contrôle du SHA public est donc RÉUSSI pour ce commit.
- Le seul échec du smoke test est la Data API : HTTP 406, code PostgREST `PGRST106`.
- Diagnostic SQL strictement en lecture seule : `authenticator` a `pgrst.db_schemas=public,graphql_public,rentauto,foodhub`; le schéma `isexy` est absent. `isexy` existe; USAGE de schéma anon/authenticated et SELECT sur `isexy.ticket_categories` sont présents. 74 tables, 73 avec RLS, 153 policies; `schema_migrations` n'accorde pas SELECT à anon/authenticated. Aucun grant ni setting n'a été modifié.
- Cause établie : le schéma `isexy` n'est pas dans la liste des schémas exposés au PostgREST. Ce n'est pas une migration manquante. Voir issue propriétaire [#10](https://github.com/takatakca/isexy/issues/10).
- Supabase V1 `pcjfahhlozsseqqevimi` : projet ACTIVE_HEALTHY; 16 migrations dans `isexy.schema_migrations`; 25/25 fonctions `isexy-*` ACTIVE. Aucune migration rejouée.
- Concurrent direct analysé : DistantFrenz (18+ social community, friendship) — son avantage différenciant vérifié est le prompt quotidien « Real Talk », en plus des profils, stories, suivis/commentaires et conversations payantes. ISEXY dispose déjà de profils, Discover, chat/appels, Phone Line, News/Community Stories et modération; aucun prompt quotidien équivalent n'a été trouvé par recherche de code. Adaptation recommandée : question quotidienne bilingue FR-CA/EN, réponses et commentaires modérés, sans dating, contenu explicite, géolocalisation publique ni monétisation de créateurs. Issue [#11](https://github.com/takatakca/isexy/issues/11).
- Aucune modification Supabase, aucun secret consulté, aucun paiement, remboursement, email, SMS, appel, changement DNS ou test utilisateur réel effectué.
- Actions propriétaire restantes : ajouter `isexy` dans Supabase Dashboard → API Settings → Exposed schemas, en préservant les schémas existants et en vérifiant les grants/RLS; puis relancer la CI. Accès Coolify actuel, arbitrage V1 vs PostgreSQL auto-hébergé, secrets fournisseurs/Cron et recettes commerciales restent non certifiés.


Date de diagnostic : 2026-12-06 (America/Toronto). **Ce document n'autorise aucun achat, remboursement, envoi externe, bascule DNS, création de base ni déploiement de secrets.**

## Source de vérité

- GitHub : `takatakca/isexy`, `main`.
- Dernier commit documentaire AVANT cette intervention : `f1b8539460f4bf654b8f9b1f66f259e39040fbde`.
- GitHub Actions `47603501183` (ce SHA) : compilations, migration sur base isolée et règles de sécurité PASS; `Smoke test live site` FAILED sur `Verify published commit on the live website`.
- Le journal de ce run a lu `/release.json` sur `https://isexy.ca` : initialement `1509e220bbf93ba37200a9a074590c625dcbdf85`, puis `4b7b7e9ff3fc2c5614d9af5739087e210e869953`, jamais `f1b8539460f4bf654b8f9b1f66f259e39040fbde` durant 40 tentatives. **Le domaine public n'a donc pas prouvé le SHA demandé** malgré les builds Render.
- GitHub Actions `47603427291` : FAIL du smoke test Data API, `Accept-Profile: isexy` a répondu HTTP `406`. Code PostgREST exact non inclus dans ce vieux log : ne pas affirmer `PGRST106` sans confirmation.
- Render : service `srv-db37s2s9v7es73b8g60g`, workspace `tea-d04kpsali9vc73eskv8g`, branche `main`, autoDeploy `yes`; SHA `f1b8539460f4bf654b8f9b1f66f259e39040fbde` affiché `live`. Ce statut ne prouve pas le service derrière `isexy.ca`.
- Coolify : application documentée `vuvhnbmedq5gr4sajmsx2cg7`, site `isexy.ca`, ancien DNS/documentation du 22 octobre. **Aucune consultation actuelle de son tableau de bord n'est disponible dans cette intervention.**
- TAKATAK V1 : Supabase `pcjfahhlozsseqqevimi`, schéma `isexy`, migrations `0001–0016` déjà enregistrées, 25 Edge Functions `isexy-*` ACTIVE. Ne pas rejouer les migrations. Source de vérité identité centrale TAKATAK.

## Diagnostic autorisé en LIVE : opérations strictement GET/read-only

1. Dans Coolify, vérifier que l'application ISEXY pointe vers `takatakca/isexy` / `main`, statut du *dernier* build, déclencheur GitHub, journaux, URL effective et SHA build `release.json`. Ne pas cliquer « Redeploy » sans vérifier le plan de bascule/la cible et ses impacts.
2. Comparer les sorties JSON publiques `https://isexy.ca/release.json` et `https://isexy.onrender.com/release.json` au HEAD GitHub. Une divergence entre Render et le domaine localise le problème dans la chaîne de publication/domaines; **ne prouve pas à elle seule une erreur DNS**.
3. Pour l'HTTP 406, lire la réponse PostgREST sans imprimer de clé ni de données. Vérifier que `VITE_SUPABASE_URL` pointe vers le projet attendu, que le schéma `isexy` est exposé dans les réglages Data API et que la clé publiable appartient au même projet. Ne pas recréer ni migrer une base.
4. Vérifier les paramètres fournisseurs uniquement par **présence et environnement LIVE** (Stripe LIVE, courriel/SMTP, Twilio, IA, TURN, Cron). Ne pas afficher/rotater les valeurs.
5. Consigner la CI du SHA exact et le résultat live exact dans `docs/AGENT_HANDOFF.md`; ne pas interpréter un job backend `skipped` comme un déploiement.

## Correctif de diagnostic GitHub Actions

Le smoke test reste **strict** : un mauvais SHA retourne toujours une erreur. En cas d'échec après ses 40 essais, il enregistre séparément les SHA publics et Render, puis un HTTP **GET** Data API. En cas de code 406, il imprime seulement le code PostgREST validé (pas le corps de la réponse). Cela n'active aucun fournisseur ni envoi.

## Blocages réservés au propriétaire

- **Architecture :** le dépôt fonctionne sur PostgreSQL géré TAKATAK V1/Supabase; la préférence récente pour PostgreSQL auto-hébergé Coolify nécessite une décision sur le rôle exact de V1/Auth. Ne pas doubler les données ni basculer les services sans arbitrage.
- **Hébergement :** accès Coolify actuel pour vérifier trigger/GitHub App, dernier build, domaine, TLS; aucune bascule DNS non approuvée.
- **Fournisseurs :** credentials et tests LIVE seuls; **chaque achat, paiement, remboursement, courriel, SMS, appel ou autre envoi externe exige un « oui » explicite de Matt pour cet item**, même pour un test. Ne pas toucher aux clés Stripe LIVE existantes.
- **Cron :** ne pas lancer une réinitialisation manuelle des quotas pour « tester »; vérifier seulement les traces d'exécutions planifiées, leur HTTP et leurs effets via lecture.
- **Livraison Cuba :** ne pas transformer un paiement validé en preuve de livraison fournisseur; préserver les données et parcours existants.

Note Google Drive liée à cette intervention : `ISEXY.CA — État LIVE et relève opérationnelle — 2026-12-06`. Lien dans la relève principale dès validation Google Drive.
