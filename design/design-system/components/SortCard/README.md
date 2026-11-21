# SortCard

Tri du soir sur Aujourd’hui (après 20 h). Remplace l’étiquette de programme, la température et le filet.

- Carte en verre 343 × 84 pt, `radius-card` : « Ranger la tenue du jour », « Appui long sur chaque pièce », anneau de progression (pièces triées / total). Les chaussures ont « Ranger » par défaut et comptent comme triées.
- Les badges du matin disparaissent (aération, étendoir, pièce forte, favori) : la tenue a été portée, son statut repart de zéro (seul le nombre de ports est gardé). Favori n’est pas dans l’éventail du tri.
- Choix d’une pièce : icône 28 pt en haut à droite de la pièce, au-dessus de toutes les photos ; elle grossit puis se pose en apparaissant. Couleurs par issue : `sort-linge` (au sale) ou `sort-reporte` (aérer, ranger). Les pièces restent affichées normalement, sans opacité.
- Deux boutons ronds : la coche « Terminer le tri » à la place de « Je porte cette tenue », active dès l’entrée ; à sa gauche, tant que des pièces n’ont pas d’icône, l’armoire « Ranger le reste » aux couleurs de l’icône « Ranger » (`sort-reporte`, `sort-reporte-bg`). Chacun pose sa question en pastille au premier appui (« Ranger le reste / et terminer ? » sur deux lignes, « 2 pièces non triées · Non portées aujourd’hui ? »). Le second appui sur l’armoire range le reste et termine le tri : la pastille se replie, les icônes « Ranger » apparaissent une à une, l’armoire file dans la coche et s’y fond ; la coche encaisse le choc (déformation, rebond) puis réagit comme à la validation du matin.
- Fin : anneau plein et coche, « Tenue rangée », résumé, lien « Modifier » (jusqu’au lendemain matin). Les pièces filent vers leur onglet (+1 Buanderie, +4 Dressing), la zone se vide : « Tout est rangé », météo du lendemain, personnage météo (`mascot`). La carte se retourne sur « 1 lavage évité » quand une pièce a été aérée.
- Première fois : invite « Aérer plutôt que laver ? » (Activer l’aération / Pas maintenant).
