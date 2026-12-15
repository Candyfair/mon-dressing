# Buanderie

> Spécification de référence pour l’implémentation. Maquettes : `mockups/06-linge/`, captures : `screens/06-linge/`.

## Objectif

Suivre le linge par lots : ce qui est au sale, ce qui sèche, ce qui est sur l’étendoir, ce qui attend le fer.

## Composants du design system

LaundryShelf, StatusIcon, Button. Voir `design-system/components/<Nom>/README.md`.

## Règles et comportements

### Cycle
Au sale → « Lessive faite » → À sécher → (automatique après 24 h, réglable) → Sur l’étendoir → « Linge rangé » → Dressing.
- L’étendoir compte comme rangement (pièces disponibles) par défaut ; désactivable dans les réglages.
- Une pièce « se repasse » (option de la fiche) passe aussi dans « À repasser » une fois sur l’étendoir : double statut tant qu’elle y est. Mouillée (au sale ou à sécher), elle ne se repasse pas encore et n’y figure pas. Rangée sans être repassée, elle reste dans « À repasser » (panier propre). Repassée sur l’étendoir, elle est aussi rangée au Dressing.
- « À repasser » est une étagère comme les autres : pas de carrousel de repassage.

### Tout ranger d’un coup
- Lien « Tout est lavé et rangé » entre le titre et la première étagère, tant qu’une pièce est au sale, à sécher ou sur l’étendoir. Pour qui revient après une longue absence avec tout son linge lavé.
- Premier toucher : le lien devient la pastille pleine `select` « Tout ranger ? » ; deuxième toucher : tout part au Dressing par les étapes du cycle. Sans second toucher, la question se replie après 4 s.
- Les pièces à repasser restent dans « À repasser » (panier propre).
- Buanderie vide : « Tout est propre et rangé. » comme le « Tout est rangé » de la fin du tri (police d’affichage, 30 pt), avec en dessous la grenouille avec son panier à linge, propre à cet écran (à dessiner par Candice, décision du 15/12/2026 ; d’ici là, celle de l’accueil). Nom accessible : « Grenouille avec son panier à linge ». Elle est animée (`SPEC.md` §9.9) ; son animation reste à définir sur le prototype, comme sa pose et sa taille (assise et moins haute, peut-être). Mouvement réduit : immobile.

### Animations
- Une pièce rangée par « Linge rangé » ou « Repassé » s’efface dans une petite explosion de cotillons (les points de la validation, couleurs de fête), puis l’étagère se resserre.
- « Tout ranger ? » confirmé : une grande explosion de cotillons part du haut de l’écran et les cotillons retombent doucement sur tout l’écran (environ 3,4 s), pendant que les étagères s’effacent et que la suite apparaît en fondu : les pièces qui restent à repasser, ou la Buanderie vide.
- La même pluie de cotillons accompagne l’apparition de « Tout est propre et rangé. » quand les actions des étagères vident la Buanderie (après la petite explosion de la dernière pièce rangée). Pas quand la Buanderie est déjà vide à l’ouverture.
- Mouvement réduit : sans animation.

### Étagères
- En-tête de section : icône de statut, titre, compte, sous-titre éventuel (« Sec demain matin » : un moment de la journée, sans heure, le séchage dépendant aussi de l’humidité ; « 3 prêtes · 2 à repasser »), action à droite.
- Toucher une pièce la sélectionne (exception à « toucher = voir en grand », propre à la Buanderie) : coche en bas à droite. Une seule section sélectionnée à la fois : sélectionner dans une section vide la sélection des autres. Elle se vide après l’action.
- Pastille « Tout » : pointillés au repos, pleine quand tout est sélectionné, repasse en pointillés dès qu’une pièce est décochée.
- Actions en contour au repos (inactives), remplies en `select` avec le compte dès qu’il y a une sélection (« Lessive faite · 2 »), les mêmes sur chaque étagère.
- À sécher : pas de pastille « Tout », seulement le lien « Déjà sec ? ».
- Badges : étendoir sur les pièces de « À repasser » qui sont sur l’étendoir ; fer sur les pièces de l’étendoir à repasser. Posés sur un disque et un anneau `ground` opaques pour rester lisibles sur une pièce claire en sombre.

## Accessibilité

- Chaque section est une région nommée (« Au sale, 5 pièces »).
- Pièces sélectionnables : état coché annoncé.
- « Tout » : « Tout sélectionner ».

## Écrans validés

### AE1 — Buanderie — repos, actions en contour (clair)

- Capture : `screens/06-linge/Laundry-AE1-Repos.webp`
- Maquette : `mockups/06-linge/Laundry-AE1-Repos.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale


### AE2 — Buanderie — deux pièces sélectionnées (clair)

- Capture : `screens/06-linge/Laundry-AE2-Quelques-Pieces.webp`
- Maquette : `mockups/06-linge/Laundry-AE2-Quelques-Pieces.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite · 2 »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale


### AE3 — Buanderie — « Tout » sélectionné (clair)

- Capture : `screens/06-linge/Laundry-AE3-Tout.webp`
- Maquette : `mockups/06-linge/Laundry-AE3-Tout.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite · 5 »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale


### AF1 — Buanderie sombre — repos (sombre)

- Capture : `screens/06-linge/Dark-AF1-Linge-Repos.webp`
- Maquette : `mockups/06-linge/Dark-AF1-Linge-Repos.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale


### AF2 — Buanderie sombre — deux pièces sélectionnées (sombre)

- Capture : `screens/06-linge/Dark-AF2-Linge-Selection.webp`
- Maquette : `mockups/06-linge/Dark-AF2-Linge-Selection.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite · 2 »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale


### AF3 — Buanderie sombre — « Tout » sélectionné (sombre)

- Capture : `screens/06-linge/Dark-AF3-Linge-Tout.webp`
- Maquette : `mockups/06-linge/Dark-AF3-Linge-Tout.html`


Textes visibles (dans l’ordre de lecture) :

- « Buanderie »
- « 13 pièces en cours »
- « Au sale »
- « 5 »
- « Lessive faite · 5 »
- « Tout »
- « À sécher »
- « 2 »
- « Sec demain vers 9 h »
- « Déjà sec ? »
- « Sur l’étendoir »
- « 3 prêtes · 2 à repasser »
- « Linge rangé »
- « À repasser »
- « 3 »
- « Repassé »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- section — Au sale, 5 pièces
- button — Tout sélectionner
- button — Chemise blanche
- button — T-shirt rayé
- button — Débardeur noir
- button — Pull en laine gris
- section — À sécher, 2 pièces
- button — Jean brut
- button — T-shirt blanc
- section — Sur l’étendoir, 5 pièces
- button — Chemise bleu ciel
- img — À repasser
- button — Chemise en jean
- button — Robe portefeuille
- button — Chemise à carreaux
- section — À repasser, 3 pièces
- img — Sur l’étendoir
- button — Chemise en lin
- nav — Navigation principale

