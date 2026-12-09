# Quickdrawn pour WordPress

[English](README.md) | **Français**

Une extension WordPress qui affiche sur un site le topo d'un ou de plusieurs murs d'escalade : le plan
cliquable, les filtres et le tableau des voies. Elle lit l'archive exportée par
[Quickdrawn](https://nclro.github.io/quickdrawn/) ([son dépôt](https://github.com/nclro/quickdrawn)), qui
repère les dégaines et les relais sur l'image d'un mur.

**[Voir l'aperçu](https://nclro.github.io/wp-quickdrawn/)** : le topo d'un mur d'exemple, tel qu'une page du
site le montre, et [ce que colore chaque variable CSS](https://nclro.github.io/wp-quickdrawn/variables.html).

**[Lire le guide](docs/guide.fr.md)** : envoyer un mur, puis le montrer dans une page avec les blocs et les
codes courts, captures à l'appui.

## Ce qu'elle fait

- **Trois blocs**, à placer où l'on veut dans une page :
  - **Plan d'un mur** : l'image du mur, avec ses lignes et leurs voies. Une ligne se choisit d'un clic, ou
    par l'adresse de la page (`#ligne-12`), ce qui permet de la donner en lien ou en QR code ;
  - **Filtres des voies** : une recherche, la ligne, une réglette des cotations et le profil des voies ;
  - **Tableau des voies** : une rangée par voie, triable, en cartes sur téléphone.
- **Deux codes courts**, pour les nombres du mur dans un texte : `[quickdrawn lines]` et
  `[quickdrawn routes]`.
- **Plusieurs murs** par site, chacun avec ses blocs.
- **Le menu Quickdrawn** de l'administration : on y envoie l'archive de Quickdrawn, ou `routes.json` seul
  quand seules les voies changent. Tout est vérifié et montré avant d'être enregistré.
- **En anglais et en français**, selon la langue du site, et lisible sur téléphone.

## Installer

1. Télécharger `quickdrawn.zip` depuis [la dernière version](https://github.com/nclro/wp-quickdrawn/releases/latest).
2. Dans WordPress : Extensions > Ajouter une extension > Téléverser une extension, choisir le fichier, puis
   activer l'extension.
3. Dans le menu Quickdrawn, envoyer l'archive exportée par Quickdrawn.
4. Dans une page, ajouter les blocs du mur.

Il faut WordPress 6.8 et PHP 7.4, au moins. Les versions suivantes sont proposées par WordPress, comme
celles des autres extensions : quand WordPress cherche les mises à jour, le site demande à GitHub le numéro
de la dernière version.

## Documentation

- [`docs/guide.fr.md`](docs/guide.fr.md) : le guide de l'extension, avec des captures : le menu Quickdrawn, les
  blocs et leurs paramètres, les codes courts ;
- `docs/variables-css.md` : donner aux blocs les couleurs du thème du site ;
- `docs/contribuer.md` : travailler sur l'extension (essais, contrôles, écriture du code, versions, ce qui
  ne se publie jamais) ;
- `docs/bonnes-pratiques.md` : les règles de WordPress pour une extension, et comment elles s'appliquent
  ici ;
- `docs/a-faire.md` : ce qui reste à faire.

## Licence

GNU GPL, version 3 ou toute version ultérieure : le texte de la version 3 est dans `LICENSE`.
