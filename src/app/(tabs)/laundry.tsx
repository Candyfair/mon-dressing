import { memo } from 'react';

import { LaundryScreen } from '../../features/laundry/LaundryScreen';

// Memoised: the tabs navigator renders its routes again on each tab change,
// and a screen is long to render (Galaxy A06, Candice 29/11).
export default memo(function LaundryRoute() {
  return <LaundryScreen />;
});
