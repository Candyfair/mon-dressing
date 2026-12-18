# Weather mascot — frog

Hand-drawn by Candice. Seven states, all on the same square frame (450 × 450 px source, feet on a shared baseline), so they can be swapped without layout shift.

| File | State | Used on |
|---|---|---|
| `frog-welcome` | Welcome (blue jacket) | First launch (AL1/AM1) and "ready" step of the onboarding (AL5/AM5) |
| `frog-heatwave` | Heatwave (sunglasses, swim ring) | End of evening sort, tomorrow = heatwave |
| `frog-sunny` | Sunny (sunglasses) | End of evening sort, tomorrow = sunny |
| `frog-cloudy` | Cloudy (jumper, clouds) | End of evening sort, tomorrow = cloudy |
| `frog-rain` | Rain (umbrella, boots) | End of evening sort, tomorrow = rain |
| `frog-cold` | Cold (beanie, scarf) | End of evening sort, tomorrow = cold |
| `frog-snow` | Snow (goggles, skis) | End of evening sort, tomorrow = snow |

## Sizes

- Display size: 116 × 116 pt (`mascot` token in `design/design-system/tokens.json`).
- Each state ships as `@1x` (116 px), `@2x` (232 px) and `@3x` (348 px). Metro picks the right density from a plain `require('…/frog-rain.png')`.
- Same images in light and dark themes (no dark variant, by design decision).

## Usage

```tsx
import { Image } from 'expo-image';

<Image
  source={require('../../assets/mascot/frog-rain.png')}
  style={{ width: 116, height: 116 }}
  contentFit="contain"
  accessibilityLabel={t('mascot.rain')} // e.g. "Personnage météo : grenouille en tenue de pluie"
/>
```

- The mascot is decorative next to the weather sentence, but keeps an accessible label (see AA2 in `design/specs/04-tri-du-soir.md`).
- The frog is animated with Rive (`SPEC.md` §9.9). These PNGs stay in use until the Rive file replaces them.
- The Rive frog is redrawn more humanoid, facing front, in a 116 × 232 pt frame (same width, twice as tall) with the shared baseline; standing on the onboarding, possibly seated and less tall elsewhere (to discuss). The `mascot` token changes with the Rive integration, not before.
- The Rive frog has other outfits than these PNGs: welcome, snow, rain, heatwave, mild, cool, cold, very cold, and a laundry-basket frog for the empty Laundry. Their designs, scenery and accessible names are in `design/specs/04-tri-du-soir.md` (« Personnage météo »); left and right are the frog's own. No sky colour behind any frog: a line-drawn sun or clouds, so one drawing suits both themes.
- One frog size for every outfit, about 172 pt tall in the 232 pt frame. Source file `frog-master.clip` at 696 × 1392 px (six times the frame), parts exported to @3x PNGs (348 × 696 artboard) and assembled in Rive.
- Reduced motion: the frog still, in its final pose. Today `Mascot` pauses on the first frame drawn, the state machine's rest pose; once entrances or outfit changes exist, reaching their final pose needs its own handling (an input or a dedicated state).

## Rive file

`mascot.riv`, exported from the Rive editor, played by `src/ui/Mascot.tsx` (`@rive-app/react-native`).

- Artboard `Frog`, 348 × 696 (the @3x parts), transparent background. State machine `Mascot`: breathing, blinking and head-tilt layers.
- For now the frog has no outfit: development builds show it on the empty Laundry; release builds keep the PNGs.
- Names used by the code: artboard `Frog`, state machine `Mascot`. Renaming either in Rive breaks the frog (a warning in development, an empty frame in production).
- Free-plan exports open with a Rive splash screen (black, about 2 s). A paid plan removes it before store publication (SPEC §13.1).
