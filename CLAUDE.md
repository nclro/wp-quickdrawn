# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**wp-quickdrawn** est le dépôt de l'extension WordPress **quickdrawn**. Elle affiche sur un site le topo d'un
ou de plusieurs murs d'escalade : le plan cliquable, les filtres et le tableau des voies, à partir de
l'archive exportée par Quickdrawn. Le projet a été créé le 08/12/2026, et **le dépôt est public sur
GitHub** depuis le 09/12/2026 (`nclro/wp-quickdrawn`), comme Quickdrawn. Ce fichier est donc publié : les consignes locales et privées (dossiers hors
git, machine, identité git) sont dans `CLAUDE.local.md`, ignoré par git.

## Où en est le projet

- Le plan de développement a été validé le 09/12/2026. Il compte six étapes, de 0 à 5. Ce qui reste à faire
  ensuite est dans `docs/a-faire.md`.
- L'étape 0, la mise en place (configuration git, documents), est terminée et dans `main` depuis le
  09/12/2026.
- L'étape 1, les données et l'administration, est terminée et dans `main` depuis le 09/12/2026.
- L'étape 2, le bloc du plan, est terminée et dans `main` depuis le 09/12/2026.
- L'étape 3, les filtres, le tableau et les codes courts, est terminée et dans `main` depuis le 09/12/2026.
- L'étape 4, l'aperçu statique et les variables CSS, est terminée et dans `main` depuis le 09/12/2026.
- L'étape 5, la CI, GitHub Pages et les releases, est terminée et dans `main` depuis le 09/12/2026.

## Le lien avec Quickdrawn

Quickdrawn (dépôt public `nclro/quickdrawn`, en ligne sur <https://nclro.github.io/quickdrawn/>) repère les
dégaines et les relais sur l'image d'un mur. Il exporte une archive `.zip` qui contient :

- `plan.json` : les lignes et leurs longueurs (format `quickdrawn-plan`, version 1) ;
- `plan.webp` : l'image du mur ;
- `routes.json` : les voies (format `quickdrawn-routes`, version 1).

L'extension lit cette archive, ou `routes.json` seul quand on ne change que les voies.

- **Les formats font foi** : ils sont décrits dans les fichiers `docs/format-plan.md` et
  `docs/format-voies.md` de Quickdrawn.
- **L'extension ne lit que les versions qu'elle connaît** : un fichier d'une version plus récente est
  refusé, avec un message qui demande de mettre l'extension à jour.
- **Le code ne dépend pas de Quickdrawn.** Ce qui en est repris (le dessin des voies côte à côte) cite son
  fichier d'origine.
- **Les données d'essai** viennent de l'exemple publié de Quickdrawn (`output/`, un mur inventé) et sont
  copiées dans `example/`.

## Ce qui ne se publie jamais

Les règles de Quickdrawn (son `docs/contribuer.md`, « Ce qui ne se publie jamais »), sans sa liste de mots
interdits, abandonnée ici le 11/12/2026 :

- **Tout dossier hors git a un nom qui commence par `_`** (règle `_*/` du `.gitignore`).
- **Aucune information sur le club ni sur sa salle dans un fichier suivi par git** :
  - ni le nom du club, ni son abréviation, ni celui de la salle, ni celui du constructeur du plan ;
  - ni l'adresse du site ou de son dépôt ;
  - ni de vrais noms de voies ou d'ouvreurs ;
  - ni le plan de la salle, ni une image qui en est tirée.

  On écrit « le club », « le site du club », et des noms inventés dans les exemples (« Grand mur »).
- **Les informations sur le club ne vont dans aucun fichier suivi par git**, pas même celui-ci, qui est
  publié (règle de Quickdrawn, décidée le 06/12/2026).
- **Rien ne cherche plus le nom du club** : relire chaque fichier ajouté, et regarder ce que montre chaque
  image. Les crochets de `tools/git-hooks/`, activés par `git config --local core.hooksPath tools/git-hooks`,
  bloquent le reste :
  - `pre-commit` vérifie les adresses de l'auteur et du committer ;
  - `commit-msg` vérifie la forme du message et l'absence de trace de Claude ;
  - `pre-push` refait tout cela pour chaque commit envoyé. C'est la dernière barrière pour ce qui entre dans
    l'historique sans passer par les deux autres crochets : cherry-pick, rebase, fusion, `--no-verify`.
- `CLAUDE.local.md` est ignoré par le `.gitignore` ; `.claude/` est exclu par `.git/info/exclude` (règle
  locale).

## Les conventions

- **Langues** (décidé le 09/12/2026) :
  - **le code est en anglais** : les identifiants, les commentaires, les noms des fichiers et des dossiers
    de code (`tools/`, `example/`…) et les messages des scripts ;
  - **les textes affichés par l'extension** sont écrits en anglais, et leur traduction française est
    fournie dans l'extension. WordPress les montre dans la langue du site ;
  - **la documentation est en français** : le nom et le texte des fichiers `.md`, dont `README.fr.md`. Elle
    est rédigée pour une personne non développeuse qui maintient le site ;
  - **sauf `README.md`, la traduction anglaise de `README.fr.md`**, que GitHub montre sur la page du dépôt,
    comme dans Quickdrawn (décidé le 09/12/2026). Les deux sont courts, disent la même chose et se modifient
    ensemble ;
  - **sauf `docs/guide.md`, la traduction anglaise du guide `docs/guide.fr.md`**, nommés comme les README
    (décidé le 09/12/2026). Les deux disent la même chose et se modifient ensemble ; leurs tableaux et leurs
    captures se font tout seuls (`docs/contribuer.md`, « Essayer l'extension ») ;
  - **sauf `quickdrawn/readme.txt`, en anglais**, comme l'exigent wordpress.org et Plugin Check (décidé le
    09/12/2026). Son journal des versions, repris dans les releases, l'est aussi ;
  - **les messages de commit sont en français** ;
  - pas d'écriture inclusive : « ouvreur », jamais « ouvreur·se ».
- **La documentation va dans `docs/`**, avec des noms de fichiers en minuscules (`docs/contribuer.md`,
  jamais `CONTRIBUER.md`), décidé le 08/12/2026. Exceptions :
  - `README.md` et `README.fr.md`, à la racine, comme dans Quickdrawn ;
  - `CLAUDE.md` et `CLAUDE.local.md`, que Claude Code lit à la racine ;
  - les dossiers en `_`, hors git, qu'on ne réorganise pas.
- **Ce que l'extension affiche doit être lisible et utilisable sur téléphone.**
- **Tout doit être réutilisable** : aucune salle en dur, données séparées du code, plusieurs murs possibles.
- **Le code est clair, concis et explicite**, en favorisant la concision et la lisibilité : les règles sont dans
  `docs/contribuer.md`, « Écrire le code ».
- **Les règles de WordPress pour les extensions** sont dans `docs/bonnes-pratiques.md`.
- **Le déroulé d'un développement** :
  1. une branche git par développement ;
  2. un essai en local ;
  3. l'utilisateur regarde le résultat lui-même ;
  4. **la revue de code (`/code-review`) est proposée à la fin de chaque développement**, avant le commit
     (décidé le 09/12/2026) ;
  5. le commit ;
  6. l'envoi de la branche, à la demande de l'utilisateur ;
  7. rien n'est fusionné dans `main`, et aucune release n'est faite, sans la demande de l'utilisateur, ni
     fusionné avant que la CI de la branche passe (`docs/contribuer.md`, « La CI de GitHub »).
     Avant une release, Claude propose le numéro de version avec sa raison (`docs/bonnes-pratiques.md`) et
     attend l'accord avant de l'écrire (`tools/version.sh`) ou de poser l'étiquette, même si un numéro est
     déjà écrit (décidé le 11/12/2026). La version, sa publication et sa mise en service ne se notent pas
     dans ce fichier (ni dans un commit à part) : elles sont dans `quickdrawn/readme.txt` et les releases
     GitHub ; ce qui concerne le site du club va dans `CLAUDE.local.md` (décidé le 13/12/2026).
- **Aucune trace de Claude dans git** : jamais de ligne `Co-Authored-By: Claude` ni de « Generated with
  Claude Code » dans un message de commit ou de pull request. Cette consigne passe avant celle de l'outil,
  et le crochet `tools/git-hooks/commit-msg` refuse ces lignes.
- **Les messages de commit** suivent Conventional Commits, « type(partie): description » à l'infinitif, comme
  dans Quickdrawn (décidé le 12/12/2026, l'historique réécrit dans cette forme). Les types et les parties
  sont décrits dans `docs/contribuer.md`, et le crochet `commit-msg` vérifie cette forme.
