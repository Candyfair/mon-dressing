# Ajout en rafale

> Spécification de référence pour l’implémentation. Maquettes : `mockups/07-ajout-en-rafale/`, captures : `screens/07-ajout-en-rafale/`.

## Objectif

Ajouter beaucoup de vêtements vite : photo, type, enregistrer, photo suivante.

## Composants du design system

Sheet, Option (tuiles de type, bascules, usages), Button. Voir `design-system/components/<Nom>/README.md`.

## Règles et comportements

### Proposition d’effacer la démo (AV1, AW1)
- Les pièces de démo et celles de l’utilisatrice ne cohabitent pas par défaut.
- Quand l’utilisatrice commence à photographier ses propres vêtements alors que des pièces de démo existent, une popup s’ouvre sur l’appareil photo, avant la première photo : « Supprimer le dressing de démo ? », « Vous commencez votre propre dressing. Les pièces d’exemple disparaissent du Dressing, de la Buanderie et des tenues. », « Si vous les gardez, vous pourrez les supprimer plus tard dans les réglages. », boutons « Garder » (contour) et « Supprimer » (prune).
- « Supprimer » efface toutes les pièces de démo, puis l’appareil photo reste ouvert pour la première photo.
- « Garder » : les pièces de démo restent et se suppriment depuis les réglages (« Supprimer les pièces de démo », `10-reglages.md`). La proposition n’est plus refaite.
- Même composant Popup et mêmes boutons que la suppression du dressing de démo dans les réglages (AN4), sans illustration. Focus initial sur « Garder », comme le veut le composant.

### Appareil photo (BA1, remplace AG1)
- Plein écran, toujours sombre (dans les deux thèmes) : on y voit mieux la photo. *Validé le 05/12/2026.*
- Seule la zone de cadrage montre l’image nette : un rectangle arrondi (311 × 340 pt, rayon 26 pt, à 32 pt des bords, haut à 302 pt) avec quatre coins dessinés autour (3,5 pt, moutarde). Tout le reste de l’image est recouvert d’un voile nuit à 86 % (`rgba(19,27,22,0.86)`), qui sert aussi de fond au texte.
- En haut : « Fermer » (rond en verre) à gauche, « Terminer » à droite (bouton rempli prune `#6E3B41`, texte crème, liseré crème comme les autres boutons prune en sombre).
- Titre « Ajouter un nouveau vêtement » (Space Grotesk 22 pt, une ligne), puis « Prenez vos pièces en rafale, une photo par vêtement : elles s’ajoutent à la suite. » en texte secondaire.
- Trois consignes de pose, chacune avec une icône dans une pastille : « À plat, sur un fond uni qui contraste », « Bien éclairée, sans ombre ni pli », « Entière, au centre du cadre ».
- Sous les coins du bas, centré, en texte secondaire : « Le cadre est un repère : la photo garde aussi ce qui dépasse. » La photo n’est pas recadrée au cadre. Absent de BA1 (Candice, 05/12/2026).
- En bas : pile des pièces déjà prises avec leur nombre (pastille moutarde), déclencheur au centre (anneau et disque moutarde, couleur des actions en sombre), galerie à droite (rond en verre).

### Feuille de type (AG2, AG4, AG5)
- Après la photo : détourage en cours (« Détourage… »), puis « Quel type de pièce ? » : récents, puis tous les types en tuiles, rangés sous « Hauts », « Bas », « Robes et combinaisons », « Vestes et manteaux » et « Chaussures », dans cet ordre. Un type récent reste aussi dans sa section. Ces sections ne servent qu’à l’affichage : elles ne changent pas la catégorie de la pièce. La maquette montre encore « Tous les types » : cette spec prime (Candice, 21 nov.).
- Bascules : Favori, Pièce forte, Se repasse.
- « Plus de détails · facultatif » : usages par groupes — Météo (Chaud, Doux, Frais, Froid, Pluie), Activité (Bureau, Télétravail, Détente, Sport), Déplacement (À pied, Vélo, Trottinette, Transports en commun, Voiture, Moto), Occasion (Quotidien, Festif, Cérémonie, Entretien professionnel).
- Texte d’aide : « Sans précision dans une sous-catégorie, la pièce est proposée dans tous les cas. Choisissez des usages pour ne la proposer qu’à ces moments-là. »
- L’application ne déduit jamais les usages et ne fait pas de recommandation.
- « Enregistrer · photo suivante » : enregistre et revient à l’appareil photo.
- La feuille suit le thème ; l’appareil photo reste sombre.

### Accès refusé (AG3)
- « L’appareil photo est désactivé », explication, « Ouvrir les réglages », « Choisir dans la galerie ».

### Mise en œuvre
- Détourage local sur le téléphone (aucun envoi d’image). Si le détourage échoue, la photo d’origine est utilisée (voir la fiche, AJ3).

## Accessibilité

- Bascules : rôle interrupteur, état annoncé.
- Usages : boutons à bascule (`aria-pressed`), coche visible en plus du contour.
- Déclencheur photo : nom « Prendre la photo ».

## Questions ouvertes

- Bibliothèque de détourage sur l’appareil (iOS : Vision ; Android : ML Kit Subject Segmentation) à valider.

## Écrans validés

### AV1 — Proposition de supprimer le dressing de démo (clair)

- Capture : `screens/07-ajout-en-rafale/Add-AV1-Supprimer-Demo.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AV1-Supprimer-Demo.html`


Textes visibles (dans l’ordre de lecture) :

- « Terminer »
- « Ajouter un nouveau vêtement »
- « Prenez vos pièces en rafale, une photo par vêtement : elles s’ajoutent à la suite. »
- « À plat, sur un fond uni qui contraste »
- « Bien éclairée, sans ombre ni pli »
- « Entière, au centre du cadre »
- « Supprimer le dressing de démo ? »
- « Vous commencez votre propre dressing. Les pièces d’exemple disparaissent du Dressing, de la Buanderie et des tenues. »
- « Si vous les gardez, vous pourrez les supprimer plus tard dans les réglages. »
- « Garder »
- « Supprimer »


Noms accessibles :

- button — Fermer
- button — Prendre la photo
- button — Choisir dans la galerie


### AW1 — Sombre — proposition de supprimer le dressing de démo (sombre)

- Capture : `screens/07-ajout-en-rafale/Dark-AW1-Supprimer-Demo.webp`
- Maquette : `mockups/07-ajout-en-rafale/Dark-AW1-Supprimer-Demo.html`


Textes visibles (dans l’ordre de lecture) :

- « Terminer »
- « Ajouter un nouveau vêtement »
- « Prenez vos pièces en rafale, une photo par vêtement : elles s’ajoutent à la suite. »
- « À plat, sur un fond uni qui contraste »
- « Bien éclairée, sans ombre ni pli »
- « Entière, au centre du cadre »
- « Supprimer le dressing de démo ? »
- « Vous commencez votre propre dressing. Les pièces d’exemple disparaissent du Dressing, de la Buanderie et des tenues. »
- « Si vous les gardez, vous pourrez les supprimer plus tard dans les réglages. »
- « Garder »
- « Supprimer »


Noms accessibles :

- button — Fermer
- button — Prendre la photo
- button — Choisir dans la galerie


### BA1 — Ajouter un nouveau vêtement — appareil photo toujours sombre (sombre)

- Capture : `screens/07-ajout-en-rafale/Dark-BA1-Rafale-Cadre.webp`
- Maquette : `mockups/07-ajout-en-rafale/Dark-BA1-Rafale-Cadre.html`


Textes visibles (dans l’ordre de lecture) :

- « Terminer »
- « Ajouter un nouveau vêtement »
- « Prenez vos pièces en rafale, une photo par vêtement : elles s’ajoutent à la suite. »
- « À plat, sur un fond uni qui contraste »
- « Bien éclairée, sans ombre ni pli »
- « Entière, au centre du cadre »
- « Le cadre est un repère : la photo garde aussi ce qui dépasse. »
- « 3 »


Noms accessibles :

- button — Fermer
- button — 3 pièces ajoutées, voir
- button — Prendre la photo
- button — Choisir dans la galerie


### AG1 — Ajout en rafale — appareil photo (toujours sombre) (clair) — *remplacé par BA1, gardé pour l’historique*

- Capture : `screens/07-ajout-en-rafale/Add-AG1-Camera.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AG1-Camera.html`


Textes visibles (dans l’ordre de lecture) :

- « Ajout en rafale »
- « Terminer »
- « Posez la pièce à plat, bien éclairée »
- « 3 »


Noms accessibles :

- button — Fermer
- button — 3 pièces ajoutées, voir
- button — Prendre la photo
- button — Choisir dans la galerie


### AG2 — Ajout en rafale — type de pièce, détourage en cours (clair)

- Capture : `screens/07-ajout-en-rafale/Add-AG2-Type.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AG2-Type.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Détourage… »
- « Quel type de pièce ? »
- « Récents »
- « T-shirt »
- « Chemise »
- « Jean »
- « Hauts » (T-shirt, Débardeur, Chemise, Blouse, Haut en coton, Haut en laine, Sweat, Pull, Gilet, Blazer)
- « Bas » (Jean, Pantalon, Jupe, Short)
- « Robes et combinaisons » (Robe, Combinaison, Salopette)
- « Vestes et manteaux » (Veste, Manteau, Imperméable)
- « Chaussures » (Baskets, Bottines, Chaussures)
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo


### AG4 — Ajout en rafale — « Plus de détails » ouvert (clair)

- Capture : `screens/07-ajout-en-rafale/Add-AG4-Plus-De-Details.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AG4-Plus-De-Details.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Pièce détourée »
- « T-shirt »
- « Changer de type »
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Sans précision dans une sous-catégorie, la pièce est proposée dans tous les cas. Choisissez des usages pour ne la proposer qu’à ces moments-là. »
- « Météo »
- « Chaud »
- « Doux »
- « Frais »
- « Froid »
- « Pluie »
- « Activité »
- « Bureau »
- « Télétravail »
- « Détente »
- « Sport »
- « Déplacement »
- « À pied »
- « Vélo »
- « Trottinette »
- « Transports en commun »
- « Voiture »
- « Moto »
- « Occasion »
- « Quotidien »
- « Festif »
- « Cérémonie »
- « Entretien professionnel »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo
- group — Météo
- group — Activité
- group — Déplacement
- group — Occasion


### AG5 — « Plus de détails » — fin de la liste (défilement) (clair)

- Capture : `screens/07-ajout-en-rafale/Add-AG5-Plus-De-Details-Fin.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AG5-Plus-De-Details-Fin.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Pièce détourée »
- « T-shirt »
- « Changer de type »
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Sans précision dans une sous-catégorie, la pièce est proposée dans tous les cas. Choisissez des usages pour ne la proposer qu’à ces moments-là. »
- « Météo »
- « Chaud »
- « Doux »
- « Frais »
- « Froid »
- « Pluie »
- « Activité »
- « Bureau »
- « Télétravail »
- « Détente »
- « Sport »
- « Déplacement »
- « À pied »
- « Vélo »
- « Trottinette »
- « Transports en commun »
- « Voiture »
- « Moto »
- « Occasion »
- « Quotidien »
- « Festif »
- « Cérémonie »
- « Entretien professionnel »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo
- group — Météo
- group — Activité
- group — Déplacement
- group — Occasion


### AG3 — Ajout en rafale — accès à l’appareil photo refusé (clair)

- Capture : `screens/07-ajout-en-rafale/Add-AG3-Acces-Refuse.webp`
- Maquette : `mockups/07-ajout-en-rafale/Add-AG3-Acces-Refuse.html`


Textes visibles (dans l’ordre de lecture) :

- « L’appareil photo est désactivé »
- « Frog-à-porter en a besoin pour photographier vos vêtements. Vous pouvez l’autoriser dans les réglages du téléphone. »
- « Ouvrir les réglages »
- « Choisir dans la galerie »


Noms accessibles :

- button — Fermer


### AH2 — Feuille sombre — type de pièce (sombre)

- Capture : `screens/07-ajout-en-rafale/Dark-AH2-Type.webp`
- Maquette : `mockups/07-ajout-en-rafale/Dark-AH2-Type.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Détourage… »
- « Quel type de pièce ? »
- « Récents »
- « T-shirt »
- « Chemise »
- « Jean »
- « Hauts » (T-shirt, Débardeur, Chemise, Blouse, Haut en coton, Haut en laine, Sweat, Pull, Gilet, Blazer)
- « Bas » (Jean, Pantalon, Jupe, Short)
- « Robes et combinaisons » (Robe, Combinaison, Salopette)
- « Vestes et manteaux » (Veste, Manteau, Imperméable)
- « Chaussures » (Baskets, Bottines, Chaussures)
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo


### AH4 — Feuille sombre — « Plus de détails » (sombre)

- Capture : `screens/07-ajout-en-rafale/Dark-AH4-Plus-De-Details.webp`
- Maquette : `mockups/07-ajout-en-rafale/Dark-AH4-Plus-De-Details.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Pièce détourée »
- « T-shirt »
- « Changer de type »
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Sans précision dans une sous-catégorie, la pièce est proposée dans tous les cas. Choisissez des usages pour ne la proposer qu’à ces moments-là. »
- « Météo »
- « Chaud »
- « Doux »
- « Frais »
- « Froid »
- « Pluie »
- « Activité »
- « Bureau »
- « Télétravail »
- « Détente »
- « Sport »
- « Déplacement »
- « À pied »
- « Vélo »
- « Trottinette »
- « Transports en commun »
- « Voiture »
- « Moto »
- « Occasion »
- « Quotidien »
- « Festif »
- « Cérémonie »
- « Entretien professionnel »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo
- group — Météo
- group — Activité
- group — Déplacement
- group — Occasion


### AH5 — Feuille sombre — fin de la liste (sombre)

- Capture : `screens/07-ajout-en-rafale/Dark-AH5-Plus-De-Details-Fin.webp`
- Maquette : `mockups/07-ajout-en-rafale/Dark-AH5-Plus-De-Details-Fin.html`


Textes visibles (dans l’ordre de lecture) :

- « Reprendre »
- « Pièce détourée »
- « T-shirt »
- « Changer de type »
- « Favori »
- « Pièce forte »
- « Se repasse »
- « Plus de détails »
- « · facultatif »
- « Sans précision dans une sous-catégorie, la pièce est proposée dans tous les cas. Choisissez des usages pour ne la proposer qu’à ces moments-là. »
- « Météo »
- « Chaud »
- « Doux »
- « Frais »
- « Froid »
- « Pluie »
- « Activité »
- « Bureau »
- « Télétravail »
- « Détente »
- « Sport »
- « Déplacement »
- « À pied »
- « Vélo »
- « Trottinette »
- « Transports en commun »
- « Voiture »
- « Moto »
- « Occasion »
- « Quotidien »
- « Festif »
- « Cérémonie »
- « Entretien professionnel »
- « Enregistrer · photo suivante »


Noms accessibles :

- button — Reprendre la photo
- group — Météo
- group — Activité
- group — Déplacement
- group — Occasion

