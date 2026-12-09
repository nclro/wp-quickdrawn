# Contribuer

Ce qu'il faut savoir pour reprendre l'extension ou y travailler : comment s'installer, comment écrire le
code et la documentation, et ce qui ne doit jamais être publié. Ces règles valent pour tout le monde, qu'on
écrive le code soi-même ou avec un assistant de code.

## Avant de commencer

Lire, dans cet ordre :

- `docs/a-faire.md` : ce qui reste à faire ;
- `docs/bonnes-pratiques.md` : les règles de WordPress pour une extension, et comment elles s'appliquent
  ici ;
- les deux formats de Quickdrawn, que l'extension lit, et qui font foi :
  - [`format-plan.md`](https://github.com/nclro/quickdrawn/blob/main/docs/format-plan.md) : le plan et ses
    lignes ;
  - [`format-voies.md`](https://github.com/nclro/quickdrawn/blob/main/docs/format-voies.md) : les voies.

## S'installer

Après avoir cloné le dépôt, trois réglages, faits une fois, dans le dépôt seulement (sans `--global`) :

```sh
git config --local user.name "<votre identifiant GitHub>"
git config --local user.email "<votre identifiant>@users.noreply.github.com"
git config --local core.hooksPath tools/git-hooks
```

- **Le nom et l'adresse** sont publiés dans l'historique. Le nom est votre identifiant GitHub, pas votre
  vrai nom ; l'adresse est celle que GitHub fournit pour ne pas publier la vôtre. Elle figure dans les
  réglages du compte GitHub, rubrique « Emails ».
- **Le dernier réglage active les contrôles de `tools/git-hooks/`** :
  - `pre-commit`, avant chaque commit, vérifie les adresses de l'auteur et du committer, puis cherche les
    mots à ne jamais publier dans le contenu et dans le nom des fichiers (voir plus bas) ;
  - `commit-msg` vérifie la forme du message, et qu'il ne contient aucun de ces mots ;
  - `pre-push`, avant chaque envoi sur GitHub, refait tout cela pour chaque commit envoyé, et vérifie le
    nom des branches et des étiquettes. Il rattrape ce qui est entré dans l'historique sans passer par
    les deux autres : cherry-pick, rebase, fusion, `--no-verify`.

  Un commit ou un envoi qui ne passe pas est refusé, avec la raison.
- **Les crochets s'essaient** avec `sh tests/git-hooks.sh`, à relancer après toute modification de
  `tools/git-hooks/`. Le script crée des dépôts jetables, avec des mots interdits inventés, et vérifie
  que chaque cas est accepté ou refusé pour la bonne raison.

## Essayer l'extension

- **Un WordPress d'essai** : `sh tools/playground.sh` (il faut Node.js), puis <http://127.0.0.1:9400>,
  déjà connecté en administrateur. Il est préparé par `blueprint.json` : en français, dates comprises
  (« 9 décembre 2026 à 22:24 »), avec l'extension, deux murs tirés de l'exemple et la page « Topo », qui
  s'ouvre au démarrage. Pour chacun des deux murs,
  elle montre une phrase avec ses codes courts, son plan, ses filtres et son tableau (les filtres du second
  au-dessus de son plan), et une légende sous le premier plan. Elle finit par un bloc dont le mur n'existe
  pas, après un code court sans mur : un message pour ceux qui peuvent modifier les murs (éditeurs et
  administrateurs), rien pour les visiteurs. Rien n'y est gardé :
  chaque lancement repart d'un WordPress neuf. On l'arrête par Ctrl+C. Les messages « Error downloading
  translations » du démarrage sont sans gravité : ces traductions n'existent pas sur wordpress.org.

  **L'extension ne peut pas y être supprimée** (Extensions > Supprimer) : son dossier est celui du dépôt,
  que WordPress effacerait. Une petite extension ajoutée par `blueprint.json` (`quickdrawn-keep.php`)
  arrête la suppression, après la désinstallation, qui efface les murs. La désactiver ne risque rien. Elle
  refuse aussi une mise à jour de l'extension, qui viderait ce dossier : WordPress en propose une dès que
  la dernière version publiée est plus récente que celle du dépôt.
- **Les contrôles** : `sh tools/check.sh` vérifie la syntaxe de chaque fichier PHP, lance les tests
  (`tests/validate.php`), fabrique l'aperçu et vérifie que les tableaux du guide sont à jour, sous PHP 7.4
  et sous la dernière version, par Docker. Il vérifie ensuite, par Node.js, la syntaxe de
  `tools/captures.mjs`, et lance les tests du JS des blocs (`tests/view.test.js`) : le dessin du plan, le
  compte des voies, la recherche. Viennent enfin les essais des crochets git. Docker doit être démarré.
- **L'aperçu** : `sh tools/preview.sh` fabrique dans `_site/` les deux pages publiées sur GitHub Pages, sans
  WordPress : `index.html`, l'exemple tel qu'une page du site le montre avec les trois blocs, et
  `variables.html`, les variables CSS (`docs/variables-css.md`). Leurs modèles sont dans `preview/`. Les voies
  y sont placées par le PHP de l'extension, comme sur un site : par PHP s'il est installé, sinon par Docker.
  Il écrit ensuite les tableaux du guide (voir plus bas).
  Pour les voir : `python3 -m http.server -d _site --bind 127.0.0.1`, puis <http://127.0.0.1:8000>. Sans
  `--bind 127.0.0.1`, le serveur s'ouvre à tout le réseau local. Elles s'affichent en
  français ou en anglais, selon la langue du navigateur ; `?lang=fr` ou `?lang=en` dans l'adresse en impose
  une. À refaire après toute modification des blocs (`quickdrawn/blocks/`) ou de `preview/`.
- **L'essai du menu Quickdrawn** : `python3 tests/admin.py` remplit les formulaires du menu comme le ferait
  un navigateur. Il vérifie d'abord les codes courts de la page « Topo », puis couvre l'envoi, l'aperçu,
  l'enregistrement, le nom et l'identifiant, la suppression d'un mur, un second compte qui enregistre le
  même mur, puis la désinstallation de l'extension. Il demande un WordPress d'essai neuf, au port 9401 :
  `sh tools/playground.sh --port=9401` dans un autre terminal. Il finit sans aucun mur : pour le relancer,
  on arrête ce WordPress et on en démarre un neuf. À lancer après toute modification du menu
  (`quickdrawn/inc/admin.php`), de l'enregistrement (`quickdrawn/inc/data.php`) ou des codes courts
  (`quickdrawn/inc/shortcodes.php`).
- **Le guide**, `docs/guide.fr.md` en français et `docs/guide.md` en anglais, a deux parties qui se font
  toutes seules :
  - **les tableaux des blocs et des codes courts**, entre les repères `<!-- tools/docs.php: … -->`, sont
    écrits par `tools/docs.php`, que lance `sh tools/preview.sh`. Il les tire des `block.json`, et des
    codes courts de `quickdrawn_shortcodes` (`inc/shortcodes.php`) : ce que donne chacun, et ce qu'il
    affiche pour le mur d'exemple. Le guide en français prend leur traduction dans celle de l'extension.
    La page d'un mur, dans le menu Quickdrawn, liste les mêmes codes courts : un code court nouveau
    s'ajoute donc à un seul endroit. Ce que règle chaque paramètre des blocs est écrit dans
    `tools/docs.php`, dans les deux langues : un paramètre nouveau l'arrête, tant qu'il n'y est pas
    expliqué. `tools/check.sh`, et donc la CI, refusent un guide qui n'est plus à jour ;
  - **les captures de l'administration** sont prises par `node tools/captures.mjs` (il faut Node.js et
    Firefox) : il démarre un WordPress d'essai neuf, au port 9403, puis Firefox, sans fenêtre, qui
    enregistre la liste des murs, la vérification d'un `routes.json`, la page d'un mur et un bloc dans
    l'éditeur, en français puis en anglais. Il met les images dans `_site/captures/fr/` et
    `_site/captures/en/`, ou dans le dossier donné. La CI les refait à chaque envoi sur `main` et les publie
    avec l'aperçu, sur GitHub Pages, d'où le guide les affiche. On le lance soi-même pour voir les captures
    d'un changement du menu ou des blocs ;
  - **le texte**, écrit à la main, se modifie dans les deux fichiers à la fois.
- **Les traductions** : `sh tools/translations.sh`, par Docker, met à jour la liste des textes à traduire
  (`quickdrawn/languages/quickdrawn.pot`) et la traduction française
  (`quickdrawn/languages/quickdrawn-fr_FR.po`). On traduit les textes nouveaux du `.po`, puis on le relance :
  il fabrique les fichiers que lit WordPress : `.mo` et `.l10n.php` pour le PHP, et un `.json` par script
  (les blocs sur le site, les blocs dans l'éditeur).
- **Les données d'essai** sont dans `example/` : l'exemple publié de Quickdrawn (`output/`, un mur
  inventé), copié tel quel depuis son commit `40500b0` du 07/12/2026.

## Écrire le code

- **Clair** : des noms complets qui disent ce qu'ils désignent (`wallId`, `routesOfLine`, jamais `w`, `tmp`,
  `data2`) ; une fonction fait une chose.
- **Concis** : pas de code mort, pas de couche ni d'option « au cas où », pas de commentaire qui répète le
  code ; un commentaire dit *pourquoi*, pas *quoi*.
- **Explicite** : le code dit ce qu'il fait sans qu'on ait à le deviner, sans astuce ni raccourci obscur.
  Entre deux façons d'écrire, on prend la plus concise qui reste facile à lire : un code court qu'il faut
  déchiffrer n'est pas concis.
- **Réutilisable** : aucune salle en dur (nombre de lignes, couleurs, image…). Les données restent séparées
  du code, et un site peut avoir plusieurs murs.
- **Sur téléphone** : ce que voient les visiteurs doit être lisible et utilisable sur un écran de 390 px de
  large. Le vérifier à chaque changement visible.
- **Les règles de WordPress** : préfixe, sécurité, données, traductions… Elles sont détaillées dans
  `docs/bonnes-pratiques.md`.

## Les langues

- **Le code est en anglais** : les identifiants, les commentaires, les noms des fichiers et des dossiers de
  code, et les messages des scripts.
- **Les textes affichés par l'extension** sont écrits en anglais, et leur traduction française est
  fournie dans l'extension. WordPress choisit la langue du site.
- **La documentation est en français** : le nom et le texte des fichiers `.md`, dont `README.fr.md`. Elle
  est rédigée pour une personne non développeuse qui maintient un site. Tous les fichiers `.md` vont dans
  `docs/`, avec un nom en minuscules, sauf `README.md`, `README.fr.md` et `CLAUDE.md`, à la racine.
- **Sauf `README.md`, la traduction anglaise de `README.fr.md`** : c'est lui que GitHub montre sur la page
  du dépôt. Les deux sont courts, disent la même chose et se modifient ensemble, comme dans Quickdrawn.
- **Sauf `docs/guide.md`, la traduction anglaise du guide `docs/guide.fr.md`**, nommés comme les README :
  il s'adresse à toute personne qui installe l'extension. Les deux disent la même chose et se modifient
  ensemble.
- **Sauf `quickdrawn/readme.txt`, en anglais** : wordpress.org l'exige, et Plugin Check le vérifie. Son
  journal des versions, repris dans les releases, l'est aussi.
- **Les messages de commit sont en français.**
- Pas d'écriture inclusive : « ouvreur », jamais « ouvreur·se ».

## Ce qui ne se publie jamais

- **Tout dossier hors git a un nom qui commence par `_`** (règle `_*/` du `.gitignore`). Seuls les dossiers
  dont un outil impose le nom (`.idea/`…) y échappent.
- **Aucune information sur un club ni sur sa salle** dans un fichier suivi par git :
  - ni son nom, ni celui de la salle, ni celui du constructeur du plan ;
  - ni l'adresse de son site ;
  - ni de vrais noms de voies ou d'ouvreurs ;
  - ni le plan de la salle.

  On écrit « le club », « le site du club », et des noms inventés dans les exemples (« Grand mur »). Les
  données d'essai viennent de l'exemple publié de Quickdrawn, ou sont inventées.
- **Les mots à ne jamais publier** sont listés, un par ligne, dans `_exemples/mots-interdits.txt`, une
  liste elle-même hors git. Avant chaque commit, ces commandes ne doivent rien trouver :

  ```sh
  git grep -i -E --cached -f _exemples/mots-interdits.txt
  git grep -i -E --untracked -f _exemples/mots-interdits.txt
  git ls-files --cached --others --exclude-standard | grep -i -E -f _exemples/mots-interdits.txt
  ```

  Les deux premières cherchent dans le contenu des fichiers : ceux qui sont prêts à être commités, puis
  tous les autres, fichiers binaires compris (le texte caché dans une image ou un PDF). La troisième
  cherche dans leurs noms. Les crochets les lancent tout seuls. Sans la liste, ils le signalent et
  laissent passer. Une liste qui fausserait la recherche bloque tout : une liste vide, une ligne qui
  trouve n'importe quel texte (une ligne vide, `.*`, `mot|`), une expression mal écrite, ou des fins de
  ligne Windows.
- **Ce que ces commandes ne voient pas** se vérifie à la main :
  - ce que montrent les images : on regarde chacune ;
  - le contenu des archives : `*.zip` et `*.quickdrawn` sont exclus par le `.gitignore`.
- **Les fichiers propres à un poste ou à un outil personnel** restent hors de git. Le `.gitignore` publié
  exclut les plus courants (réglages d'IntelliJ IDEA, sauvegardes d'éditeur, consignes privées de Claude
  Code) ; chacun exclut les autres chez soi, dans `.git/info/exclude`.
- **Les consignes de Claude Code** : celles qui valent pour tous vont dans `CLAUDE.md`, publié ; celles
  d'un poste ou d'une personne dans `CLAUDE.local.md`, ignoré par git.
- **Un fichier envoyé une fois reste visible** dans l'historique du dépôt public. Tout l'historique a été
  vérifié avant le premier envoi sur GitHub, le 09/12/2026 : le contenu de chaque commit, les messages,
  les noms et adresses des auteurs, les noms des branches, chaque image. Depuis, le crochet `pre-push`
  contrôle chaque commit envoyé.

## Git

- **Une branche par développement.** La personne qui tient le projet regarde le résultat, puis une revue
  du code est proposée, avant le commit. Rien n'entre dans `main` sans son accord.
- **Les messages de commit** sont en français, sous la forme « [nature] Partie : ce qui change », par
  exemple « [affichage] Tableau des voies : tri par cotation sur téléphone ». Ils ne nomment pas l'outil
  qui a aidé à écrire le code : pas de ligne « Co-Authored-By » ou « Generated with ».
- **La nature** dit ce que le commit modifie. Quand il y en a plusieurs, elles sont reliées par `+`, dans
  l'ordre de cette liste (par exemple `[données+admin]`) :
  - `données` : la lecture et la vérification de l'archive de Quickdrawn, l'enregistrement des murs, les
    mises à jour, la désinstallation et le fichier principal (`quickdrawn/quickdrawn.php`,
    `quickdrawn/uninstall.php`, `quickdrawn/inc/validate.php`, `quickdrawn/inc/data.php`,
    `quickdrawn/inc/updates.php`) ;
  - `admin` : le menu « Quickdrawn » de l'administration WordPress : liste des murs, page de chaque mur,
    envoi des archives et des voies, téléchargement des voies (`quickdrawn/inc/admin.php`) ;
  - `affichage` : ce que voient les visiteurs, et les blocs dans l'éditeur : les trois blocs (plan,
    filtres, tableau), leur JS et leur CSS, les codes courts (`quickdrawn/blocks/`,
    `quickdrawn/inc/shortcodes.php`) ;
  - `doc` : `docs/`, `CLAUDE.md`, `README.md`, `README.fr.md`, `readme.txt`, la licence, l'exemple `example/` et l'aperçu
    `preview/` ;
  - `tests` : `tests/` ;
  - `outils` : `tools/` (dont les crochets git), la CI (`.github/`), le `.gitignore` et le WordPress d'essai
    (`blueprint.json`).

  Les tests, la documentation et les traductions qui accompagnent un changement du code vont dans le même
  commit, sans s'ajouter à la nature.
- **L'identité git** (`user.name`, `user.email`) se règle dans le dépôt, sans `--global`, avec l'adresse
  noreply de GitHub.

## La CI de GitHub

À chaque envoi sur GitHub, la CI (`.github/workflows/ci.yml`) :

- lance `tools/check.sh` : PHP 7.4 et la dernière version, les tests du JS et des crochets git, et le même
  numéro de version aux trois endroits où il est écrit ;
- lance Plugin Check, l'outil officiel de WordPress. Ses refus de tout ce qui change les mises à jour
  (`plugin_updater_detected`) y sont ignorés : l'en-tête `Update URI` et la recherche des mises à jour sur
  GitHub, interdits aux extensions publiées sur wordpress.org, ce que celle-ci n'est pas. Ce réglage ne
  peut pas être plus fin : un autre code de ce genre, ajouté plus tard, passerait aussi ;
- fabrique `quickdrawn.zip`, téléchargeable pendant 90 jours depuis la page de ce passage de la CI (onglet
  Actions du dépôt).

Sur `main`, elle publie aussi l'aperçu sur GitHub Pages, <https://nclro.github.io/wp-quickdrawn/>, si le
dépôt est public : avec le compte gratuit de GitHub, Pages ne sert pas un dépôt privé. Elle y ajoute les
captures du guide, refaites à chaque fois (`tools/captures.mjs`) : une capture qui échoue arrête la
publication.

**Quand une nouvelle version de WordPress sort**, Plugin Check échoue à chaque envoi (« Tested up to ») :
l'aperçu et les versions ne sont plus publiés. Il faut essayer l'extension avec elle (le WordPress d'essai
prend toujours la dernière), puis changer `Tested up to` dans `quickdrawn/readme.txt`.

## Publier une version

1. `sh tools/version.sh X.Y.Z` écrit le nouveau numéro aux trois endroits : l'en-tête de
   `quickdrawn/quickdrawn.php`, sa constante `QUICKDRAWN_VERSION` et `Stable tag` dans
   `quickdrawn/readme.txt`. Sans numéro, il affiche celui du moment. Le choix du numéro est expliqué dans
   `docs/bonnes-pratiques.md`.
2. Écrire en anglais ce qui change, dans `quickdrawn/readme.txt`, sous `== Changelog ==`, dans une section
   `= X.Y.Z =` placée en tête.
3. Le commit « [données+doc] Version : X.Y.Z ».
4. La fusion dans `main`, à la demande de la personne qui tient le projet.
5. L'étiquette, depuis `main` : `git tag vX.Y.Z`, puis `git push origin vX.Y.Z`.

La CI refait alors tous les contrôles. Elle vérifie que l'étiquette est sur `main`, qu'elle est bien le
numéro écrit dans les fichiers, et que le journal de cette version existe, puis elle crée la release :
`quickdrawn.zip`, ce journal, et les versions de WordPress et de PHP qu'il faut (`Requires at least`,
`Requires PHP` de `readme.txt`). Un site qui n'a pas ces versions ne se voit pas proposer la mise à jour.

Les sites qui ont l'extension voient la mise à jour dans les 12 heures au plus : WordPress cherche les
mises à jour deux fois par jour. Dans Tableau de bord > Mises à jour, « Vérifier à nouveau » interroge
GitHub tout de suite.

Pour un zip fait à la main : `sh tools/zip.sh` fabrique `quickdrawn.zip` à partir du dernier commit, sans
les changements qui ne sont pas commités. Le `.gitignore` l'exclut de git.
