# Le guide de l'extension

[English](guide.md) | **Français**

Ce guide s'adresse à la personne qui tient le site. On y voit comment envoyer un mur dans le menu
Quickdrawn, puis comment le montrer dans une page, avec les blocs et les codes courts.

Les captures viennent d'un WordPress d'essai, en français, avec deux murs d'exemple (« Grand mur » et « Mur
au toit »). Elles sont refaites à chaque modification de l'extension sur GitHub. Les tableaux des blocs et
des codes courts sont écrits à partir du code de l'extension, et toujours tenus à jour.

## Le menu Quickdrawn

Il se trouve dans la colonne de gauche de l'administration. Il est ouvert aux éditeurs et aux
administrateurs du site.

### La liste des murs

![La liste des murs du menu Quickdrawn](https://nclro.github.io/wp-quickdrawn/captures/fr/walls.png)

- **Envoyer des fichiers de Quickdrawn** : on y choisit le fichier, puis « Vérifier le fichier ». On
  envoie :
  - l'archive exportée par Quickdrawn (`.zip`), pour un nouveau mur ou pour remplacer un mur ;
  - ou `routes.json` seul, quand seules les voies d'un mur changent : on choisit alors ce mur dans la liste
    « Pour ».
- **Les murs** : pour chacun, son nombre de lignes et de voies, et le dernier envoi. « Modifier » ouvre
  sa page ; « Télécharger les voies » donne le `routes.json` envoyé, à reprendre dans Quickdrawn.

### La vérification, avant d'enregistrer

![La vérification d'un fichier de voies](https://nclro.github.io/wp-quickdrawn/captures/fr/check.png)

Rien ne change sur le site tant qu'on n'a pas cliqué sur « Enregistrer ». La page montre ce qui sera
enregistré : le nombre de lignes et de voies, la liste des voies, et le plan quand on envoie une archive.

- **En rouge, les erreurs** : rien ne peut être enregistré. On corrige le fichier, puis on le renvoie.
- **En jaune, ce qu'il faut regarder** : une couleur hors de la palette, une longueur sans voie. On peut
  enregistrer quand même.
- **Pour un nouveau mur**, on lui donne son nom et son identifiant. L'identifiant (`grand-mur`) est fait de
  minuscules, de chiffres et de tirets : les blocs, les codes courts et les adresses du mur s'en servent.

### La page d'un mur

![La page d'un mur](https://nclro.github.io/wp-quickdrawn/captures/fr/wall.png)

On y trouve les codes courts du mur, prêts à copier, et le téléchargement de ses voies. On peut aussi :

- **le renommer** : son nom se change sans rien casser ;
- **changer son identifiant** : les blocs et les codes courts qui citent l'ancien n'affichent plus rien. Il
  faut alors choisir de nouveau le mur dans chacun ;
- **le supprimer**, avec son image et ses voies.

## Les blocs

Dans l'éditeur d'une page, le bouton « + » propose les blocs de l'extension, dans la catégorie « Widgets » ; « topo » ou
« quickdrawn » les trouvent. On choisit le mur de chaque bloc dans le panneau « Mur », à droite. Sur un site
qui n'a qu'un mur, il est choisi tout seul.

![Un bloc dans l'éditeur, avec le panneau « Mur »](https://nclro.github.io/wp-quickdrawn/captures/fr/editor.png)

Dans l'éditeur, un bloc n'est qu'un cadre qui dit ce qu'il montrera : le plan, les filtres et le tableau
ne se voient que sur le site. Les blocs d'un même mur marchent ensemble, dans l'ordre qu'on veut : une ligne
choisie sur le plan, ou un filtre, change le tableau.

<!-- tools/docs.php: blocks -->

| Bloc | Dans le code | Ce qu'il montre |
|---|---|---|
| **Filtres des voies** | `quickdrawn/filters` | Les filtres des voies d’un mur envoyé dans le menu Quickdrawn : une recherche, une ligne, des cotations, des profils. Ils marchent avec le plan et le tableau du même mur. |
| **Plan d’un mur** | `quickdrawn/plan` | Le plan d’un mur envoyé dans le menu Quickdrawn : un clic sur une ligne montre ses voies. |
| **Tableau des voies** | `quickdrawn/table` | Le tableau des voies d’un mur envoyé dans le menu Quickdrawn : une rangée par voie, triée d’un clic sur un titre. |

| Paramètre | Ce qu'il règle | Blocs |
|---|---|---|
| `wall` | le mur montré, par son identifiant, écrit dans le menu Quickdrawn (`grand-mur`). Sur un site qui n'a qu'un mur, il peut manquer. | tous |
| `align` | la largeur du bloc, choisie dans sa barre d'outils : « Grande largeur » (`wide`) ou « Pleine largeur » (`full`). Sans lui, le bloc prend la largeur du texte. | tous |
| `className` | des classes CSS en plus, pour un style propre au site : Avancé > « Classe(s) CSS additionnelle(s) », dans les réglages du bloc. | tous |

Dans l'éditeur de code, pour le mur `grand-mur` :

```html
<!-- wp:quickdrawn/filters {"wall":"grand-mur"} /-->
<!-- wp:quickdrawn/plan {"wall":"grand-mur"} /-->
<!-- wp:quickdrawn/table {"wall":"grand-mur"} /-->
```

<!-- /tools/docs.php -->

## Les codes courts

Un code court se met dans un texte, dans un paragraphe par exemple. Il donne un nombre, qui change avec le
mur : « Le grand mur a `[quickdrawn routes wall="grand-mur"]` voies. »

<!-- tools/docs.php: shortcodes -->

| Code court | Ce qu'il donne | Pour le mur d'exemple |
|---|---|---|
| `[quickdrawn lines wall="grand-mur"]` | le nombre de lignes du mur | 22 |
| `[quickdrawn routes wall="grand-mur"]` | le nombre de voies du mur, comptées comme le fait un grimpeur : une grande voie compte une fois | 59 |

<!-- /tools/docs.php -->

`wall="…"` donne l'identifiant du mur. Sur un site qui n'a qu'un mur, il peut manquer : `[quickdrawn routes]`.

## Ce que voient les visiteurs quand un mur manque

Un bloc ou un code court dont le mur n'existe pas (supprimé, ou son identifiant changé) n'affiche rien aux
visiteurs. Les éditeurs et les administrateurs connectés voient à sa place un message qui dit quoi faire.

## Un site avec un cache de pages

Une extension de cache (WP Fastest Cache, WP Super Cache, WP Rocket…) garde des copies toutes faites des
pages, et parfois des fichiers CSS et JavaScript réduits. Après chaque changement d'un mur (envoi, nom,
identifiant, suppression) et chaque mise à jour de l'extension, ces copies sont anciennes : tant que le cache
n'est pas vidé, le plan peut ne pas changer, ou ne plus marcher.

L'extension ne vide aucun cache elle-même, car chaque extension de cache a sa propre commande. Elle annonce
chaque changement par l'action `quickdrawn_updated`, sur laquelle le site branche cette commande. Le plus
sûr est un petit fichier PHP dans le dossier `wp-content/mu-plugins/`, par exemple `quickdrawn-cache.php` :
WordPress le charge tout seul, sans activation, et il ne dépend pas du thème. Par exemple avec WP Fastest
Cache, où `true` vide aussi ses fichiers CSS et JavaScript réduits :

```php
<?php
add_action(
	'quickdrawn_updated',
	function () {
		do_action( 'wpfc_clear_all_cache', true );
	}
);
```

Pour une autre extension de cache, sa documentation donne la commande qui vide tout son cache. Sans ce
fichier, il faut vider le cache à la main après chacun de ces changements.
