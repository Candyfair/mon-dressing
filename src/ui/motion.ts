// Animation durations and curves, in one place. Frozen after the S6 prototype
// (SPEC §14.2). The design handoff has no motion tokens.

import { Easing } from 'react-native-reanimated';

export const motion = {
  carousel: {
    // Release: the piece settles on its new place.
    settle: { duration: 220, easing: Easing.out(Easing.cubic) },
    // The other proposals of the row fade out after the release (1 → 0).
    neighbourFadeOut: { duration: 180, easing: Easing.out(Easing.quad) },
    // ...and appear as soon as the drag starts.
    neighbourFadeIn: { duration: 90, easing: Easing.out(Easing.quad) },
    // Single compatible piece, or a release too short: back in place.
    bounce: { damping: 14, stiffness: 220, mass: 0.6 },
    // Reduced motion: cross-fade instead of the slide, each half.
    crossFade: { duration: 120, easing: Easing.inOut(Easing.quad) },
  },
  tabs: {
    // The hanger changes between its two looks.
    select: { duration: 200, easing: Easing.inOut(Easing.quad) },
    // The selection is a soft bubble: its front edge pulls ahead, its back
    // edge catches up, and both overshoot a little on arrival.
    bubbleFront: { stiffness: 150, damping: 15, mass: 1 },
    bubbleBack: { stiffness: 90, damping: 11, mass: 1 },
    // Halfway between the two: the pace of the bubble's centre.
    bubbleCentre: { stiffness: 120, damping: 13, mass: 1 },
    // Back to the shape of a side tab, without bouncing.
    bubbleSettle: { stiffness: 120, damping: 22, mass: 1 },
    // Fade between the screens of two tabs.
    screenFade: 150,
  },
  sheet: {
    // Rises from the bottom and slows down to its place, without passing it:
    // a spring lifted it off the bottom of the screen (Candice, 29/11).
    open: { duration: 280, easing: Easing.out(Easing.cubic) },
    // After a drag: back to its height, or to the other height.
    settle: { duration: 220, easing: Easing.out(Easing.cubic) },
    // Closing: down below the screen, speeding up as it leaves.
    close: { duration: 240, easing: Easing.in(Easing.cubic) },
  },
  radial: {
    // How long a piece is held before the fan opens.
    longPress: 100,
    // Longer where the pieces are browsed by swiping or scrolling (the
    // Wardrobe), so a slow swipe is not taken for a long press (Candice, 29/11).
    longPressBrowse: 400,
    // The discs leave the finger for their places.
    open: { stiffness: 260, damping: 22, mass: 0.8 },
    // Reduced motion: the menu only fades in.
    fade: { duration: 120, easing: Easing.out(Easing.quad) },
    close: { duration: 120, easing: Easing.out(Easing.quad) },
    // The disc under the finger swells softly, a little past its size...
    hover: { stiffness: 170, damping: 13, mass: 0.9 },
    // ...and sinks back without bouncing.
    hoverOut: { stiffness: 140, damping: 20, mass: 0.9 },
    // Its colour answers at once, ahead of the movement.
    hoverTone: { duration: 110, easing: Easing.out(Easing.quad) },
    // The discs drift apart like a wave: the further, the later.
    driftHovered: { stiffness: 150, damping: 14, mass: 0.9 },
    driftNear: { stiffness: 110, damping: 12, mass: 1 },
    driftFar: { stiffness: 80, damping: 11, mass: 1 },
    // While hovered, the discs float slowly around their place.
    float: { duration: 3200, easing: Easing.linear },
    floatFade: { duration: 320, easing: Easing.inOut(Easing.quad) },
  },
  // Outfit validation (design/specs/01-aujourdhui.md « Validation de la tenue »).
  validation: {
    // « Je porte cette tenue »: squashed under the finger...
    pressIn: { duration: 120, easing: Easing.out(Easing.quad) },
    // ...then 0.9 → 1.18 → 1 on release (the peak at 45 %).
    release: { duration: 340, peak: 0.45 },
    // A ring leaves the button (and the stamp's frame, at the impact).
    ring: { duration: 620, easing: Easing.out(Easing.quad) },
    // Dots thrown around the button, slowed down like by friction.
    burst: { duration: 570, count: 14 },
    // The lock replaces the check while the stamp is still shown.
    lockDelay: 1500,
    checkOut: { duration: 160, easing: Easing.out(Easing.quad) },
    lockIn: { duration: 320, easing: Easing.bezier(0.34, 1.56, 0.64, 1) },
    // The button stretches to the left into the « Portée aujourd’hui » pill
    // and goes up astride the outline; its label fades in...
    stretch: { duration: 420, easing: Easing.bezier(0.34, 1.4, 0.64, 1) },
    labelIn: { duration: 200, delay: 160, easing: Easing.out(Easing.quad) },
    // ...and on undo, the label fades out and the pill shrinks back.
    labelOut: { duration: 120, easing: Easing.out(Easing.quad) },
    shrink: { duration: 300, easing: Easing.bezier(0.4, 0, 0.2, 1) },
    // After an undo, the check draws itself again (once the pill shrank).
    checkDraw: { duration: 300, delay: 160, easing: Easing.out(Easing.quad) },
    // The outfit becomes complete: the fill grows from the centre, then a
    // ring leaves and the button bounces (1 → 1.12 → 1).
    activation: { duration: 380, easing: Easing.bezier(0.34, 1.56, 0.64, 1) },
    activationRingDelay: 220,
    activationBounce: 380,
    // An incomplete outfit: the first tap stretches the button to the left
    // into « Il manque un bas · Valider quand même ? », which folds back
    // after about 4 s without a second tap. To tune on the device.
    askOpen: { duration: 320, easing: Easing.bezier(0.34, 1.3, 0.64, 1) },
    askLabelIn: { duration: 180, delay: 120, easing: Easing.out(Easing.quad) },
    askHold: 4000,
    askClose: { duration: 260, easing: Easing.bezier(0.4, 0, 0.2, 1) },
    // A tap on the disabled button (no piece at all): it shakes aside
    // (0, −6, 6, −4, 4, −2, 0 pt), and an `action` line underlines
    // « Encore… », drawn from the left over 45 % of its time, then fading.
    refusedShake: {
      duration: 360,
      offsets: [-6, 6, -4, 4, -2, 0],
      easing: Easing.inOut(Easing.quad),
    },
    refusedUnderline: { duration: 1200, drawShare: 0.45, easing: Easing.inOut(Easing.quad) },
    // The stamp falls on the outfit (2.6 → 0.94 → 1, -14° → -8°)...
    stampDrop: { duration: 320, easing: Easing.bezier(0.55, 0, 0.8, 0.2) },
    // ...hits it (the pieces shake, a second frame leaves)...
    impact: 200,
    shake: { duration: 220 },
    stampRing: { duration: 460, easing: Easing.out(Easing.quad) },
    // ...stays readable about 2 s, then fades away.
    stampHold: 2300,
    stampOut: { duration: 400, easing: Easing.inOut(Easing.quad) },
    veilIn: { duration: 220, easing: Easing.out(Easing.quad) },
    veilOut: { duration: 360, easing: Easing.inOut(Easing.quad) },
    // Reduced motion: the stamp only fades in and out.
    stampFade: { duration: 260, easing: Easing.inOut(Easing.quad) },
    // The hand-drawn outline around the locked outfit, drawn once the stamp
    // has hit the outfit, before the pill comes onto it.
    outlineDelay: 500,
    outlineDraw: { duration: 760, easing: Easing.bezier(0.5, 0.1, 0.3, 1) },
    outlineSecondDelay: 120,
    outlineErase: { duration: 300, easing: Easing.in(Easing.quad) },
    outlineFade: { duration: 200, easing: Easing.inOut(Easing.quad) },
  },
  sort: {
    // A choice's icon grows past its size (0 → 1.35 at 55 %) and settles.
    iconPop: { duration: 360, peak: 0.55, overshoot: 1.35 },
    // « Ranger le reste et terminer » confirmed, paced on the morning's
    // validation (Candice, 21/11/2026): the pill folds back (`askClose`), the
    // icons appear one after the other, then a pause...
    iconStagger: 200,
    beforeMerge: 150,
    // ...the wardrobe button dashes into « Terminer le tri » and melts in...
    merge: { duration: 140, easing: Easing.in(Easing.quad), fadeDelay: 60 },
    // ...which takes the blow: its left edge is pushed in, its right edge
    // less, then both spring back like the tab bar's bubble (`bubbleBack`,
    // `bubbleFront`)...
    impact: { left: 14, right: 6, duration: 80 },
    impactSettle: 300,
    // ...then it reacts as « Je porte cette tenue » does (`release`, `ring`,
    // `burst`), and the sort ends after a pause.
    afterValidation: 250,
  },
  // A piece sent away by the day fan flies to its tab as at the end of the
  // sort (`sortEnd.flight`); what its row shows next fades in once the piece
  // has left its place, about halfway through the flight. To tune on the
  // device.
  dayFlight: {
    next: { delay: 600, duration: 300 },
  },
  laundry: {
    // A piece put away fades out in a burst of confetti (the validation's
    // dots, `validation.burst`), then the shelves close up. To tune on the
    // device.
    putAway: { fade: 300, reloadAfter: 650 },
    // « Tout ranger ? »: confetti burst from the top of the screen and fall
    // slowly over it, fading out at the end (Candice, 29/11/2026)...
    shower: { duration: 3400, count: 90, fadeFrom: 0.75 },
    // ...while the shelves go and what is left fades in. To tune on the
    // device.
    after: { out: 250, in: { delay: 150, duration: 600 } },
  },
  // The end of the evening sort, timed from the moment it is written, as the
  // AA2 mockup (design spec 04). Every part starts from an effect of the same
  // render, so that they keep time together. To tune on the device.
  sortEnd: {
    // Faster than the AA2 mockup (Candice, 22/11/2026): about 3 s.
    // The flying copies cover the outfit, which goes once their photos show...
    swap: 100,
    // ...and the sort is written while they fly: the writing holds the JS
    // thread a moment, the animation runs on the UI thread.
    writeAt: 150,
    // The card's ring is full: the check grows past its size and settles...
    check: { delay: 250, duration: 400, peak: 0.6, overshoot: 1.25 },
    // ...an aired piece's icon glows once (a wash avoided)...
    glow: { delay: 50, duration: 450 },
    // ...the icons and the contact shadows fade...
    iconsOut: { delay: 100, duration: 300, easing: Easing.out(Easing.quad) },
    // ...and each piece swells a little, then flies to its tab and shrinks,
    // one after the other.
    flight: {
      delay: 150,
      stagger: 80,
      grow: { duration: 200, scale: 1.05 },
      fly: { duration: 850, scale: 0.1, easing: Easing.bezier(0.5, 0, 0.2, 1) },
      fadeOut: 150,
    },
    // A tab's « +N » pops as its first piece lands (`lead` before the end of
    // its flight, the piece being tiny by then), then every badge fades
    // before the end.
    badge: { lead: 150, pop: 450, peak: 0.55, overshoot: 1.3, outAt: 2900, out: 300 },
    // « Tout est rangé », tomorrow's weather and the frog rise into place...
    message: { delay: 1350, duration: 400, rise: 10, easing: Easing.out(Easing.quad) },
    // ...then, after an airing, the card flips onto the washes avoided and
    // the month's counter moves on.
    flip: { delay: 1800, duration: 300, easing: Easing.bezier(0.4, 0, 0.2, 1) },
    count: 2300,
  },
} as const;
