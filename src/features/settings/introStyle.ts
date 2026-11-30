import type { TextStyle } from 'react-native';

import { fontFamilies, spacing } from '../../ui/tokens';

// The paragraph under a settings title (AN3).
export const introStyle: TextStyle = {
  marginTop: spacing.space6,
  marginBottom: spacing.space14,
  marginHorizontal: 4,
  fontFamily: fontFamilies.text,
  fontSize: 14,
  lineHeight: 20.3,
};
