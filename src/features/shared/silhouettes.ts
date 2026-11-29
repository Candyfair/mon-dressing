// Dashed silhouettes of a missing piece (100 × 100 viewBox): Today's guided
// rows (03-aujourdhui-guide mockups, with the height of their "+") and the
// Wardrobe's empty categories (05-dressing U1).

export const SILHOUETTES = {
  top: {
    path: 'M36 12 Q50 20 64 12 L82 18 L94 38 L80 45 L74 36 L74 84 L26 84 L26 36 L20 45 L6 38 L18 18 Z',
    plusAt: 0.5,
  },
  bottom: { path: 'M27 5 L73 5 L77 96 L56 96 L50 34 L44 96 L23 96 Z', plusAt: 0.505 },
  shoes: {
    path: 'M8 62 Q9 50 22 50 L34 55 Q55 60 80 63 Q92 65 92 74 L92 82 L8 82 Z',
    plusAt: 0.64,
  },
  // Not in the mockups: a plain dress for an empty « Robes » (level-2 review).
  dress: { path: 'M38 8 L62 8 L64 30 L80 92 L20 92 L36 30 Z', plusAt: 0.5 },
} as const satisfies Record<string, { path: string; plusAt: number }>;
