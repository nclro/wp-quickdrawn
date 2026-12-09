# Ce qui reste à faire

Les travaux prévus, et pas encore faits. Ce qui est fait sort de la liste.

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
