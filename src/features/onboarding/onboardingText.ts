import type { TextStyle } from 'react-native';

import { fontFamilies } from '../../ui/tokens';

// The onboarding mockups' title (AL2 to AL5) and paragraph (AL1 to AL5).
export const titleStyle: TextStyle = {
  fontFamily: fontFamilies.display,
  fontWeight: '600',
  fontSize: 32,
  letterSpacing: -0.64,
  lineHeight: 34.5,
};

export const bodyStyle: TextStyle = {
  fontFamily: fontFamilies.text,
  fontSize: 15,
  lineHeight: 21.75,
};
