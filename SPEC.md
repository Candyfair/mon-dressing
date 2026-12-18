# Frog-à-porter — Specification

> Living document. Sections are numbered (§1, §2…) and referenced from `CLAUDE.md`, commit messages and `DATA_MODEL.md`.
> When a decision changes, update the section **and** log the old decision in §14.2 "Superseded decisions".
> Anything listed in §14.1 "Open items" must not be assumed: ask before implementing.

App name: **Frog-à-porter** (see §13.5).

---

## §1 Product overview

### §1.1 Problem
Choosing an outfit each morning means opening the window, checking the forecast for rain later in the day, then opening several wardrobes and drawers. Frog-à-porter replaces that ritual: **in a few seconds** it knows today's weather and today's program, and proposes a default outfit built only from garments that are **actually available right now** (not in the laundry basket, not drying, not waiting to be ironed). Each piece of the outfit can be swapped individually with a swipe.

### §1.2 Principles
1. **Speed above all.** Time from app open to decision is the success metric (see R1).
2. **An assistant, not a diary.** No daily logging obligation. Every recurring chore is either a single gesture or automatic.
3. **Sobriety as a through-line.** Fewer washes (airing between wears, ADEME guidance), no account, no server, no data collection. This is a product value *and* an architecture choice.
4. **The user's choice always wins over the engine.**

### §1.3 Audience and nature of the project
- Primary user: Candice (personal daily use).
- Portfolio piece (front-end/mobile **and** UX/UI), published on the App Store and Google Play so recruiters can try it; open to any user it suits.
- **Ultimate fallback:** if the app is never shipped, the project still yields a presentable UX/UI case study. Design rationale is therefore documented as we go (this spec, the `design/` handoff folder, design journal).

---

## §2 Scope

### §2.1 Tier 1 — the core (useful to Candice alone, installed as a development build)
- Inventory: add garments with photo **+ automatic cutout (background removal)**, type, optional toggles and usages (§4).
- Availability lifecycle: locations, wear counter, airing, laundry cycle, ironing (§8).
- Weather via Open-Meteo, evaluated on commute/outdoor windows (§6).
- Day context: activity + commute modes + occasion, weekly program, one-tap override (§5).
- Deterministic filtering engine: one default outfit, per-row swipe through compatible alternatives (§7).
- "Je porte cette tenue" validation, evening sort with end animation, washes-avoided counter and weather mascot (§8.5).
- Today / Laundry / Wardrobe tabs, onboarding, settings, opt-in notifications (§9).
- Reminders line under the weather (umbrella, gloves…) (§6.4).

### §2.2 Tier 2 — publishable v1
- 2–3 outfit variants.
- Demo data (marked demo garments, rules §9.7).
- English localisation.
- Backup export/import (archive of DB + photos).
- Maestro E2E flows on critical paths.
- "Offrez-moi un thé" tip jar (in-app purchases, §13.6).
- Store publication (TestFlight, Play closed test, production).

### §2.3 Deferred (post-v1) — do not build without an explicit decision
- Calendar sync.
- Secondary wardrobes UI (suitcase, other home). **The `wardrobe` entity exists from day 1** (§11.3, `DATA_MODEL.md`).
- Explicit pair exclusions "never combine X with Y" (§4.5).
- Automatic frequency-based ranking (data is collected from day 1, §8.6).
- Dominant-colour extraction (display/filter/sort only — never used by the engine).
- Accessories as swipeable slots, multi-slot days (office morning + evening out), weather alert notifications after validation, manual cutout retouching, "donated/sold" archiving, free-text tags.

---

## §3 Known risks

No risk in this list is a kill switch: the ultimate fallback for every one of them is the UX/UI case study (§1.3).

| # | Risk | Early test | Classification | Fallback |
|---|---|---|---|---|
| R7 | On-device cutout unusable or poor on one platform | **S1–S2**: minimal native module, fixed set of ~15 real garment photos, run on iPhone 12 mini and Galaxy A06. Measure quality, processing time, minimum iOS version, Android model download behaviour | Replanning trigger | Chain (§10.4): embedded open-source model → Replicate via serverless proxy (another Replicate model before giving up) → case study |
| R2 | Adding the wardrobe is too tedious; inventory never completed | **S3**: time adding 10 real garments in burst mode. Target **< 30 s per garment** | Replanning trigger | Faster type grid (recent types), partial inventory sufficient to start |
| R3 | Engine proposes incoherent outfits | **S4**: 10 reference scenarios on the real wardrobe, each proposal rated; scenarios become permanent test fixtures | Replanning trigger | Tune rules; pull pair exclusions (§4.5) into Tier 1 |
| R4 | Weather data insufficient (hourly precision, quotas, terms) | **S4**: real Open-Meteo calls | Replanning trigger | MET Norway (yr.no) |
| R9 | Carousel / translucent surfaces not smooth on low-end Android | **S6**: interaction prototype on Galaxy A06 | Replanning trigger | Flat carousel; semi-opaque surfaces without blur |
| R1 | Opening the app is not faster than the current ritual | **After S9**: 1–2 weeks of real use, time from open to decision | Replanning trigger (portfolio value remains) | Rework the Today screen; case study |
| R5 | App rejected by stores (too minimal, unusable without data) | **S12**: early external TestFlight with demo mode | Replanning trigger | Richer demo, onboarding adjustments |
| R8 | Google Play: new personal account must run a closed test with ≥ 12 opted-in testers for 14 consecutive days (counter resets below 12) | Account created during Tier 1; testers recruited from S10 | Replanning trigger | Start the closed test in parallel with Tier 2 polish |
| R6 | Not enough personal time | Mid-roadmap checkpoint (end of Tier 1) | Replanning trigger | Tier 1 alone is useful |

Sequencing: R7 → R2 → R3/R4 → R9 → R1 → R5/R8. R7 comes first because cutout quality conditions Candice's own adoption.

---

## §4 Garments and outfits

### §4.1 Outfit anatomy — slots
| Slot | Presence |
|---|---|
| `top` | Always, unless a one-piece is selected |
| `bottom` | Always, unless a one-piece is selected |
| `onePiece` (dress, dungarees, jumpsuit) | Takes the place of top + bottom |
| `midLayer` (sweater, cardigan, blazer) — "Couche 1" | Conditional: weather (§6.3), or added manually |
| `outerLayer` (jacket, coat, raincoat) — "Couche 2" | Conditional: weather (§6.3), or added manually |
| `shoes` | Always (optional for validation, §9.3) |

- **One-pieces live in the top carousel**, interleaved with tops in the same order (rotation, §7). When a one-piece arrives, the bottom row fades out during the swipe and disappears on release; swiping back to a top brings back the previous bottom (kept in memory). If the morning's first proposal is a one-piece, the bottom row is empty from the start. Shoes and layers stay independent.
- Underwear and socks are out of scope. Accessories are not slots; gloves/scarf/umbrella appear only as reminders (§6.5).
- Wardrobe categories (§9.5) group slots for browsing: Hauts (`top`), Bas (`bottom`), Robes (`onePiece`), Pulls et gilets (`midLayer`), Vestes et manteaux (`outerLayer`), Chaussures (`shoes`), in the order one dresses. The type sheet of burst add groups types differently (spec 07).

### §4.2 Attributes
| Attribute | Values | Role |
|---|---|---|
| `subtype` ("type") | t-shirt, shirt, jeans, dress, raincoat, ankle boots… | Chosen by the user; determines the slot and the wear limit (§8.2) |
| `slot` | see §4.1 | Derived from the type |
| `usages` | see §4.3 | Filtering only |
| `isFavorite` | boolean | Bonus in the rotation, never absolute priority (§4.4, §7) |
| `statementPiece` ("Pièce forte") | boolean (default false) | Max one per outfit (§4.5) |
| `needsIroning` ("Se repasse") | boolean | After washing → also "to iron" (§8) |
| cutout / original photo | toggle | §10.3 |

Default add flow: **photo → type → save** (§9.6). Toggles (favourite, statement piece, needs ironing) and usages are optional.
**The app never infers anything from the type** other than slot and wear limit: no hidden warmth, formality or weather attributes.

### §4.3 Usages
Usages are **tags the user gives a garment**, in four groups. The app never deduces them and never recommends: it only filters.

| Group | Values |
|---|---|
| Weather ("Météo") | Hot, Mild, Cool, Cold, Rain (Chaud, Doux, Frais, Froid, Pluie) |
| Activity ("Activité") | Office, Remote, Relax, Sport (Bureau, Télétravail, Détente, Sport) |
| Commute ("Déplacement") | Walking, Bike, Scooter, Public transport, Car, Motorbike (À pied, Vélo, Trottinette, Transports en commun, Voiture, Moto) |
| Occasion | Everyday, Festive, Ceremony, Job interview (Quotidien, Festif, Cérémonie, Entretien professionnel) |

- **No usage in a group = proposed in every case of that group.** Choosing usages restricts the garment to those cases. Help text: see `design/specs/07-ajout-en-rafale.md`.
- **"Tous usages"** comes first, above the groups: it is on when no usage is chosen, and choosing it clears them all (nothing stored, same meaning as no usage). Weather, Commute and Occasion also open with their own such tag, for their group alone: **"Tous temps"**, **"Tous types"**, **"Toutes"**.
- Hot and Cold exclude each other when choosing usages.
- Matching rules: §7.
- The Wardrobe "Sport" filter shows garments with the Sport activity usage.

### §4.4 Favourites
- Toggled from the garment sheet or the long-press menu (§9.1).
- **Default outfit and every row:** favourites get a bonus in the rotation (§7), **never an absolute priority**: otherwise the same favourite would come back every day until it goes to the laundry.
- Tier 2+: frequency signals from validation history (§8.6) may refine the rotation, weight capped to avoid a self-reinforcing loop.

### §4.5 Coordination
- Tier 1 rule: **at most one statement piece per outfit** (applied to the default outfit; if the user's swipe breaks it, a discreet indicator shows it, nothing is corrected — §7).
- Deferred: explicit exclusions via long press on a combination. Pulled into Tier 1 if R3 shows the single rule is not enough.
- Colour-harmony algorithms: rejected.

**End-to-end verification (§4):** add one garment of each slot with the default flow (no usage); check each is proposed in every context; give a coat the "Cold" usage only and check it disappears on a mild day; mark two items as statement pieces and confirm the default outfit never contains both across all §7 scenarios.

---

## §5 Day context

### §5.1 Three axes
- **Activity — exactly one per day:** office, remote, relax, sport (fixed list, matches the Activity usages).
- **Commute modes — one or more:** walking, bike, scooter, public transport, car, motorbike. Set once at onboarding ("Trajet") and in Settings ("Trajet du bureau"); used on days that have a commute.
- **Occasion — exactly one per day:** everyday by default; festive, ceremony, job interview set for the day through the override (§5.3).

### §5.2 Weekly program
- Set at onboarding **day by day** (Office / Remote / Relax for each weekday), then editable in Settings ("Semaine type").
- Office days carry approximate times: default departure 08:30, return 18:30 (editable in Settings).
- **"Je sors le midi"** (global setting): the weather between 11:00 and 15:00 counts in the outfit (§6.2).
- Applied every morning **without asking**.

### §5.3 One-off override
- The program label at the top of Today (activity + commute icon) opens a compact picker: activity, commute modes, occasion → outfit recomputed instantly.
- Override is for today only; the weekly program is unchanged.

**End-to-end verification (§5):** configure Mon–Tue office, Wed–Fri remote; check Monday and Tuesday open on "Bureau"; override Tuesday to Remote + occasion Festive, confirm the outfit recomputes, then confirm Wednesday is unaffected.

---

## §6 Weather

### §6.1 Provider
- **Open-Meteo** (no API key, hourly felt temperature and precipitation probability). Fallback: MET Norway.
- CC BY 4.0 attribution shown in Settings ("Données météo").
- **Before publication:** email Open-Meteo to confirm a free, ad-free store app qualifies as non-commercial (§14.1).
- Fetched at app open, cached (TanStack Query). Only the city is sent.

### §6.2 Windows
| Day type | Windows constraining the outfit | Windows producing a reminder only |
|---|---|---|
| Office | Outbound and return commutes: felt temperature over the hour after each time, rain over ± 1 h; **11:00–15:00 if "Je sors le midi" is on** | — |
| Remote | None, unless a commute is added by override; **11:00–15:00 if "Je sors le midi" is on** | — |
| Relax, sport | Whole active day (default 09:00–20:00) | — |

### §6.3 Weather conditions of the day
- The **minimum felt temperature during constraining windows** (not the daily average) maps to one category: **Cold < 10 °C ≤ Cool < 17 °C ≤ Mild < 22 °C ≤ Hot**.
- Bike commute: **−3 °C on the felt temperature of the commute windows** (relative wind); the lunch window is not corrected.
- Rain probability **≥ 40 %** during a constraining window adds the **Rain** condition.
- Days without constraining window: indoor comfort; the category comes from the active day (default 09:00–20:00); never the Rain condition, never layer 2, no shoes in the default outfit.
- The conditions decide **which layer slots appear**: Hot, Mild → none; Cool → layer 1; Cold → layers 1 and 2; Rain adds layer 2. They also filter garments through their Weather usages (§7).
- All values live in `src/domain/weather/thresholds.ts` (decided 2026-11-15).
- Display: three ambiences only — rain, sun, cold (`design/specs/01-aujourdhui.md`).

### §6.4 Reminders line
- Two lines under the temperature: a useful forecast ("Pluie 70 % vers 18 h") and a piece of advice ("Parapluie conseillé vers 12 h 30", "Gel jusqu'à 10 h"). Text rules only, no slot.
- Sky line: rain peak ≥ 40 % and its hour, else snow, sunny all day, cloudy (at least half of the hours) or clear sky. Advice line, by priority: umbrella (at the commute time, or the first rainy hour; also for rain outside the windows), frost (air ≤ 0 °C in a morning window, "until" the last freezing hour), gloves and scarf (felt < 5 °C on a bike, scooter or motorbike commute), heat (felt ≥ 30 °C), else the day's maximum. Indoor days only get heat and the maximum.

### §6.5 Location
- City set at onboarding or in the Settings ("Utiliser ma position" or city search).
- "Utiliser ma position": the permission is asked when the button is touched, never before; **approximate position only**, while the app is used. Coordinates are rounded to 0.01° (about 1 km) before they are saved or sent to the weather. The phone's own service (Apple, Google), which already has the position, names the city from it unrounded: a rounded point may fall in the next town (Candice, 05/12/2026). To be said in the privacy policy (§13.4). No new position within 10 s: the last one known, even old.
- The position is read once, when the button is touched: the city found is saved and never read again on its own (the main wardrobe does not travel; Candice, 05/12/2026). Moving: touch the button again, or search. Holiday wardrobes will have their own city (post-v1).
- On Android, if the network location is off, the phone offers to turn it on when the button is touched (without it, no approximate position).
- Each wardrobe can carry its own city (holiday wardrobes, post-v1 UI).

**End-to-end verification (§6):** with recorded forecasts, office day, "Je sors le midi" off: rain at 14:00 → no Rain condition, reminder only; rain at 18:00 → Rain condition; "Je sors le midi" on: rain at 12:30 → Rain condition; cold morning / mild afternoon → category from the morning.

---

## §7 Suggestion engine

- **Pure, deterministic TypeScript module. No LLM.** Inputs are injected: `now`, forecast, inventory, context, settings. It never reads the clock or the database directly.
- **The app does not decide or recommend: it filters** the available garments by the usages the user gave them, then orders them.
- Pipeline:
  1. Eligible garments = in the active wardrobe ∧ available (§8.1) ∧ not over their type's wear limit (§8.2).
  2. Usage filter, group by group (weather, activity, occasion): a garment **with no usage in the group passes**; otherwise at least one of its usages must match the day (weather: one of today's conditions, §6.3). **Commute usages never filter**: a garment tagged with another mode stays eligible; they only order the row (step 4).
  3. Layers: layer slots shown according to the weather conditions (§6.3); the user can add or remove a layer.
  4. Order each row by a **deterministic rotation** so outfits vary from one day to the next:
     - yesterday's pieces go to the end of the row (from the history or yesterday's outfit);
     - **explicit matches first**: a garment whose usage explicitly matches the day's activity, commute (one of its modes is one of the day's) or occasion comes before one matching only the weather, which comes before an "all cases" garment ("Télétravail first, then the weather");
     - then **time since last worn** (last `worn` event, §8.6), in local days, capped; never-worn garments count as the cap;
     - plus a **favourite bonus** in days (never an absolute priority, §4.4);
     - shoes on the balcony come after the stored ones (aired between two wears, §8.5); other aired pieces keep their rank;
     - stable tie-break: creation date, then id — no randomness.
     Cap and bonus follow the **"Rotation des tenues"** setting (`settings.rotationPace`): long (default) = 14 days, favourite +3 days; short = 10 days, +2 days. Ordering only: nothing is hidden or advised against, every eligible garment stays one swipe away.
  5. Default outfit = first garment of each row, respecting the coordination rule (§4.5: when a later row only has statement pieces, the earlier statement piece hands over to a plain one of its row; if impossible the outfit is flagged) and **avoiding exactly yesterday's outfit** when another choice exists; one-pieces compete in the top row (§4.1); no shoes on an indoor day (§6.3).
  6. Output: default outfit + **ranked alternatives per row** + the **other pieces** of each row: available garments within their wear limit that the usage filter left out, each with its reason, the first group that refused it, in the order weather, activity, occasion. Ordered by reason; weather ones by nearest felt category, then all by the rotation order. Offered only on request, from the « Voir les N autres » tile (§9.3): a garment wrongly tagged when added can still be worn.
- Swiping a row **never changes other rows** (the only exception: a one-piece hides the bottom row, §4.1). If the user's choice breaks a rule (two statement pieces), a discreet indicator shows it; nothing is corrected automatically.
- Once the outfit is validated ("Je porte cette tenue"), it is **frozen for the day** (no recomputation on later opens, even if the forecast changes): its rows no longer swipe. **Tapping the button again undoes the validation** (each wear is taken back, Today follows the engine again), until the outfit has been sorted in the evening.
- An **incomplete outfit** (no top or no bottom, and no one-piece) can be validated too, as long as it has **at least one piece**, after an in-place confirmation (§9.3): a garment just bought and not yet photographed must be wearable the same morning. Only the pieces shown are recorded as worn.
- Tier 2: 2–3 variants, selected through tabs near the header (never by swipe).

**End-to-end verification (§7):** run the 10 reference scenarios (R3) as Jest fixtures and on device with the real wardrobe; validate an outfit, change the forecast fixture, reopen: outfit unchanged; **rotation scenario**: 5 consecutive days with the same context and no laundry → the default outfit is never identical two days in a row and favourites come back more often without appearing every day.

---

## §8 Garment lifecycle

### §8.1 Locations and ironing
A garment has **one location** plus an independent **"to iron" flag**.

| Location | Available to the engine | Badge |
|---|---|---|
| `stored` (wardrobe/drawers) | yes | — |
| `airing` (balcony) | yes, at once | balcony |
| `onDryingRack` (dry, not put away) | yes **if "L'étendoir sert de rangement" is on** (default on) | drying rack |
| `dirty` (laundry basket) | no | — |
| `drying` | no | — |

- **To iron flag** (`toIron`): set when a `needsIroning` garment is washed; the garment is **unavailable while the flag is set**, whatever its location. It shows in the Laundry "À repasser" section (double status while on the drying rack; put away without ironing, it stays in "À repasser" — "clean basket"). Ironing a piece on the drying rack also puts it away (`stored`).
- Shoes are never washed: they return to `stored` or air on the balcony (`airing`).

### §8.2 Wear counter
- `wearCount` since last wash, compared with the **wear limit of the garment's type** ("Ports avant lavage", set per type in Settings, starting values inspired by ADEME guidance — DATA_MODEL.md §5, §14.2; "Revenir aux valeurs de départ").
- Incremented on **outfit validation** (or when a probable outfit is sorted, §8.5).

### §8.3 Airing option ("eco option")
- Global setting. **Offered at the first evening sort** where a piece could be aired ("Aérer plutôt que laver ?" — Activer l'aération / Pas maintenant), changeable in Settings.
- Off: no airing option in the sort, counter hidden.

### §8.4 Transitions
```
stored ──(worn + evening sort)──▶ airing | dirty | stored
airing: available at once, with the "balcony" badge (location stays airing until worn or put away)
airing | onDryingRack ──(worn)──▶ stored     (back in the wardrobe; toIron kept)
stored ──(wear taken back)──▶ airing | onDryingRack, with its former date, if nothing moved it since
dirty ──[Lessive faite]──▶ drying            (wearCount reset; toIron set if needsIroning)
drying ──(auto after delay, default 24 h, or "Déjà sec ?")──▶ onDryingRack
onDryingRack ──[Linge rangé]──▶ stored        (toIron kept)
toIron ──[Repassé]──▶ flag cleared        (onDryingRack → stored: an ironed piece is hung at once)
Wardrobe long press, and Today's long press during the day (§9.3): set any status directly (Aérer, Au sale,
Ranger, À sécher, Sur l'étendoir, À repasser); releasing on an active status removes it (location → stored,
or toIron cleared). No wear is counted.
```
- Wearing a piece from the balcony or the drying rack puts it back in the wardrobe, as validation or as an evening sort. Taking that wear back (validation undone, piece left unsorted in the evening) returns it to where it was, with its former `locationSince` read from the history, so an aired piece stays available; a piece moved since stays where it was put.
- When `wearCount` reaches the wear limit, the evening sort recommends "Au sale" (override allowed).
- Laundry actions apply to the **selected** pieces of a section (§9.4).
- The lifecycle is implemented as an **explicit state machine** (pure module, exhaustive transition tests).

### §8.5 Evening sort
- From a configurable time (default **20:00**), **Today becomes the evening sort** for the day's outfit:
  - the validated outfit, or
  - **safety net:** if no outfit was explicitly validated, the outfit that was displayed when the app was last closed that day ("probable outfit"). Sorting it records it as worn.
  - **no sort** if that outfit had no piece at all or if the app was not opened that day: nothing is recorded as worn.
  - an **incomplete outfit**, validated or probable, is sorted on its pieces alone: the missing piece is not in the wardrobe, so nothing is counted for it.
- Long press on a piece → menu limited to Aérer, Au sale, Ranger (Favori is not a sort: it stays in the Wardrobe); recommended option highlighted (airing until the wear limit, dirty after; shoes: Aérer and Ranger only, put away preselected, and aired shoes are not a wash avoided; airing turned off: under the limit, tops and one-pieces dirty, the other pieces put away). Once a piece has a choice, the menu highlights that choice instead (« Sélectionné : au sale »); releasing on it removes it and the recommendation comes back. Aérer is offered unless airing is turned off.
- During the sort, a piece shows only its choice: the morning's badges (location, statement piece) are hidden, and its accessible name says only what the screen shows (« Haut : Chemise blanche, au sale »).
- A worn piece sent to the laundry during the day (from the Wardrobe, say), or already drying, starts the sort « au sale », and its fan says « Déjà au sale » instead of an advice: the user stays free (washed and put away since, it can be put away). Its wear counts, also in a probable outfit, and the sort moves it wherever chosen.
- A probable outfit's rows stay swipeable during the sort, to put back the piece actually worn; a validated outfit's rows stay locked.
- An incomplete outfit's empty row offers « Ajouter la pièce portée » (burst add): the piece added joins the outfit and is sorted like the others.
- The choices stay on screen and are written **only at "Terminer le tri"**, in one transaction: sorted pieces are recorded as worn (a probable outfit becomes the day's validated one), **a piece left unsorted was not worn** (its morning wear is taken back), then each sorted piece moves. Closing the app before that loses the choices and writes nothing.
- Two round buttons where "Je porte cette tenue" stands: "Terminer le tri", and on its left, while pieces have no choice, "Ranger le reste : N pièces" in the colours of the Ranger icon. Both ask in place on a first tap: « Ranger le reste et terminer ? », then it puts away every piece without a choice **and finishes the sort** (the pill folds back, the Ranger icons appear one after the other, the wardrobe button dashes into "Terminer le tri" and melts in, which takes the blow, then reacts as on the morning validation); « 2 pièces non triées · Non portées aujourd’hui ? », then the sort finishes. "Terminer le tri" is active from the start.
- **End animation** (played once, about 2.5 s, faster than the mockup; it starts at once and the sort is written while the pieces fly): the ring is full and the check appears; pieces fly to their tab, one after the other (dirty to Laundry; aired and put away to Wardrobe, since an aired piece is worn again like a stored one; a piece not worn goes back to its place, to Wardrobe, and counts in its badge); "+N" badges appear on the tabs as they land and fade before the end; then "Tout est rangé", **tomorrow's weather** and the **weather mascot (frog)**, animated (§9.9), dressed for tomorrow by the engine's categories (snow and rain first); the card shows the summary, then, if a piece was aired, flips to the **"washes avoided" counter** (pieces aired instead of washed during evening sorts this calendar month), animated increment, and stays there. No « Modifier »: a sort is not undone. Reopening Today after the sort shows the final state. Reduced motion: final state directly.
- No notification by default (opt-in in Settings).
- If the sort is skipped: items stay `stored` with incremented counters; errors are corrected later from the Wardrobe long press.
- Details, copy and accessibility: `design/specs/04-tri-du-soir.md`.

### §8.6 History
Every location change, ironing-flag change and validation is written to an append-only log with timestamp. **Usage signal = validation.** Used for Tier 2 ranking and the washes-avoided counter; collected silently from day 1.

**End-to-end verification (§8):** walk one t-shirt (limit 2), one pair of jeans (limit 10) and one shirt (needsIroning) through two days of validation, evening sort, laundry, drying, drying rack, put away and ironing, with "L'étendoir sert de rangement" on then off. Check each location, flag, badge, availability and counter at every step, and that history rows exist.

---

## §9 Screens and interactions

Screen-level rules, exact copy, accessible names and validated mockups live in `design/specs/` (one file per journey). This section keeps the product-level rules.

### §9.1 Gesture grammar (applies to every screen)
| Gesture | Meaning |
|---|---|
| Swipe | Choose another garment / browse — nothing else. **Every carousel loops**; a single compatible piece bounces back |
| Tap | See it large / open it (Today: layer sheet; Wardrobe: garment sheet). **Exception: in Laundry, tap selects** |
| Long press | Act on the garment: radial menu around the finger (press-drag-release). Evening sort: Aérer, Au sale, Ranger. Wardrobe, and Today during the day: Favori, Aérer, Au sale, Ranger, À sécher, Sur l'étendoir, À repasser |
- Recommended option highlighted (mustard ring) — a hint, never a decision. Evening sort only: the Wardrobe and Today's day fan give no advice and highlight the active status (« Sélectionné : … »).
- Every gesture has an equivalent **accessibility action** (VoiceOver/TalkBack), e.g. "Pièce suivante" / "Pièce précédente" on each row.

### §9.2 Navigation
- Custom **floating tab bar**: Buanderie (left) · **Aujourd'hui (centre, larger)** · Dressing (right).
- Today icon must evoke "today's outfit" (hanger/silhouette), never "+".
- App always opens on Today.
- Settings: icon in Today's header.
- Scrollable content keeps bottom padding so nothing hides under the bar.

### §9.3 Today — `design/specs/01`, `02`, `03`
- Header: short date, program label (activity + commute icon), settings button, large temperature, day's max, two weather lines (§6.4). Weather-driven background (light: linen + halos; dark: dusk, lamp glow, grain).
- **One column** when there is no layer: top, bottom (or one-piece), shoes, each row directly swipeable; "Ajouter une couche" left of the top.
- **Two columns** as soon as there is a layer: layers on the left (layer 1 aligned with the top), top/bottom/shoes on the right, swipeable in its lane (gradient-masked edges). Tap a layer → **layer sheet**: carousel of compatible layers, dots, "Retirer cette couche"; last layer removed → one column.
- Tapping a piece never opens its garment sheet (sheets open only from the Wardrobe).
- Location badge against the shoulder of pieces not in the wardrobe (balcony, drying rack).
- Round "Je porte cette tenue" button on the right, above the tab bar. Enabled as soon as the outfit has at least one piece (shoes and layers optional). Without a top + bottom or a one-piece, the first tap asks for a confirmation in place (« Il manque un bas · Valider quand même ? »), a second tap validates. Disabled only with no piece at all.
- **Guided state** (`03`): for a category never added, a dotted silhouette with "+" opens burst add, nothing preselected; sentence "Encore 1 haut, 1 bas et 1 paire de chaussures"… If the category exists but everything is in the laundry: "Vos bas sont à la buanderie" + "Trier le linge".
- **Day fan**: outside the evening sort, a long press on a piece of an outfit not validated opens the Wardrobe statuses (§9.1), for a piece worn meanwhile outside the app, after days away. Shoes: Favori, Aérer, Ranger only; Ranger only when the piece is not stored; Aérer hidden when airing is turned off. No recommendation: the fan highlights the active status (« Sélectionné : … »: a location other than stored, else À repasser, else Favori), and releasing on it removes it. Only the status changes: no wear is counted. A piece still eligible afterwards stays, its badge updated (an aired piece stays, with the balcony badge); one that is not (dirty, to dry, to iron, on the drying rack with the setting off) flies to the Laundry tab with a « +1 » badge, and its row starts again on the engine's first piece that adds no second statement piece to the pieces kept (else its first), the other rows unchanged. No fan on a validated outfit. In the layer sheet too: a layer that leaves is replaced in the sheet's carousel, which stays open, without flight (its scrim covers the tabs); no layer left, the sheet closes. Reduced motion: no flight, the next piece cross-fades in.
- **Other pieces** (§7 step 6, Candice's decisions of 28/11): a row with other pieces gets a « Voir les N autres hauts » tile in its loop, between its last piece and its first; while the tile shows, the row has no piece (validating asks as for an empty row) and no fan. A row with nothing eligible shows the tile in place of the silhouette. Tapping it opens a sheet « Autres hauts »: the pieces on one scrolling line, weather ones first, then activity, then occasion, each with its usages of that group, no section title. Choosing one makes it the row's piece and puts it first in its row for the day (kept in memory, not written); the other rows stay. In the layer sheet, the tile is a stop of the sheet's carousel only: the layer behind keeps its piece. A layer the weather asks for shows the tile when it only has other pieces, and « Tous vos hauts / Toutes vos vestes sont à laver ? Vérifier » when all its garments are unavailable. The add button reads « Ajouter un haut » / « Ajouter une veste » and opens the sheet when the layer only has other pieces. No tile on a validated outfit or at the evening sort. No link to the garment sheet until the Wardrobe exists.
- After the evening sort time → evening sort (§8.5).
- Reduced motion: no background animation; piece changes by cross-fade.

### §9.4 Laundry — `design/specs/06`
- Shelves: Au sale ("Lessive faite"), À sécher ("Déjà sec ?", subtitle "Sec demain matin" — a part of the day, no hour), Sur l'étendoir ("Linge rangé"), À repasser ("Repassé").
- Tap selects (check mark); "Tout" pill selects the whole section; actions are outlined at rest, filled with the count when there is a selection ("Lessive faite · 2"). One section is selected at a time (selecting on a shelf clears the others) and the selection is cleared after the action. A wet piece to iron (dirty or drying) joins À repasser only once on the drying rack.
- À repasser is a shelf like the others: no ironing carousel (Candice, 29/11).
- « Tout est lavé et rangé » under the title (asked in place: « Tout ranger ? ») takes every piece dirty, drying or on the drying rack to the wardrobe through the cycle's steps; pieces to iron stay in À repasser. A piece put away from its shelf fades out in a small burst of confetti; « Tout ranger ? », or emptying the Laundry through its shelves' actions, throws a full-screen shower of confetti from the top while what is left fades in. The empty Laundry reads as the end of the evening sort, with the frog.

### §9.5 Wardrobe — `design/specs/05`, `08`
- Header: "Dressing", "+" (burst add), category pills (Hauts, Bas, Robes, Pulls et gilets, Vestes et manteaux, Chaussures), filters (Disponibles, Favoris, Sport — the pieces tagged « Sport » only; toggles that add up), grid toggle. Header keeps room for a future wardrobe selector.
- **Shelf carousel** (default): centre piece 270 pt on a common floor line, neighbours 150 pt faded, **no 3D rotation**, loops. Under the piece: "Pièce forte" badge, wear count, active statuses, position ("12 / 38"); no name. Reduced motion: flat.
- Optional grid view: two glass tiles per row, statuses as mini-badges.
- Tap → **garment sheet**: auto-saved, type ("Changer de type": every type, the slot follows; a piece in the laundry or to iron cannot become shoes), wear count and availability, cutout / original photo (the choice holds on every screen), toggles, usages by group, "Supprimer la pièce" (centred confirmation popup, plum, never red; the piece, its history and its photos are deleted for good). Laundry statuses are not changed from the sheet.
- Long press → status menu (§9.1), without advice, as Today's day fan: the active status is highlighted and releasing on it removes it.
- Empty states: empty category, filter without result (where the pieces are, "Voir tous les hauts", "Trier le linge").
- The carousel is **one shared component**, reused in the Today layer sheet.

### §9.6 Add flow (burst mode) — `design/specs/07`
Full-screen camera, always dark ("Posez la pièce à plat, bien éclairée", stack of taken photos, "Terminer") → type sheet ("Détourage…", "Quel type de pièce ?", recent types then all types) with toggles and optional usages ("Plus de détails · facultatif") → "Enregistrer · photo suivante" → camera. Camera access denied: "Ouvrir les réglages" / "Choisir dans la galerie". Cutout runs in the background (§10).

### §9.7 First launch and onboarding — `design/specs/09`
- AL1: two doors, **"Créer mon dressing"** / **"Découvrir avec un dressing de démo"** (Tier 2).
- Create: city → week day by day → commute → ready ("Commencer l'ajout en rafale", "Essayer avec le dressing de démo", "Plus tard"). Back / step dots / "Passer".
- Today then shows the guided state (§9.3); the engine starts as soon as a minimal outfit is possible.
- **Just-in-time option:** airing at the first evening sort.
- **Demo data (Tier 2):**
  - Demo garments are marked as such in the user's wardrobe (no separate wardrobe). Demo and user garments do not coexist by default.
  - Demo data can be installed **only when the wardrobe is empty**.
  - As soon as the user starts taking her own photos, the app **offers to delete the demo garments**. If she declines, they stay and can be deleted later from Settings ("Supprimer les pièces de démo", confirmation popup), without touching her own garments.
  - The "Essayer avec le dressing de démo" button in Settings **disappears as soon as the database contains user garments**.

### §9.8 Settings — `design/specs/10`
- Ma semaine: Semaine type, Trajet du bureau, Je sors le midi, Ville.
- Horaires: Tenue prête à (07:00), Départ pour le bureau (08:30), Retour du bureau (18:30), Tri du soir à partir de (20:00).
- Buanderie: L'étendoir sert de rangement, Temps de séchage (24 h), Aération, Ports avant lavage (per type, §8.2).
- Tenues: « Rotation des tenues », segmented choice « Lente » (long, default) / « Rapide » (short) (§7 step 4), help line « Le temps avant qu'une pièce repasse en premier dans les suggestions. »
- Notifications (opt-in): Tenue du matin, Rappel du tri du soir, Linge sec.
- Dressing de démo (§9.7).
- À propos: Frog-à-porter et moi, Offrez-moi un thé (Tier 2, §13.6), Écrire à la développeuse, Politique de confidentialité, Données météo (Open-Meteo attribution), Version.
- Language (Tier 2).

### §9.9 Weather mascot — `assets/mascot/`, `design/specs/04`, `06`, `09`
- The frog is animated wherever it appears: onboarding (AL1/AM1, AL5/AM5), end of the evening sort, empty Laundry (a frog with its laundry basket, drawn for that screen). Animations made with Rive.
- Redrawn for animation: a more humanoid frog, facing front, in one frame of 116 × 232 pt (the same width, twice as tall) with a shared baseline for every outfit, so outfits swap without layout shift. On the onboarding it stands at full height; on the other screens it may sit and be less tall (size and pose per screen to be discussed).
- States: welcome, seven weather outfits (snow, rain, heatwave, mild, cool, cold, very cold) and the laundry-basket frog; the same drawing in both themes. Outfits, scenery and accessible names: `design/specs/04` « Personnage météo ».
- Very cold (felt temperature below 0 °C) is a mascot-only threshold under the engine's Cold category; it changes nothing the app proposes.
- Mild and cool follow tomorrow's sky: « ensoleillé » or « ciel dégagé » → a sun above the frog, off to one side, and sunglasses; « nuageux » → drifting clouds, no sunglasses. No sky colour: the line-drawn sun and clouds read on both themes, and fit in the frame above the frog.
- One frog size for every outfit (one rig): the frog stands about 172 pt tall in the 232 pt frame, leaving room above its head for the sun, clouds, fan, hoods and hats.
- Scenery colours: the sun and clouds are line drawings made in Rive, stroked in `inkSecondary`; rain is a band painted with a Clip Studio Paint rain brush, looping downward, in one blue for both themes; snow is dots drawn in Rive that fall and sway, one colour per theme. The rain and snow colours are to be tested (at least 3:1 against both grounds); their tokens are added to `tokens.json` once chosen.
- Until the Rive file replaces them, the current square PNGs (116 pt) and the `mascot` token stay as they are.
- Onboarding and end of the evening sort: an animated entrance, or a change from one outfit to another; which one, screen by screen, is settled on the prototype.
- When it announces tomorrow's weather: a short loop with its outfit's scenery: falling snow, falling rain, the heatwave fan's turning blades, the sun or the clouds of the mild and cool outfits, the cold frog's scarf tail.
- Every frog breathes; it blinks when its eyes are visible (not behind sunglasses or ski goggles); its head now and then tilts a little and straightens. Blinks and tilts at irregular intervals.
- Hoods (welcome and rain) are simplified, wholly behind the head: one shape, plaid or plain yellow.
- No reaction to touch: the frog is not a control.
- The app still chooses the outfit (§8.5); the animation only shows it.
- Reduced motion: the frog still, in its final pose.
- Durations, curves and the empty Laundry's animation are settled on a first prototype (the rain frog), before the seven states are redrawn for animation. The Rive runtime is a new dependency, decided at integration (level 1).

**End-to-end verification (§9):** on iPhone 12 mini and Galaxy A06: open on a cold rainy office day → two columns with two layers; change the coat via its sheet; swipe the top; validate; at 20:00 sort via long press; check with VoiceOver that every gesture has an action; enable reduce-motion and redo the flow.

---

## §10 Cutout pipeline

### §10.1 Native module
- Home-made **Expo module** (Expo Modules API): Swift + Vision on iOS, Kotlin + ML Kit Subject Segmentation on Android (ML Kit API currently **beta**). `react-native-subject-lift` is a reading reference only, not a dependency.
- Single function: image in → cutout image (PNG with alpha) out.
- Requires a development build (no Expo Go).
- **iOS 17 minimum** (floor of Vision's foreground instance mask).
- **Android**: the model is delivered by Google Play services, not shipped in the APK. It is requested at install time through the manifest, then checked before each cutout and downloaded on demand if missing (`ERR_MODEL_UNAVAILABLE` on failure). Input scaled down to 2048 px on the longest side.

### §10.2 Asynchronous processing
Photo saved immediately; cutout computed afterwards; card shows a loading state. Burst-mode timing (R2) must not include processing time.

### §10.3 User fallback
Toggle "Détourée / Photo d'origine" on the garment sheet. Cards are designed to work with both. If the cutout fails, the original photo is used and the sheet offers "Réessayer".

### §10.4 Fallback chain (R7)
1. On-device native APIs (target).
2. Embedded open-source segmentation model (ONNX or equivalent).
3. **Replicate** via a serverless proxy holding the key (try another Replicate model before giving up). Photoroom rejected. Would require privacy policy and store privacy labels update.
4. UX/UI case study.

**S2 decision (2026-11-08):** step 1 is kept on both platforms, no fallback is started (13/15 usable on iPhone 12 mini, 15/15 on Galaxy A06; results in `docs/cutout-protocol.md`).

**End-to-end verification (§10):** run the fixed 15-photo protocol on both devices after any module change; record quality notes and processing time per photo in `docs/cutout-protocol.md`.

---

## §11 Architecture and tech stack

### §11.1 Local-first, no backend
- No account, no server, no data collection. Store privacy labels: "no data collected".
- Only possible server element: the Replicate proxy, built **only if** that fallback is triggered.

### §11.2 Stack
- Expo, **latest stable SDK at init**: SDK 58 / React Native 0.88 (initialised 2026-10-31), development build via EAS.
- TypeScript `strict`.
- Expo Router; custom floating tab bar.
- Reanimated 4 + Gesture Handler.
- expo-image (cache, right-sized thumbnails).
- expo-sqlite + Drizzle ORM (typed schema, versioned migrations, live queries). See `DATA_MODEL.md`.
- State: Drizzle live queries for data (single source of truth); TanStack Query for weather; Zustand only for shared transient UI state (today's override).
- expo-file-system: photos in the documents directory, **relative paths only**.
- expo-localization + i18next: all strings externalised from day 1; FR in Tier 1, EN in Tier 2.
- ESLint, Prettier, Jest (jest-expo).

### §11.3 Forward-compatibility rules
- **UUIDs** for every entity (sync remains possible later without rewrite).
- `wardrobe` entity from day 1 (secondary wardrobes, per-wardrobe city).
- Relative photo paths (export/import).

### §11.4 Backup
- Tier 1: rely on system backups. iOS: iCloud backup of the documents directory (database and photos). Android: Auto Backup stops at 25 MB per app, about 18 garments, then backs up nothing (`docs/android-backup.md`).
- Android rules (S11): photos excluded from system backup, database kept, so it always stays under the quota; after a reinstall, garments come back without their photos ("missing photo" state, §14.1).
- Tier 2: manual export/import archive (DB + photos), the only photo backup on Android; high priority in S11.

---

## §12 Testing strategy

### §12.1 Automated (Jest)
- Suggestion engine: 10 reference scenarios as fixtures.
- Lifecycle state machine: every allowed/forbidden transition.
- Weather window evaluation with recorded forecasts.
- Date/time edge cases: DST switches, midnight, a wardrobe's own time zone.
- Data queries: same Drizzle schema on in-memory SQLite in Node.

### §12.2 Deliberately not automated
Visual components/snapshots; animations and gestures (judged on device); the native cutout module (manual protocol §10); E2E in Tier 1 (Maestro in Tier 2 on: enter demo mode, validate outfit, evening sort).

### §12.3 Definition of done
1. Logic tests pass.
2. The section's end-to-end verification has been run on **iPhone 12 mini and Galaxy A06**.
3. Screen-reader labels and accessibility actions in place.
4. Reduced-motion fallback works where relevant.
5. No hard-coded user-facing string.

---

## §13 Distribution and release

### §13.1 Accounts and budget
- **Personal** Apple Developer (~99 €/year, create before S1) and Google Play Console (25 $ once, create during Tier 1). Never the employer's accounts.
- EAS free plan (15 Android + 15 iOS builds/month, low-priority queue) is the default for Android builds; local builds on the Mac mini as fallback, in particular if iterating on native Kotlin (S2) burns through the quota.
- Open-Meteo free; Replicate ≈ 0 € if triggered.

### §13.2 Stages
Tier 1: development build on Candice's devices → Tier 2: TestFlight + Play closed test (≥ 12 testers, 14 consecutive days, started in parallel with polish) → production.

### §13.3 Identifiers
Bundle ID / package name are **immutable after publication** and independent from the commercial name: `com.candyfairstudio.wardrobe` (iOS and Android).

Development builds use a separate `.dev` variant (`com.candyfairstudio.wardrobe.dev`), selected in `app.config.ts` from an environment variable. Both can be installed side by side, so development never touches the local data of the daily-use build.

### §13.4 Privacy policy
Hosted as a page on candyfairstudio.com. Required by both stores even with no data collected.

### §13.5 Naming
- **Name: Frog-à-porter.** Display name can change at any update; the bundle ID does not depend on it (§13.3).
- **App Store subtitle:** FR "Ta tenue, sans y penser" / EN "Today’s outfit, weather-ready".
- **Store keywords:** "frog a porter" (no accent), dressing, garde-robe, lessive.
- **Checks done:** absent from INPI, TMview and both stores.
- **Rejected:** Rainette (existing trademark), Frog'n'Go (existing FrogGo app), Hopwear (filed in the USA in March 2026).

### §13.6 Tip jar
"Offrez-moi un thé": consumable in-app purchases (2 €, 5 €, 10 €), store billing only (no external payment link), **no feature unlocked**. Tier 2; requires store product setup and a privacy-label check.

---

## §14 Open items and decision log

### §14.1 Open items — do not assume, ask before implementing
| Item | Resolved when |
|---|---|
| Demo wardrobe content | S10 |
| "Missing photo" state on cards (Android restore without photos, §11.4) | Before S11 |
| "Frog-à-porter et moi" text, photo, contact e-mail | Before S12 |
| Open-Meteo non-commercial confirmation | Before S12 |

### §14.2 Superseded decisions
| Date | Old decision | New decision | Why |
|---|---|---|---|
| 2026-10-24 | Usage signal = transition to "dirty" | Usage signal = outfit validation | Airing means a worn item doesn't always go to the laundry; validation is explicit |
| 2026-10-24 | No "validate outfit" button | "I'm wearing this outfit" button + "probable outfit" safety net | Evening sort needs to know what was worn; freezing the outfit for the day |
| 2026-10-24 | Cutout in Tier 2 | Cutout in Tier 1 | Candice would not use the app without it |
| 2026-10-24 | Airing and auto put-away options asked during onboarding | Asked just-in-time (first evening sort / first "Laundry done") | Understood better when it applies; shorter onboarding |
| 2026-10-24 | Grid Wardrobe | Carousel per slot, grid optional | Grid looks small, cluttered and empty with cutouts |
| 2026-10-24 | 3D Cover Flow rotation | Scale + opacity carousel, no rotation | Matches reference, less dated, lighter on low-end Android |
| 2026-10-24 | Fixed layer zone even when empty | States A/B/C driven by recommended layers | Avoids a dead zone half of the year |
| 2026-10-24 | Engine weather = whole day | Constraining windows + reminder-only short outings | Only time spent outside matters |
| 2026-10-24 | Single "laundry done" returns everything | Drying timer + optional auto put-away, "On drying rack" location | Folding can take weeks; dry items are wearable from the rack |
| 2026-10-31 | Subtype prefills hidden attributes (warmth, formality, waterproof, bikeFriendly, technical, material); engine scores them | User-given usages in four groups (weather, activity, commute, occasion); no usage = all cases; the app filters, never infers or recommends | Design handoff: the user stays in control, simpler mental model |
| 2026-10-31 | Six customisable activity presets with rules (formality range, fresh pieces, imposed layer); user-created sport labels; 4 commute modes | Fixed activities office / remote / relax / sport, separate occasion axis, 6 commute modes | Design handoff; rules now carried by usages |
| 2026-10-31 | Single location incl. `toIron`; auto put-away option; "Laundry done" list pre-checked | Location + independent "to iron" flag; drying → drying rack automatically; "L'étendoir sert de rangement" setting; per-section selection with "Tout" | Design handoff: ironing is independent from being put away |
| 2026-10-31 | `maxWears` per garment from subtype + material | Wear limit per type in Settings | Design handoff: one setting instead of per-garment tuning |
| 2026-10-31 | Lunch outing = reminder only, 12:00–14:00 per day | Global "Je sors le midi": 11:00–15:00 constrains the outfit; office departure/return times kept | Candice's arbitration mixing SPEC and design |
| 2026-10-31 | Today states A/B/C (open: 2 vs 3) | One column / two columns, right column swipeable in its lane, layer sheet | Design handoff |
| 2026-10-31 | Row order "favourites first, then fit" (design) / favourite score bonus + Tier 2 recency penalty (SPEC) | Deterministic rotation in Tier 1: time since last worn, favourite and fit bonuses | Filtering alone would propose the same outfit every day with the same context; Candice's decision |
| 2026-10-31 | One-piece via a template button, not a swipe | One-pieces interleaved in the top carousel, bottom row fades | Design handoff |
| 2026-10-31 | Evening sort = card on Today | Today becomes the sort; end animation, washes-avoided counter, frog mascot; safety net = outfit displayed at last app close | Design handoff + Candice's arbitration |
| 2026-10-31 | Onboarding week template in one tap; separate "Demo" wardrobe deleted when leaving | Week day by day + commute step; demo garments marked, installable only on an empty wardrobe, deletion offered when the user starts adding | Design handoff + Candice's arbitration |
| 2026-10-31 | Piece shadow open (none / contact / drop) | Contact shadow | Design handoff |
| 2026-10-31 | Relative-wear threshold for "fresh pieces required" (open) | Dropped with activity rules | No longer applicable |
| 2026-11-02 | Final name decided in a dedicated session in Tier 2 (S11) | **Frog-à-porter**, decided before S11 | Name found early; availability checks done (§13.5) |
| 2026-11-02 | Proposed bundle ID `com.candygetshandy.wardrobe`, privacy page on candygetshandy.com (Ghost) | `com.candyfairstudio.wardrobe`, privacy page on candyfairstudio.com | App attached to candyfairstudio.com, the studio showcase shared with Christian |
| 2026-11-03 | Relax / sport active day defaults to 09:00–19:00 | 09:00–20:00 | Candice's decision |
| 2026-11-08 | Minimum iOS version (open) | iOS 17 | Floor of the Vision cutout API; no "cutout unavailable" state to design |
| 2026-11-08 | Android ML Kit model delivery / size (open) | Requested at install through the manifest, checked and downloaded on demand before a cutout; size not measured | The model is only available through Google Play services |
| 2026-11-08 | Fallback chain (§10.4) decided after S2 | Native APIs on both platforms, no fallback started | Protocol: 13/15 usable on iOS, 15/15 on Android; iOS failures covered by shooting guidance and §10.3 |
| 2026-11-11 | Starting wear limits from the official ADEME page (open) | ADEME guidance as relayed by the press (lower bound of each range), Candice's values for the other types; 23 types incl. "Haut en laine" (7) and "Haut en coton" (4, added the same day); shoes have no limit; Settings copy « Valeurs de départ inspirées des repères de l'ADEME » | The ADEME site no longer gives per-garment figures; the press infographic covers only some types |
| 2026-11-14 | Tier 1 relies on system backups; Android coverage to verify | Android: photos excluded from system backup, database kept (S11); export/import high priority in S11 | Auto Backup stops at 25 MB, about 18 garments at 1.3 MB each, then backs up nothing (`docs/android-backup.md`) |
| 2026-11-15 | Felt thresholds, layer rule, rain threshold and margin, bike correction (open) | Cold < 10 ≤ Cool < 17 ≤ Mild < 22 ≤ Hot; Cool → layer 1, Cold → layers 1 + 2, Rain adds layer 2; rain ≥ 40 %, ± 1 h around commutes; bike −3 °C on commute windows | Candice's decisions, S4 |
| 2026-11-15 | Rotation weights incl. a small fit bonus (open) | Explicit matches lead the row (context, then weather); recency cap and favourite bonus set by a "Rotation des tenues" setting: long 14 d / +3 d (default), short 10 d / +2 d | Candice hesitated between a personal and a general rhythm; she wants "Télétravail" pieces to come first, then the weather |
| 2026-11-15 | Indoor days: "indoor comfort, no outer layer" | Category from the active day, layer 1 by the weather, never layer 2 nor Rain, no shoes in the default outfit | Candice's decisions, S4 |
| 2026-11-16 | Final weather mascot and onboarding illustration (open) | Seven hand-drawn frog states in `assets/mascot/` (welcome + six weathers), 116 pt at @1x/@2x/@3x, same images in both themes | Drawn by Candice; one square frame with a shared baseline so states swap without layout shift |
| 2026-11-18 | Usages only by group; a row with nothing eligible not designed; "Ajouter une couche" only in one column; tab "Linge" | "Tous usages" first in the usage tags, "Tous temps" / "Tous types" / "Toutes" first in their groups, Chaud and Froid mutually exclusive; empty row = dashed silhouette, « Des pièces existent, mais aucune ne convient aujourd’hui » and « Voir les autres ? » (closest pieces, §7); the add button stays in two columns for layer 2; the bottom piece overlaps the shoes; tab renamed "Buanderie" | Candice's decisions, S6 device tests |
| 2026-11-18 | Occasions: everyday, evening, festive, ceremony, job interview | "Soirée" removed and merged into "Festif" (migration `0002` moves garments, day overrides and outfits) | The two overlapped (Candice, S6) |
| 2026-11-18 | One-piece aligned on the top of the outfit (design system) | One-piece 1.6 times as high as wide, centred on the top and bottom places | Looked too high on device (Candice, S6) |
| 2026-11-18 | Statement pieces marked only in the note under the header | Each statement piece of the outfit always carries a star badge (favourite colours until designed), stacked under the location badge; the "2 pièces fortes" note moves to the bottom left | Candice, S6 device tests |
| 2026-11-18 | Two columns: layers 150 pt (`garment-layer`), right column 194 pt (`garment-two-col`) | Two columns of equal width (171.5 pt): a layer has the size of the top, and the layers sit level with the top and the bottom | Layers looked too small next to the top (Candice, S6) |
| 2026-11-18 | While swiping, the next piece arrives close and overlaps | 16 pt of empty space between two pieces of a carousel (outfit and layer sheet); in two columns, the right column's pieces slide under the layers | Pieces looked piled up (Candice, S6) |
| 2026-11-18 | Bottoms centred in their frame | Bottoms aligned on the top of their frame, so a skirt's waist sits level with trousers | Skirts looked too low (Candice, S6) |
| 2026-11-18 | One-piece centred on the top and bottom places | In one column, a one-piece starts level with the tops; still centred in two columns | Candice, S6 |
| 2026-11-18 | Next temperature at `temperature-range` size (26 pt) | 18 pt in the Today header, and each weather line limited to 2 lines | On a 375 pt wide iPhone the lines ran over the program chip and settings (Candice, S6) |
| 2026-11-18 | Glass on Android: blur, semi-opaque fallback on low-end devices (open) | Blur on every Android device, Galaxy A06 included; no fallback in use | A06 measures with blur and with tint: blur adds 4 late frames out of about 2,200 on the development build, and release shows at most 1 late frame per scenario (Candice, S6) |
| 2026-11-18 | Animation durations and curves (open) | Frozen in `src/ui/motion.ts`: swipe settles in 220 ms, neighbours fade out in 180 ms and in within 90 ms, reduced-motion cross-fade 120 ms each way, spring bounce on a single piece, tab screens fade in 150 ms, radial long press 100 ms. The end-of-sort animation is not built yet and gets its values with the evening sort | Values tried on the Galaxy A06 and the iPhone 12 mini (Candice, S6) |
| 2026-11-18 | Mascot as a colourless line drawing, cream line in the dark theme (design system) | The frog stays in colour in both themes, with the same images | Seen on the dark end-of-sort screen (Candice, S6) |
| 2026-11-19 | Commute usages filter: the garment must cover every commute mode of the day | Commute usages only order the row: a garment sharing one mode with the day comes first, any other stays eligible without priority | A "Vélo" piece should come first on bike days without disappearing on other days (Candice, after S6 device tests) |
| 2026-11-19 | Validated outfit frozen for the day, no way back | Rows locked once validated; tapping the button again undoes the validation (`unwear` command, `unworn` event) until the evening sort | A mistaken tap must not leave wrong wear counts (Candice, S7) |
| 2026-11-21 | Validation needs a top + bottom or a one-piece; an incomplete outfit is never sorted | An outfit with at least one piece can be validated, after an in-place confirmation when it is incomplete; it is sorted on its pieces alone, and so is an incomplete probable outfit | A garment just bought and not yet photographed must be wearable the same morning (Candice, S7) |
| 2026-11-21 | Commute icons, date abbreviations and commute accessible names (open, §14.1) | Every mode gets an icon at the app's 1.7 stroke: walking and bike drawn for the app, scooter, car and motorbike from Tabler Icons (MIT), public transport from Lucide `tram-front` (ISC); one icon per day (the first mode), all modes read out. Short date without abbreviation dots (« Sam 21 nov »). The program chip is one button: « Programme du jour : bureau, à vélo », hint « Changer le programme » | Chosen by Candice from a comparison sheet (S7) |
| 2026-11-21 | A missing silhouette opens burst add with its type preselected; the type sheet lists « Récents » then « Tous les types » | Nothing is preselected. The type sheet always shows « Récents » (a recent type also stays in its section), then every type under « Hauts » (`top`, `midLayer`), « Bas », « Robes et combinaisons », « Vestes et manteaux », « Chaussures », in this order; display only, the slots do not change | Candice found « Bas » at the top of the sheet surprising while looking for « Pantalon »; the most photographed sections come first |
| 2026-11-21 | Wardrobe pills Hauts, Couches, Bas, Robes, Chaussures (design) | Hauts, Bas, Robes, Pulls et manteaux, Chaussures: the order one dresses; the layers keep one pill | « Couches » alone reads as nappies in French |
| 2026-11-21 | Today without shoes on an indoor day: to design (open, §14.1) | Nothing specific: the engine proposes no shoes on an indoor day, and the outfit is validated after the in-place confirmation | It reads as an outfit the engine proposed without shoes (Candice, S7) |
| 2026-11-21 | Evening sort: each piece moved as it is sorted; "Terminer le tri" once everything is sorted; a probable outfit sorted as shown | Choices kept on screen and written at "Terminer le tri"; a piece left unsorted was not worn (in-place confirmation); a probable outfit's rows stay swipeable; « Ajouter la pièce portée » on an empty row | The probable outfit may not have been worn as shown, and a mistake must be fixable before anything is counted (Candice, S7) |
| 2026-11-21 | Evening sort fan: Favori, Aérer, Au sale, Ranger, the recommendation always highlighted; morning badges kept; « Ranger le reste » as the round button until all is sorted (design) | Aérer, Au sale, Ranger; the choice made is highlighted (« Sélectionné : au sale ») instead of the recommendation; only the choice shows on a piece, and its accessible name says nothing more; « Ranger le reste » is a second round button, in the Ranger colours, asking « Ranger le reste et terminer ? » and finishing the sort | Favori is not a sort, and the favourite and statement badges read as a sort already made; the action colour belongs to « Terminer le tri »; putting the rest away saves a tap (Candice, S7) |
| 2026-11-21 | End of the evening sort: « Modifier » on the card, "+N" badges kept on the tabs, mascot outfits and tomorrow's line not designed (design) | No « Modifier »; the badges last as long as the animation; aired pieces, and pieces not worn, fly to the Wardrobe; about 2.5 s, faster than the mockup; the mascot follows the engine's categories for tomorrow (snow, rain, then hot, mild, cool, cold); tomorrow's line names the rain's time of day; no forecast: no line, the welcome frog | « Modifier » was a first version of the animation; an aired piece is worn again like a stored one (Candice, S7) |
| 2026-11-22 | Wearing a piece recorded the wear only; an aired or drying-rack piece stayed there until the evening sort | Wearing it moves it to `stored`; taking the wear back returns it to its former location and date | A piece worn is no longer on the balcony; a skipped sort left it there for good (Candice, S7) |
| 2026-11-28 | Evening sort of a worn piece moved during the day: refused, which blocked « Terminer le tri » | It starts « au sale », the fan says « Déjà au sale », any choice applies, and its wear counts | A tee stained at noon was worn; washed and put away since, the user says so (Candice, S7, pre-PR review) |
| 2026-11-28 | « Tenue rangée » summary read from where the pieces are now | Read as they were at the sort | A piece moved later that evening does not rewrite the card (Candice, S7, pre-PR review) |
| 2026-11-28 | Airing turned off: every piece under its wear limit advised « Ranger » | Tops and one-pieces advised « Au sale »; bottoms, layers and shoes « Ranger » | A top is worn against the skin: put away, it would come back worn (Candice, S7) |
| 2026-11-28 | Shoes never sorted: always back to `stored`, the fan offering Aérer and Au sale, which the lifecycle refused | Shoes offer Aérer and Ranger (put away preselected); aired, they are not a wash avoided, and the next morning they come after the stored pairs, with the balcony badge | Shoes can air between two wears; the refusal failed the whole sort (Candice, S7, pre-PR review) |
| 2026-11-28 | Fan on Today during the day: open item (§14.1) | The Wardrobe statuses, outside the evening sort, on an outfit not validated; no recommendation; status only, no wear counted; a piece no longer eligible flies to its tab and its row starts again on the engine's first piece that keeps the outfit coordinated, the others unchanged (§9.3) | A piece worn meanwhile outside the app must leave in one gesture; the Wardrobe grammar, not a new one (Candice, 28/11) |
| 2026-11-28 | An aired piece is available from the morning after it was set | Available at once, with the balcony badge | Aired, a piece is put away on the balcony; the day fan's Aérer must not take it out of the outfit (Candice, 28/11) |
| 2026-11-28 | Empty row: closest pieces by the weather alone, behind « Voir les autres ? » | Every row offers its other pieces (left out by the weather, the activity or the occasion, with the reason) behind a « Voir les N autres » tile in its loop, or in place of the silhouette; layers too; « Ajouter un haut / une veste » | A garment wrongly tagged when added disappeared from Today without a word (Candice) |
| 2026-11-29 | Ironing carousel to design before S8 (open); « Repassé » only clears the flag | No ironing carousel: « À repasser » is a shelf like the others; « Repassé » on a piece on the drying rack also puts it away | Candice's decision: an ironed piece is hung at once |
| 2026-11-29 | Laundry selection per section; « Linge rangé » and « Repassé » in `secondary`; every piece to iron on À repasser | One section selected at a time; every shelf action filled `select`; a dirty or drying piece stays off À repasser until dry | Candice's review on the A06: shelf actions are the same kind of action, and a wet piece cannot be ironed |
| 2026-11-29 | Laundry emptied shelf by shelf | « Tout est lavé et rangé » empties the washing at once, after asking in place; confetti on putting away | After a long absence, everything washed meanwhile (Candice) |
| 2026-11-29 | Wardrobe fan: the advised option in the mustard ring (« Au sale, conseillé », design S3); filter « Sport » not defined | No advice, as Today's day fan: the active status is highlighted; « Sport » shows the pieces tagged « Sport » only | One grammar for the statuses fan outside the evening sort; the filter finds the sports kit (Candice, S8) |
| 2026-11-29 | Wardrobe pill « Pulls et manteaux » for both layers; the fan opens after 100 ms everywhere | « Pulls et gilets » (`midLayer`) and « Vestes et manteaux » (`outerLayer`); on the Wardrobe the fan opens after 400 ms | One pill mixed too many pieces; a slow swipe of the carousel or scroll of the grid opened the fan (Candice's review on the A06) |
| 2026-11-29 | Garment sheet: type change and deletion not specified | « Changer de type » offers every type, the slot follows (a piece in the laundry or to iron cannot become shoes); « Supprimer » deletes the piece, its history and its photos for good, past outfits keep the slot without it | A misclassified piece must be fixable; no archive to manage (Candice, S8) |
| 2026-11-30 | « Corriger la fiche » link from Today's other pieces, once the Wardrobe exists | No link: a piece's sheet is edited only from the Wardrobe | A tap in the other pieces already chooses the piece, and a link would weigh the sheet down (Candice) |
| 2026-11-30 | Wardrobe header: « + » next to the title; filters Disponibles, Favoris, Sport | « + » bottom right where Today's « Valider » sits, Settings button by the title; a « Vélo » filter (icon only, pieces tagged `commute.bike`) shown when the new setting « Filtre Vélo au Dressing » is on | The add button within thumb reach, the same header as Today, and cycling pieces at hand for those who ride (Candice) |
| 2026-11-30 | « Rotation des tenues » setting (§9.8): placement and copy not designed | Own group « Tenues » between Horaires and Buanderie; segmented « Lente » (long, default) / « Rapide » (short); help line « Le temps avant qu'une pièce repasse en premier dans les suggestions. » | Room for future outfit settings (Tier 2 variants); a two-word choice reads faster than durations (Candice, S9) |
| 2026-11-30 | Glass blurred on both platforms, the Galaxy A06 keeps up (S6) | Settings screens: tint without blur on Android | Blurred cards over a scrolling list made Settings slow to open and to answer on the A06 (Candice, S9) |
| 2026-12-10 | Weather mascot as still images, no animation on the mascot itself | Animated frog made with Rive wherever it appears (§9.9): entrance or outfit change on the onboarding and at the end of the sort, a loop with its weather behind it when it announces tomorrow; still in its final pose with reduced motion | Many elements of the app are animated (validation stamp, buttons, confetti); a still frog looked out of place (Candice) |
| 2026-12-12 | Square 116 pt frame for the mascot (2026-11-16) | Redrawn more humanoid, facing front, in a 116 × 232 pt frame with a shared baseline; standing on the onboarding, possibly seated and less tall elsewhere (to discuss); the square PNGs stay until the Rive file replaces them | A taller, more humanoid frog for animation; facing front while Candice learns Rive (Candice) |
| 2026-12-15 | Mascot outfits sunny / cloudy named after the sky; six weather outfits; empty Laundry shows the welcome frog | Outfits follow the felt temperature: « temps doux » and « temps frais » (accessible names renamed), each with a blue sky and sunglasses or a grey cloudy sky from tomorrow's line; a seventh « grand froid » outfit below 0 °C felt, for the mascot only; the empty Laundry gets its own frog with a laundry basket; outfit designs settled in spec 04 | A cool clear day showed a « cloudy » frog under a « ensoleillé » line (Candice) |
| 2026-12-16 | Blue or grey sky behind the mild and cool frogs; blinking for every frog | A sun above the frog, off to one side, or clouds, without a sky colour; every frog breathes, blinks only with visible eyes, and now and then tilts its head; simplified hoods wholly behind the head | A sky colour would not suit both themes; sunglasses and goggles hide the eyes (Candice) |
| 2026-12-18 | The mild and cool frogs a little shorter to leave room for the sun or clouds; scenery colours open | One frog size for every outfit (about 172 pt in the 232 pt frame); sun and clouds stroked in `inkSecondary`, drawn in Rive; rain a painted band in one blue, snow dots drawn in Rive, one colour per theme, both colours to test | Outfits share one rig, so the frog cannot change size; the first drawing leaves room above the head (Candice) |

---

## §15 Session roadmap

Each session ships something testable and ends with its verification step. Risk tests come first (§3).

### Before S1 (Candice)
Create the personal Apple Developer account (identity verification can take days). Until it is active, sign locally with Xcode and a free Apple ID.

### Tier 1
| Session | Ships | Verification | Risk |
|---|---|---|---|
| S1 | Repo (public), Expo + TS strict, ESLint/Prettier/Jest, **Husky hooks + Claude Code SessionStart hook + gitleaks + lifecycle grep check + i18n lint rule**, bundle ID + `.dev` variant, `docs/cutout-protocol.md`, **iOS cutout module (minimal)** | A non-conventional commit and a commit on `main` are rejected; cutout of 15 photos on iPhone 12 mini | R7 (iOS) |
| S2 | Android cutout module, protocol on both devices, fallback-chain decision, min iOS version | Protocol results recorded | R7 (decision) |
| S3 | Drizzle schema + migrations, lifecycle state machine + tests, burst add flow with async cutout, subtype catalogue with ADEME values | **10 real garments added, timed (< 30 s each)**; state-machine tests green | R2 |
| S4 | Engine v0, Open-Meteo windows, reminders, 10 reference scenarios as fixtures | Scenarios rated on the real wardrobe; recorded forecasts tests | R3, R4 |
| S5 | ~~Claude Design exploration~~ **Done**: handoff in `design/` (specs, tokens, mockups) | — | — |
| S6 | Coded interaction prototype: Today one/two columns with lane swipe, layer sheet, shared looping carousel, radial menu, tab bar; perf on Galaxy A06 (blur fallback) | Swipes stay in their lane; smooth on A06; animation durations set | R9 |
| S7 | Today complete (incl. guided state), validation + freeze, evening sort with end animation, probable-outfit safety net; a time set aside to choose the missing commute icons (every mode gets one), the date abbreviations and the commute accessible names; remove the development screens (`src/features/dev/`, including `DevTodayTools` on Today; routes `/dev`, `/dev/engine`, `/dev/gestures`; the development button of `PlaceholderTab`) and their `dev.*` copy | §9 verification | — |
| S8 | Laundry tab (full cycle), Wardrobe tab (carousel, grid, sheet) | §8 and §9 verifications | — |
| S9 | Onboarding, weekly program, settings, just-in-time prompts | First-launch flow on both devices | — |
| **Checkpoint** | **1–2 weeks of real use** (time from open to decision), then **re-examine the Tier 1 / Tier 2 cut** | Timing log | R1, R6 |

### Tier 2
| Session | Ships | Verification | Risk |
|---|---|---|---|
| S10 | Outfit variants, demo data (Candice's photos, rules §9.7); start recruiting the 12 testers; create Play Console account if not done | Recruiter flow < 10 s to value | R5 |
| S11 | App icon, English localisation (incl. the iOS camera prompt, set in `app.config.ts` outside i18next: Expo `locales`), export/import (high priority: only photo backup on Android), Android backup rules (photos excluded), "missing photo" state | Round-trip export/import on another device | — |
| S12 | Privacy page on candyfairstudio.com, Open-Meteo confirmation, store listings, tip jar IAP, Maestro flows; **start TestFlight + Play closed test (14 days)** | Maestro green; builds accepted in test tracks | R5, R8 |
| S13 | Fixes from tester feedback, production release | Live on both stores | — |
