# Les bonnes pratiques d'une extension WordPress

Les règles que WordPress demande ou recommande pour une extension, et la façon dont l'extension
`quickdrawn` les suit. Elles viennent du manuel des extensions de WordPress, et des règles de l'annuaire
de wordpress.org, que Plugin Check vérifie. L'extension n'est pas publiée dans cet annuaire, mais elle en
suit les règles : ce sont celles d'une extension sûre et propre, et la porte reste ouverte.

## Le nom et l'en-tête

- **Un nom unique** : `quickdrawn`. C'est le nom du dossier, du fichier principal
  (`quickdrawn/quickdrawn.php`) et du « text domain » des traductions. Pour WordPress, le dossier est
  l'identité de l'extension : le changer en fait une autre extension, qui ne retrouve pas ses données.
- **Ni « WordPress » ni « WP » employé seul dans le nom.** L'annuaire de wordpress.org refuse les noms en
  « wp- » depuis 2021, pour qu'une extension ne passe pas pour un produit officiel de WordPress. C'est pour
  cela que le dépôt s'appelle `wp-quickdrawn`, mais l'extension `quickdrawn`.
- **Un en-tête complet** dans le fichier principal :
  - Plugin Name, Description, Version ;
  - Requires at least (la plus ancienne version de WordPress acceptée), Requires PHP ;
  - Author, License (`GPL-3.0-or-later`), License URI, Text Domain ;
  - **Update URI**, l'adresse du dépôt GitHub. Elle dit à WordPress que l'extension ne vient pas de
    wordpress.org : une extension de l'annuaire qui porterait le même nom ne pourra pas la « mettre à
    jour » à sa place. C'est aussi par elle que passent les mises à jour depuis les releases GitHub.
- **Un seul numéro de version**, écrit à trois endroits qui doivent toujours être les mêmes : l'en-tête,
  la constante `QUICKDRAWN_VERSION` et `Stable tag` dans `readme.txt`. Il suit la règle habituelle :
  - `0.1.1` pour des corrections ;
  - `0.2.0` pour des nouveautés ;
  - `1.0.0` pour la première version en service.
- **Une licence compatible avec la GPL**, comme WordPress : ici la GPL version 3 ou ultérieure, comme
  Quickdrawn (texte dans `LICENSE`).

## Un préfixe partout

Toutes les extensions d'un site partagent les mêmes noms. Chaque nom que l'extension crée porte donc son
préfixe, pour ne jamais en écraser un autre :

- les fonctions et les constantes PHP : `quickdrawn_…`, `QUICKDRAWN_…` ;
- les réglages enregistrés : `quickdrawn_walls`, `quickdrawn_wall_<mur>` ;
- les crochets (hooks) : `quickdrawn_updated` ;
- les blocs : `quickdrawn/plan`, `quickdrawn/filters`, `quickdrawn/table` ;
- les codes courts : `[quickdrawn …]` ;
- les classes et les variables CSS : `quickdrawn-…`, `--quickdrawn-…`.

## Les fichiers PHP

Chaque fichier PHP commence par `defined( 'ABSPATH' ) || exit;` : ouvert directement par son adresse, hors
de WordPress, il ne fait rien.

## La sécurité

- **Les droits** : chaque action de l'administration vérifie que la personne a le droit de la faire
  (`current_user_can`), même quand le bouton n'est affiché qu'aux bonnes personnes.
- **Les jetons (nonces)** : chaque formulaire et chaque lien qui change quelque chose porte un jeton
  (`wp_nonce_field`, `wp_nonce_url`), vérifié à l'arrivée (`check_admin_referer`). Cela empêche une autre
  page de déclencher l'action à l'insu de la personne connectée.
- **Les entrées sont nettoyées** dès leur arrivée : `wp_unslash`, puis `sanitize_key`,
  `sanitize_text_field`, `sanitize_file_name`…
- **Les sorties sont échappées au dernier moment**, juste avant d'être écrites dans la page : `esc_html`,
  `esc_attr`, `esc_url`, `wp_kses`. Un nom de voie ou un commentaire peut contenir `<` ou `&` : il
  s'affiche comme du texte, jamais comme du HTML.
- **Les fichiers envoyés** sont contrôlés : leur taille, leur vrai type (un WebP est vraiment une image
  WebP, aux dimensions annoncées). De l'archive, seuls les fichiers attendus sont lus (`plan.json`,
  `plan.webp`, `routes.json`), jamais un chemin qui sortirait du dossier. Le dossier temporaire est
  supprimé ensuite.
- **Les données venues d'un fichier sont revérifiées** par l'extension, même si Quickdrawn les a déjà
  vérifiées : `routes.json` peut avoir été modifié à la main.
- **Rien n'est envoyé à un autre site** sans raison. Seule la recherche des mises à jour interroge GitHub,
  quand WordPress cherche les mises à jour (deux fois par jour, et à l'ouverture des pages Extensions et Mises
  à jour), sans lui donner l'adresse du site (`quickdrawn/inc/updates.php`). La section « External services » de `readme.txt` le dit.

## Les données

- **Les réglages passent par l'API Options** (`get_option`, `update_option`). Les gros réglages, comme le
  plan d'un mur, ne sont pas chargés sur toutes les pages (`autoload` à non).
- **Les fichiers vont dans le dossier `uploads`** (`wp_upload_dir()`, ici `uploads/quickdrawn/<mur>/`),
  jamais dans le dossier de l'extension, qui est remplacé à chaque mise à jour.
- **Désactiver l'extension ne supprime rien.** La supprimer (Extensions > Supprimer) efface ses réglages et
  ses fichiers, par `uninstall.php`.
- **Les API de WordPress plutôt que celles de PHP** : `unzip_file` pour ouvrir une archive (elle marche
  même quand l'hébergement n'a pas l'extension `zip` de PHP), `wp_delete_file`, `wp_remote_get`… Elles
  tiennent compte des réglages et des limites de chaque hébergement.
- **Après un changement des données ou une mise à jour**, l'extension l'annonce par son crochet
  `quickdrawn_updated`, et ne vide elle-même aucun cache : chaque extension de cache a sa commande, que le
  site branche sur ce crochet (`docs/guide.fr.md`, « Un site avec un cache de pages »).

## Les scripts et les styles

- **Déclarés par WordPress, avec la version de l'extension** (`wp_register_script`, avec
  `QUICKDRAWN_VERSION`). Quand la version change, les navigateurs rechargent le fichier au lieu de garder
  l'ancien. Les `block.json` désignent ces scripts par leur nom, sans version à eux : sinon WordPress
  prendrait leur champ `version`, ou à défaut celle de WordPress, qu'on oublierait de changer.
- **Chargés seulement là où il faut** : un bloc déclare ses fichiers dans son `block.json`, et WordPress
  ne les charge que sur les pages où le bloc est placé.
- **Aucun fichier pris sur un autre site** (CDN) : tout est dans l'extension.
- **Les données sont posées dans la page en JSON**, et c'est le JS qui dessine. Elles sont écrites en fin
  de page, hors du contenu : WordPress n'y cherche pas de codes courts, et un nom de voie entre crochets
  reste tel quel. Les `<` et `>` des textes y sont échappés, pour qu'aucun ne ferme la balise `script`.
  Les voies y sont déjà placées sur leurs longueurs, avec leurs couleurs, par le même code PHP qui vérifie
  le fichier : le JS ne compare aucun nom, et une voie acceptée à l'envoi est toujours dessinée.

## Les blocs

- **Un fichier `block.json` par bloc** (`apiVersion` 3) : nom, titre, réglages, scripts et styles.
- **Un rendu fait par le PHP à chaque affichage** (`render_callback`), sans HTML enregistré dans la
  page : une nouvelle version de l'extension change l'affichage de toutes les pages d'un coup.
- **Les blocs d'un même mur fonctionnent ensemble**, où qu'ils soient dans la page, et deux murs restent
  indépendants. Le plan, les filtres et le tableau ne sont que des places dans la page
  (`data-quickdrawn-wall`, `data-quickdrawn-part`) : le JS les relie par leur mur.
- **Les codes courts renvoient un texte échappé** (`esc_html`), et rien aux visiteurs quand ils sont mal
  écrits.

## Les traductions

- **Chaque texte affiché passe par une fonction de traduction**, avec le text domain de l'extension :
  `__( 'Upload', 'quickdrawn' )`, `esc_html__()`, `_n()` pour les pluriels.
- **Pour le JS**, les mêmes fonctions viennent de `wp.i18n`, et `wp_set_script_translations` lui fournit
  les traductions.
- **Les textes sont écrits en anglais**, et la traduction française est fournie dans `languages/`.
  WordPress choisit la langue du site.

## Les contrôles

- **Plugin Check**, l'outil officiel de WordPress, avant chaque version. La CI de GitHub le lance à chaque
  envoi.
- **`readme.txt` au format de WordPress, en anglais** : Requires at least, Tested up to, Requires PHP,
  Stable tag, License, puis les sections Description, Installation, Changelog.
- **L'accessibilité** : tout se fait au clavier, les boutons ont un nom lisible par les lecteurs d'écran,
  les couleurs ne sont jamais la seule information (la couleur d'une voie est aussi écrite).
- **Les plus anciennes versions annoncées** : les tests tournent avec la plus ancienne version de PHP
  acceptée (7.4) et avec la dernière.

## Pour en savoir plus

- [Le manuel des extensions de WordPress](https://developer.wordpress.org/plugins/)
- [Les règles de l'annuaire de wordpress.org](https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/)
- [La sécurité](https://developer.wordpress.org/apis/security/)
- [Les traductions](https://developer.wordpress.org/plugins/internationalization/)
- [Le fichier `block.json`](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/)
- [Le fichier `readme.txt`](https://developer.wordpress.org/plugins/wordpress-org/how-your-readme-txt-works/)
- [Plugin Check](https://wordpress.org/plugins/plugin-check/)
- [L'en-tête Update URI](https://make.wordpress.org/core/2021/06/29/introducing-update-uri-plugin-header-in-wordpress-5-8/)
