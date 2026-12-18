# Les variables CSS

L'extension prend la police, les tailles et les couleurs du thème du site. Sans réglage, toutes ses couleurs
viennent de la couleur du texte de la page : le texte lui-même, et des teintes plus ou moins claires de cette
couleur pour les fonds et les bordures. Elle va donc sur un thème clair comme sur un thème sombre, mais sans
les couleurs du site.

Un thème lui donne ses couleurs avec neuf variables. La
[page des variables](https://nclro.github.io/wp-quickdrawn/variables.html) de l'aperçu les montre sur les
blocs : chaque variable a un numéro, placé sur le rendu, et ce qu'elle colore clignote quand on la pointe ou
qu'on la touche.

Un thème d'exemple, `preview/example-theme.css`, montre ce qu'on peut obtenir : des couleurs, puis une
autre allure, avec des tailles fixes, des titres en petites majuscules, les cotations sur la couleur de leur
voie et les consignes en pastilles. L'aperçu le montre avec le choix « Thème de la page : exemple », au-dessus
des blocs. Il peut servir de point de départ, à recopier dans le CSS du site puis à adapter.

## Les neuf variables

| Variable | Ce qu'elle colore | Sans réglage |
|---|---|---|
| `--quickdrawn-text` | les textes | la couleur du texte de la page |
| `--quickdrawn-muted` | les textes secondaires : la couleur sous une cotation, les longueurs d'une voie, les repères de la réglette | le texte, plus clair |
| `--quickdrawn-accent` | la ligne pointée ou choisie sur le plan, la réglette, les cases, le trait sous les titres du tableau, le bord d'un profil choisi | le texte |
| `--quickdrawn-link` | le texte d'un profil choisi, et d'un bouton ou d'un numéro de ligne sous la souris | le texte |
| `--quickdrawn-dark` | sur le plan, par-dessus l'image du mur : les lignes et les numéros des disques | un gris foncé, quelle que soit la page |
| `--quickdrawn-surface` | le fond du plan et des filtres | une teinte légère du texte |
| `--quickdrawn-border` | les bordures, et les traits entre les rangées du tableau | une teinte du texte |
| `--quickdrawn-highlight` | le fond d'un profil choisi, et de la rangée sous la souris | une teinte légère du texte |
| `--quickdrawn-background` | le fond des cartes et des boutons ; aussi celui de l'infobulle, des poignées de la réglette et du nombre d'un profil choisi | aucun pour les cartes et les boutons ; le fond du navigateur pour les autres |

**`--quickdrawn-background` et `--quickdrawn-text` se règlent ensemble.** L'infobulle, les poignées de la
réglette et le nombre d'un profil choisi ont toujours un fond : sans réglage, celui du navigateur, avec son
texte. Leur fond prend `--quickdrawn-background` dès qu'elle est réglée, et leur texte `--quickdrawn-text` dès
qu'elle l'est : si une seule des deux est réglée, ce texte peut ne plus se lire sur ce fond.

## Les régler

Les variables s'écrivent dans le CSS du site, sur `:root`, pour toutes les pages :

```css
:root {
  --quickdrawn-accent: #2563eb;
  --quickdrawn-highlight: #eef4ff;
}
```

Une variable peut reprendre une couleur de la palette du thème : `var(--wp--preset--color--accent-1)`. Le nom
dépend du thème : `--wp--preset--color--` suivi de l'identifiant de la couleur dans sa palette.

Ce CSS s'écrit à l'un de ces endroits :

- **dans un thème de blocs**, celui des thèmes récents : Apparence > Éditeur > Styles, puis « CSS
  supplémentaire » ;
- **dans un thème classique** : Apparence > Personnaliser > « CSS additionnel » ;
- **dans le fichier `style.css` du thème**, quand on le maintient soi-même. Il vaut mieux alors un thème
  enfant, que les mises à jour du thème n'effacent pas.

## L'épaisseur et l'écart des traits

Sur le plan, les voies d'une ligne sont dessinées côte à côte : chacune par un trait de ses couleurs, bordé de
sombre. Deux autres variables les règlent : `--quickdrawn-trait-width`, la largeur d'un trait sans son bord, et
`--quickdrawn-trait-gap`, l'écart entre les bords de deux traits voisins. Elles s'écrivent au même endroit que
les couleurs :

```css
:root {
  --quickdrawn-trait-width: 5.5;
  --quickdrawn-trait-gap: 1;
}
```

Ce sont des nombres sans unité : ils suivent la taille du plan, quels que soient le mur et l'écran. Dans le
CSS, les décimales s'écrivent avec un point : `5.5`, et non `5,5`, qui serait lu comme 5. Le bord ajoute 0,9
de chaque côté du trait :

- sans réglage, un trait est large de 4,5 ; une largeur de 0 ou moins est ignorée ;
- sans réglage, l'écart vaut 2 ;
- à 0, les bords des traits se touchent ;
- en dessous de 0, ils se chevauchent, jusqu'à −1,8, où leurs couleurs se touchent : l'écart ne descend pas plus
  bas.

Contrairement aux couleurs, la largeur et l'écart ne sont lus qu'une fois, quand le plan est dessiné. Ils
doivent donc être écrits dans une feuille de style chargée normalement : une extension qui retarde le
chargement du CSS peut les faire ignorer. Ils ne changent pas non plus dans une règle `@media`, par exemple
quand on tourne le téléphone.

## Aller plus loin : les classes

Toutes les classes de l'extension commencent par `quickdrawn-`. Un thème peut les reprendre pour changer plus
que les couleurs, par exemple pour écrire les noms des voies en italique :

```css
.quickdrawn-name { font-style: italic; }
```

Dans ces règles, un thème emploie les neuf variables, et `--quickdrawn-route` : sur une carte et sur une
cotation, la couleur de la voie (la première, pour une voie de deux couleurs). Par exemple, pour teinter une
carte de la couleur de sa voie :

```css
.quickdrawn-card { background: color-mix(in srgb, var(--quickdrawn-route) 30%, #fff); }
```

Les autres variables de l'extension, comme `--quickdrawn-muted-colour`, lui sont propres et peuvent changer.

Les variables sont faites pour durer ; les classes, elles, peuvent changer avec une nouvelle version de
l'extension. Après une mise à jour, on vérifie donc ce qu'un thème leur a ajouté.

## Essayer des couleurs dans l'aperçu

L'aperçu se fabrique en local (voir « Essayer l'extension » dans `docs/contribuer.md`). On peut y essayer une
feuille de style avant de la mettre dans le thème :

1. l'écrire dans un dossier dont le nom commence par `_`, qui reste hors git, par exemple
   `_essais/couleurs.css` ;
2. lancer le serveur à la racine du dépôt, pour cet ordinateur seulement : `python3 -m http.server --bind 127.0.0.1` ;
3. ouvrir <http://127.0.0.1:8000/_site/variables.html?css=../_essais/couleurs.css>.

La feuille donnée par `?css=` est chargée après celle de l'extension. Seule une feuille du même site est
acceptée.
