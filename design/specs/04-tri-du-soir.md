# Tri du soir

> Spécification de référence pour l’implémentation. Maquettes : `mockups/04-tri-du-soir/`, captures : `screens/04-tri-du-soir/`.

## Objectif

Le soir, ranger la tenue portée en quelques gestes : chaque pièce part au linge, s’aère ou retourne dans l’armoire. Le compteur de ports est mis à jour.

## Composants du design system

SortCard, RadialMenu, StatusIcon, Button, NightBackground. Voir `design-system/components/<Nom>/README.md`.

## Règles et comportements

### Déclenchement
- Après l’heure réglée (« Tri du soir à partir de », 20 h par défaut), Aujourd’hui devient le tri pour la tenue validée dans la journée.
- Si aucune tenue n’a été validée explicitement, le tri reprend celle qui était affichée à la dernière fermeture de l’application ce jour-là. Trier cette tenue la compte comme portée.
- Une tenue incomplète (validée ou reprise à la fermeture) se trie sur ses seules pièces : la pièce manquante n’est pas dans le dressing, rien n’est compté pour elle (décision de Candice du 21/11/2026).
- Pas de tri si cette tenue n’avait aucune pièce, ni si l’application n’a pas été ouverte de la journée. Rien n’est compté comme porté.
- Carte en haut : « Ranger la tenue du jour », « Appui long sur chaque pièce », progression (« 2 pièces triées sur 5 »).

### Trier une pièce
- Appui long sur une pièce : éventail limité à Aérer, Au sale, Ranger, autour du doigt ; glisser vers une option puis relâcher. Relâcher sur un statut déjà actif le retire. Favori n’est pas un tri : il n’est pas dans l’éventail et reste dans le Dressing (décision de Candice du 21/11/2026).
- « Aérer » est proposé tant que l’aération n’a pas été désactivée.
- Une option « conseillée » est mise en avant (anneau moutarde, « Conseillé : aérer ») : aérer tant que le nombre de ports avant lavage n’est pas atteint (réglage « Ports avant lavage », valeurs de départ d’après l’ADEME), au sale ensuite. Aération désactivée : sous la limite, « au sale » pour les hauts et les pièces une pièce (robe, combinaison), « ranger » pour les bas et les couches (décision de Candice du 28/11/2026). C’est une indication, jamais une décision.
- Une pièce déjà triée : l’éventail met en avant le choix fait (« Sélectionné : au sale »), plus le conseil. Relâcher sur ce choix le retire, et le conseil revient (décision de Candice du 21/11/2026).
- Pendant le tri, une pièce ne montre que son choix : les badges du matin (aération, étendoir, pièce forte, favori) sont masqués, pour ne pas laisser croire qu’elle est déjà triée (décision de Candice du 21/11/2026).
- Chaussures : l’éventail propose seulement Aérer et Ranger (on aère ses chaussures entre deux ports, on ne les lave pas). « Ranger » est déjà choisi à l’entrée du tri. Des chaussures aérées ne comptent pas comme un lavage évité ; le lendemain, elles restent proposées avec l’icône du balcon, après les paires rangées (décision de Candice du 28/11/2026).
- Tenue reprise à la fermeture : ses rangées restent glissables pendant le tri, pour remettre la pièce vraiment portée. Une tenue validée garde ses rangées figées.
- Tenue incomplète : la rangée vide propose « Ajouter la pièce portée » (ajout en rafale). La pièce ajoutée rejoint la tenue et se trie comme les autres (décision de Candice du 21/11/2026).
- Le choix apparaît en icône en haut à droite de la pièce, au-dessus de toutes les photos (un pantalon long ne cache pas l’icône des chaussures) ; les pièces triées ne sont pas estompées.
- Deux teintes seulement, selon l’issue : linge (`sort-linge`) ou reporté (`sort-reporte`).
- Bouton rond « Ranger le reste : N pièces », à gauche de « Terminer le tri », tant qu’une pièce n’a pas de choix, aux couleurs de l’icône « Ranger » (`sort-reporte`). Le premier appui l’étire en pastille de la même teinte, sur deux lignes : « Ranger le reste / et terminer ? ». Le second appui choisit « Ranger » pour chaque pièce sans choix et termine le tri, sans passer par « Terminer le tri » : la pastille se replie sur place, les icônes « Ranger » apparaissent sur ces pièces l’une après l’autre (chacune grossit puis se pose), puis l’armoire file d’un coup dans « Terminer le tri » et s’y fond. Le bouton encaisse le choc (il se déforme et rebondit comme la bulle du menu), puis réagit comme à la validation du matin (rebond, anneau, points), et le tri se termine. Le rythme suit celui de la validation du matin. L’envol des pièces viendra ensuite. Mouvement réduit : le tri se termine tout de suite (décision de Candice du 21/11/2026).
- Les choix restent modifiables à l’écran ; rien n’est enregistré avant « Terminer le tri ». Si l’application est fermée avant, les choix sont perdus (décision de Candice du 21/11/2026).
- Première fois qu’une pièce peut s’aérer : invite « Aérer plutôt que laver ? » (Activer l’aération / Pas maintenant), à l’entrée du tri, avant tout choix, quand une pièce (hors chaussures) a « aérer » pour conseil. La réponse est enregistrée tout de suite, c’est un réglage et non le tri. « Pas maintenant » désactive l’aération : « Aérer » quitte l’éventail et l’invite ne revient plus (réactivable dans les réglages). Fermer la feuille sans répondre (voile, glissement, croix) n’enregistre rien : l’invite revient au tri suivant, et « Aérer » reste proposé ce soir (décision de Candice du 28/11/2026).

### Fin du tri
- « Terminer le tri » est actif dès l’entrée du tri, à la place du bouton « Je porte cette tenue ».
- Une pièce portée puis mise au sale dans la journée (depuis le Dressing, par exemple), ou déjà à sécher, montre « au sale » dès l’entrée du tri. L’appui long ouvre quand même l’éventail, avec « Déjà au sale » à la place du conseil : on informe, on n’impose pas (lavée et rangée depuis, elle peut être rangée). Son port compte (Candice, 28/11/2026).
- La carte « Tenue rangée » garde le résumé du tri : une pièce déplacée plus tard dans la soirée ne le change pas (Candice, 28/11/2026).
- Une pièce non triée n’a pas été portée : s’il en reste, le premier appui étire le bouton en pastille (« 2 pièces non triées · Non portées aujourd’hui ? »), annoncée, comme la confirmation d’une tenue incomplète ; un second appui termine. Rien n’est compté pour ces pièces, et le port du matin d’une tenue validée est repris.
- Quand tout est trié : « Tout est trié, il reste à valider ».
- Fin animée, jouée une fois, plus rapide que la maquette AA2 (environ 2,5 s, décision de Candice du 22/11/2026) ; elle commence aussitôt, et le tri s’enregistre pendant l’envol : l’anneau plein, la coche apparaît ; chaque pièce grossit un peu, puis file en rétrécissant vers son onglet, l’une après l’autre (« au sale » vers Buanderie ; « à aérer » et « rangée » vers Dressing, car une pièce aérée se porte à nouveau comme une pièce rangée ; une pièce non triée, non portée, retourne à sa place, vers Dressing, et compte dans la pastille) ; l’écran se vide. Des pastilles « +1 » et « +4 » apparaissent sur les onglets à l’arrivée des pièces, puis s’effacent avant la fin de l’animation. Puis « Tout est rangé », la météo de demain et le personnage météo. La carte affiche d’abord « Tenue rangée » et le résumé (« 1 au sale · 1 à aérer · 3 rangées »), puis, si une pièce a été aérée, se retourne sur « 1 lavage évité » avec le compteur du mois qui s’incrémente (« 6 depuis le début du mois ») ; elle reste sur cette face.
- Pas de lien « Modifier » : c’était une première version de l’animation (décision de Candice du 21/11/2026). Les maquettes AA2 et AB2 le montrent encore.
- État final (AA2, AB2) : écran vidé, carte « 1 lavage évité » (ou « Tenue rangée » sans pièce aérée), « Tout est rangé », météo de demain, personnage météo. Rouvrir Aujourd’hui après le tri montre directement cet état, sans pastilles. Les maquettes HTML d’AA2 et AB2 jouent l’animation en boucle ; la capture montre l’état final.

### Météo de demain
- « Demain : 11° → 16°, pluie l’après-midi » : températures de l’air la plus basse et la plus haute de la journée active de demain, puis, dans cet ordre, la première qui s’applique :
  - neige prévue : « neige » (icône flocon) ;
  - pluie (probabilité d’au moins 40 % à une heure) : « pluie le matin », « pluie l’après-midi », « pluie le soir », deux moments (« pluie le matin et le soir ») ou « pluie toute la journée » (icône nuage de pluie). Matin avant 12 h, après-midi de 12 h à 18 h, soir après 18 h ;
  - ciel dégagé toute la journée : « ensoleillé » (icône soleil) ;
  - ciel surtout nuageux : « nuageux » (icône nuage) ;
  - sinon : « ciel dégagé » (icône soleil).
- Sans prévision pour demain (pas de ville, pas de réseau) : pas de ligne, et la grenouille d’accueil.
- La tenue portée perd ses icônes de tri (sauf favori) ; le nombre de ports est conservé.

- On garde l’animation de fin, le compteur animé et le personnage grenouille.

### Personnage météo
- Grenouille kawaii en couleur, dessinée par Candice, identique en clair et en sombre. Les PNG actuels (`assets/mascot/`, carrés, 116 pt) restent en place jusqu’au fichier Rive ; la planche AC n’est plus qu’une esquisse d’origine.
- Redessinée plus humanoïde pour l’animation, de face, dans un cadre de 116 × 232 pt (`SPEC.md` §9.9). Ici, sa pose et sa taille restent à discuter : assise et moins haute, peut-être, pour tenir sous la carte et « Tout est rangé ».
- Animée avec Rive (décision de Candice du 10/12/2026, `SPEC.md` §9.9) : une entrée animée, ou un passage d’une tenue à l’autre, à la fin du tri ; puis une petite boucle et le décor de sa tenue (tableau ci-dessous). Toutes respirent ; celles dont les yeux sont visibles clignent des yeux (pas derrière des lunettes de soleil ou de ski) ; la tête s’incline parfois un peu de côté, puis se redresse. Clignements et inclinaison à intervalles irréguliers ; inclinaison légère pour la grenouille à l’écharpe, qui lui cache la bouche (décision de Candice du 16/12/2026). Le choix entre l’entrée et le changement de tenue, et les durées, se règlent sur le prototype. Pas de réaction au toucher.
- Sa tenue suit les catégories du moteur pour demain (le ressenti le plus bas sur les trajets et sorties, ou sur la journée active un jour sans sortie), la neige et la pluie d’abord (décision de Candice du 21/11/2026). Le grand froid est un seuil propre à la grenouille : il ne change pas les tenues proposées par l’application (décision de Candice du 15/12/2026).
- Soleil ou nuages, pour les tenues « temps doux » et « temps frais » : la ligne de demain dit « ensoleillé » ou « ciel dégagé » → un soleil au-dessus de la grenouille, décalé sur le côté, et des lunettes de soleil ; elle dit « nuageux » (ciel couvert compris) → des nuages, sans lunettes. Pas d’aplat de ciel : le soleil et les nuages, au trait, se lisent sur le fond clair comme sur le fond sombre (décision de Candice du 16/12/2026). Ils tiennent dans le cadre, au-dessus de la grenouille.
- Une seule taille de grenouille pour toutes les tenues (le même corps découpé) : environ 172 pt de haut dans le cadre de 232 pt, ce qui laisse au-dessus de la tête la place du soleil, des nuages, du ventilateur, des capuches et des bonnets (premier dessin, 17/12/2026).
- Couleurs du décor (décision de Candice du 16/12/2026) : soleil et nuages au trait, tracés dans Rive, en `inkSecondary` ; pluie peinte au pinceau de pluie de Clip Studio Paint, en bande qui défile vers le bas, d’un seul bleu pour les deux thèmes ; neige en points tracés dans Rive, qui tombent en flottant, d’une couleur par thème. Les couleurs de la pluie et de la neige restent à tester (au moins 3:1 sur les deux fonds) ; leurs jetons entreront dans `tokens.json` une fois choisies.
- Capuches (accueil et pluie) : très simplifiées, entièrement derrière la tête, comme dans les illustrations pour enfants ; la même forme, à carreaux pour l’accueil, jaune uni pour la pluie.
- Gauche et droite : du point de vue de la grenouille, comme en animation.
- Descriptions arrêtées par Candice le 15/12/2026, dessinées sur carnet, à numériser dans Clip Studio Paint :

| Demain | Tenue | Décor animé | Nom accessible |
|---|---|---|---|
| Neige prévue dans la journée | **Neige** : souriante, bouche entrouverte ; lunettes de ski, blouson de ski bouffant des années 1980 (vert, violet, une touche de rose fluo), après-skis ; une paire de skis aussi grande qu’elle, à la verticale dans la main gauche (seule grenouille au bras plié) | Flocons qui tombent | « Personnage météo : grenouille en tenue de neige » |
| Pluie d’au moins 40 % à une heure | **Pluie** : souriante, bouche entrouverte ; imperméable jaune à capuche, ouvert sur une marinière ; bottes bleu marine | Gouttes qui tombent | « Personnage météo : grenouille en tenue de pluie » |
| Chaud (ressenti d’au moins 22°) | **Forte chaleur** : souriante, bouche entrouverte ; tee-shirt avec un soleil qui fait la grimace ; pieds nus. Un ventilateur sur pied à sa droite, en partie derrière elle (elle se décale un peu pour qu’on le voie), pales à hauteur de sa tête : son souffle fait trembler sa tête et les bosses au-dessus de ses yeux | Pales du ventilateur qui tournent | « Personnage météo : grenouille en tenue de forte chaleur » |
| Doux (17° à 22°) | **Temps doux** : souriante, bouche entrouverte ; le même tee-shirt, avec un soleil qui sourit ; pieds nus ; lunettes de soleil s’il fait soleil | Soleil au-dessus d’elle, décalé, s’il fait soleil ; nuages qui glissent doucement à l’horizontale s’il est nuageux | « Personnage météo : grenouille en tenue de temps doux » |
| Frais (10° à 17°) | **Temps frais** : souriante, bouche entrouverte ; chemise sous un pull, le col de la chemise dépasse du col du pull ; pieds nus ; lunettes de soleil s’il fait soleil | Comme « temps doux » | « Personnage météo : grenouille en tenue de temps frais » |
| Froid (0° à 10°) | **Froid** : emmitouflée dans une écharpe qui lui cache la bouche ; gros pull irlandais en laine ; pieds nus | Aucun ; le bout de l’écharpe bouge | « Personnage météo : grenouille en tenue de froid » |
| Grand froid (ressenti sous 0°, sans neige) | **Grand froid** : longue doudoune coréenne jusqu’aux chevilles, col remonté au-dessus de la bouche ; baskets montantes stylisées | Aucun | « Personnage météo : grenouille en tenue de grand froid » |
| Pas de prévision | **Accueil** : souriante ; imperméable à carreaux à capuche, bottes ; parapluie fermé tenu dans la main gauche comme une canne | Aucun | « Personnage météo : grenouille » |

## Accessibilité

- Les options de l’éventail sont aussi des actions d’accessibilité sur chaque pièce (« Au sale », « Aérer, conseillé », « Au sale, sélectionné »…).
- Pendant le tri, le nom d’une pièce ne dit que ce que l’écran montre : sa place, son nom et son choix (« Haut : Chemise blanche, au sale »). Ni le nombre de ports, ni pièce forte, ni l’aération (décision de Candice du 21/11/2026).
- Les maquettes X2 et Y2 montrent encore Favori dans l’éventail, et les noms accessibles des écrans ci-dessous le nombre de ports (« porté 4 fois ») : les règles ci-dessus font foi.
- La progression est annoncée (« 2 pièces triées sur 5 »).
- Mouvement réduit : pas d’envol, état final directement ; la grenouille immobile, dans sa pose finale.

## Questions ouvertes

- Valeurs de départ des ports avant lavage (repères ADEME à confirmer).

## Écrans validés

### X1 — Tri du soir — carte et progression (1 / 5) (clair)

- Capture : `screens/04-tri-du-soir/Evening-X1-Tri.webp`
- Maquette : `mockups/04-tri-du-soir/Evening-X1-Tri.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale


### X2 — Tri du soir — appui long sur le pull, « aérer » conseillé (clair)

- Capture : `screens/04-tri-du-soir/Evening-X2-AppuiLong.webp`
- Maquette : `mockups/04-tri-du-soir/Evening-X2-AppuiLong.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale
- menuitem — Favori
- menuitem — Aérer, conseillé
- menuitem — Au sale
- menuitem — Ranger


### X3 — Tri du soir — invite « aérer » (première fois) (clair)

- Capture : `screens/04-tri-du-soir/Evening-X3-Invite-Aerer.webp`
- Maquette : `mockups/04-tri-du-soir/Evening-X3-Invite-Aerer.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »
- « Aérer plutôt que laver ? »
- « Un pull ou une veste peut se porter plusieurs fois. Frog-à-porter vous proposera de l’aérer, puis le remettra dans vos tenues. »
- « Activer l’aération »
- « Pas maintenant »
- « Modifiable à tout moment dans les réglages. »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale


### Y1 — Tri du soir sombre — carte et progression (sombre)

- Capture : `screens/04-tri-du-soir/Dark-Y1-Tri.webp`
- Maquette : `mockups/04-tri-du-soir/Dark-Y1-Tri.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale


### Y2 — Tri du soir sombre — appui long (sombre)

- Capture : `screens/04-tri-du-soir/Dark-Y2-AppuiLong.webp`
- Maquette : `mockups/04-tri-du-soir/Dark-Y2-AppuiLong.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale
- menuitem — Favori
- menuitem — Aérer, conseillé
- menuitem — Au sale
- menuitem — Ranger


### Y3 — Tri du soir sombre — invite « aérer » (sombre)

- Capture : `screens/04-tri-du-soir/Dark-Y3-Invite-Aerer.webp`
- Maquette : `mockups/04-tri-du-soir/Dark-Y3-Invite-Aerer.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Appui long sur chaque pièce »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »
- « Aérer plutôt que laver ? »
- « Un pull ou une veste peut se porter plusieurs fois. Frog-à-porter vous proposera de l’aérer, puis le remettra dans vos tenues. »
- « Activer l’aération »
- « Pas maintenant »
- « Modifiable à tout moment dans les réglages. »


Noms accessibles :

- button — Réglages
- img — 2 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Au sale
- img — Ranger
- button — Ranger le reste : 3 pièces
- nav — Navigation principale


### AA1 — Tout est trié — bouton « Terminer le tri » (clair)

- Capture : `screens/04-tri-du-soir/Done-AA1-Tout-Trie.webp`
- Maquette : `mockups/04-tri-du-soir/Done-AA1-Tout-Trie.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Tout est trié, il reste à valider »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 5 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Aérer
- img — Ranger
- img — Au sale
- button — Terminer le tri
- nav — Navigation principale


### AA2 — Tri terminé — météo de demain, zone du personnage (clair)

- Capture : `screens/04-tri-du-soir/Done-AA2-Termine.webp`
- Maquette : `mockups/04-tri-du-soir/Done-AA2-Termine.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Tenue rangée »
- « 1 au sale · 1 à aérer · 3 rangées »
- « Modifier »
- « 1 lavage évité »
- « depuis le début du mois »
- « Tout est rangé »
- « Demain : 11° → 16°, pluie l’après-midi »
- « Grenouille »
- « tenue « pluie » »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »
- « +1 »
- « +4 »


Noms accessibles :

- button — Réglages
- img — 5 pièces triées sur 5
- section — Tenue du jour, rangée
- img — Aérer
- img — Ranger
- img — Au sale
- img — Personnage météo : grenouille en tenue de pluie
- nav — Navigation principale


### AB1 — Sombre — tout est trié (sombre)

- Capture : `screens/04-tri-du-soir/Dark-AB1-Tout-Trie.webp`
- Maquette : `mockups/04-tri-du-soir/Dark-AB1-Tout-Trie.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Ranger la tenue du jour »
- « Tout est trié, il reste à valider »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »


Noms accessibles :

- button — Réglages
- img — 5 pièces triées sur 5
- section — Tenue du jour
- button — Couche 1 : Pull mérinos écru, porté 4 fois
- button — Couche 2 : Imperméable kaki
- button — Haut : Chemise blanche, au sale
- button — Bas : Jean brut
- button — Chaussures : Bottines cognac, ranger
- img — Aérer
- img — Ranger
- img — Au sale
- button — Terminer le tri
- nav — Navigation principale


### AB2 — Sombre — tri terminé, zone du personnage (sombre)

- Capture : `screens/04-tri-du-soir/Dark-AB2-Termine.webp`
- Maquette : `mockups/04-tri-du-soir/Dark-AB2-Termine.html`


Textes visibles (dans l’ordre de lecture) :

- « Lun 27 oct »
- « Tenue rangée »
- « 1 au sale · 1 à aérer · 3 rangées »
- « Modifier »
- « 1 lavage évité »
- « depuis le début du mois »
- « Tout est rangé »
- « Demain : 11° → 16°, pluie l’après-midi »
- « Grenouille »
- « tenue « pluie » »
- « Buanderie »
- « Aujourd’hui »
- « Dressing »
- « +1 »
- « +4 »


Noms accessibles :

- button — Réglages
- img — 5 pièces triées sur 5
- section — Tenue du jour, rangée
- img — Aérer
- img — Ranger
- img — Au sale
- img — Personnage météo : grenouille en tenue de pluie
- nav — Navigation principale


### AC — Personnages météo — six tenues (référence pour l’illustration) (clair)

- Capture : `screens/04-tri-du-soir/Mascot-AC-Planche.webp`
- Maquette : `mockups/04-tri-du-soir/Mascot-AC-Planche.html`


Textes visibles (dans l’ordre de lecture) :

- « Trait seul, sans couleur · hauteur ≈ celle des chaussures (116 pt) · style kawaii »
- « Hérisson »
- « Forte chaleur »
- « Ensoleillé »
- « Nuageux »
- « Pluie »
- « Froid »
- « Neige »
- « Grenouille »


Noms accessibles :

- section — Hérisson
- img — Hérisson, forte chaleur
- img — Hérisson, ensoleillé
- img — Hérisson, nuageux
- img — Hérisson, pluie
- img — Hérisson, froid
- img — Hérisson, neige
- section — Grenouille
- img — Grenouille, forte chaleur
- img — Grenouille, ensoleillé
- img — Grenouille, nuageux
- img — Grenouille, pluie
- img — Grenouille, froid
- img — Grenouille, neige

