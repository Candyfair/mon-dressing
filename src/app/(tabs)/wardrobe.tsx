import { memo } from 'react';

import { WardrobeScreen } from '../../features/wardrobe/WardrobeScreen';

// Memoised: the tabs navigator renders its routes again on each tab change,
// and a screen is long to render (Galaxy A06, Candice 29/11).
export default memo(function WardrobeRoute() {
  return <WardrobeScreen />;
});
