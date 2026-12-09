# Ce qui reste à faire

Les travaux prévus, et pas encore faits. Ce qui est fait sort de la liste.

## Le développement de l'extension

Le plan a été validé le 09/12/2026. Chaque étape suit le même déroulé :

1. une branche git ;
2. le code ;
3. les contrôles et l'essai en local ;
4. la personne qui tient le projet regarde le résultat ;
5. une revue du code est proposée ;
6. le commit.

Rien n'entre dans `main` sans son accord.

### Étape 1 : les données et l'administration (en cours, branche `donnees-admin`)

- **Le fichier principal `quickdrawn/quickdrawn.php`** : version 0.1.0, avec l'en-tête Update URI.
- **La lecture et la vérification de l'archive de Quickdrawn** : `format` et `version` de chaque fichier
  JSON, cohérence du plan, image WebP, règles du fichier des voies. Chaque problème est classé en erreur
  ou en alerte.
- **Plusieurs murs par site.** Chaque mur a un nom et un identifiant court (`grand-mur`), proposé d'après
  le nom. Les deux se changent sur la page du mur ; un changement d'identifiant est signalé comme risqué,
  car les blocs, les codes courts et les adresses qui utilisent l'ancien ne trouvent plus le mur.
- **Le menu « Quickdrawn »** :
  - la liste des murs, en tableau, rangée par nom ;
  - « Envoyer des fichiers de Quickdrawn » : l'archive, pour un nouveau mur ou pour remplacer un mur, ou
    seulement le `routes.json` d'un mur ;
  - une page par mur : « Télécharger les voies » (le `routes.json` d'origine), son plan, son nom et son
    identifiant à changer, l'envoi de fichiers pour ce mur et la suppression.

  L'envoi se fait en trois temps : vérification, aperçu, enregistrement.
- **La désinstallation.**
- **Le WordPress d'essai** : Playground CLI avec `blueprint.json`.
- **Les tests PHP**, lancés par Docker sous PHP 7.4 et sous la dernière version.
- **Les traductions**, par WP-CLI dans Docker.
- **L'exemple** : `example/`, copié de l'export publié de Quickdrawn.

### Étape 2 : le bloc du plan

- **Le bloc `quickdrawn/plan`**, avec son réglage « Mur ». Un bloc dont le mur n'existe plus (supprimé,
  ou identifiant changé) le dit dans l'éditeur, et n'affiche rien aux visiteurs.
- **Les données d'un mur posées dans la page**, en JSON, avec les crochets des textes échappés.
- **Le dessin** :
  - les voies côte à côte, longueur par longueur (repris de Quickdrawn) ;
  - les disques entourés des couleurs des voies, les moulinettes, les voies bicolores ;
  - l'infobulle et la fiche de la ligne choisie ;
  - les adresses `#ligne-12` et `#<mur>-ligne-12`.
- **Les variables CSS `--quickdrawn-…`**, que chaque thème règle à sa façon.
- **L'essai** sur grand écran et sur téléphone.

### Étape 3 : les filtres, le tableau et les codes courts

- **Les blocs `quickdrawn/filters` et `quickdrawn/table`.** Ils marchent avec le plan du même mur,
  n'importe où dans la page, ou seuls.
- **Le tableau** : une rangée par voie, une seule pour une grande voie.
- **Les codes courts** `[quickdrawn lines]` et `[quickdrawn routes]`, avec `wall="…"` quand le site a
  plusieurs murs. La page de chaque mur, dans le menu Quickdrawn, les donne, prêts à copier.
- **Une page d'essai** dans le WordPress d'essai : un titre, une phrase avec les codes courts, le plan, une
  légende, les filtres, puis le tableau.

### Étape 4 : l'aperçu statique et les variables CSS

- **L'aperçu statique** (`preview/`) : ce que voient les visiteurs, avec le mur d'exemple, sans
  WordPress.
- **La page des variables CSS** : chaque variable, avec des repères sur le rendu.
- **`docs/variables-css.md`** : comment régler les couleurs dans un thème.

### Étape 5 : la CI, GitHub Pages et les releases

- **À chaque envoi** :
  - la syntaxe PHP et les tests, sous PHP 7.4 et la dernière version ;
  - les tests JS ;
  - les essais des crochets git (`tests/git-hooks.sh`) ;
  - la même version partout ;
  - Plugin Check ;
  - le zip de l'extension, à télécharger.
- **Sur `main`** : publication de l'aperçu sur GitHub Pages.
- **Pour une étiquette `vX.Y.Z`** : une release avec `quickdrawn.zip` et le journal de la version.
- **`tools/version.sh`**, pour changer le numéro de version.
- **Les mises à jour automatiques** des sites depuis les releases GitHub.
- **`README.md`**, avec un lien vers l'aperçu, et **`readme.txt`**.
- **`docs/contribuer.md`** : comment faire une release.

## Avant de rendre le dépôt public

- **Juste avant le premier envoi sur GitHub**, vérifier tout l'historique, pas seulement les fichiers du
  moment :
  - le contenu de chaque commit ;
  - les messages ;
  - les noms et adresses des auteurs ;
  - les noms des branches ;
  - chaque image et chaque archive.

  Un fichier envoyé une fois reste visible dans l'historique du dépôt public.
- **Création du dépôt sur GitHub**, avec une description et des sujets (WordPress, escalade), puis le
  premier envoi. Activer ensuite GitHub Pages, servi par la CI.

## Plus tard

- **La mise en service sur le site du club**, à la place de l'extension actuelle, en version 1.0.0 :
  1. exporter le mur depuis Quickdrawn ;
  2. installer l'extension et envoyer l'archive ;
  3. refaire la page du topo avec les trois blocs ;
  4. vérifier les adresses `#ligne-12` ;
  5. donner ses couleurs au thème ;
  6. désactiver l'ancienne extension.
- **Une composition « Topo – <nom du mur> » par mur**, créée par l'extension : un titre, la phrase avec
  les codes courts, le plan, la légende, les filtres et le tableau, en un clic, avec des textes à
  modifier.
- **Un lien « Essayer dans WordPress Playground »** : un vrai WordPress dans le navigateur, administration
  comprise, préparé par le même `blueprint.json`. Le premier chargement est lourd, surtout sur téléphone.
- **D'autres vérifications dans la CI** :
  - PHPCS avec les normes de code de WordPress ;
  - les tests avec plusieurs versions de WordPress ;
  - un bouton « Preview » dans chaque pull request.
- **Un envoi sur GitHub plus rapide**, si `pre-push` devient trop lent. Il relit aujourd'hui tous les
  fichiers de chaque commit envoyé : environ 35 secondes pour un premier envoi de 300 commits, mesurées le
  09/12/2026, et rien de sensible pour un commit seul. Il suffirait de chercher une seule fois dans chaque
  version de fichier que l'envoi apporte, ce qui ramène ce temps à 3 ou 4 secondes. En échange :
  - le script s'allonge d'environ 7 lignes, plus difficiles à suivre ;
  - un fichier déjà publié n'est plus revérifié ;
  - le message donne l'identifiant du fichier fautif au lieu du commit et du chemin.
- **Un code court `[quickdrawn opened]`**, qui donnerait la période d'ouverture des voies (« ouvertes en
  août 2026 »).
