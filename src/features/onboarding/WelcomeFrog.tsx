import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import frogWelcome from '../../../assets/mascot/frog-welcome.png';
import { size } from '../../ui/tokens';

/** The welcome frog of AL1 and AL5 (assets/mascot/README.md). */
export function WelcomeFrog() {
  const { t } = useTranslation();
  return (
    <Image
      source={frogWelcome}
      style={styles.frog}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('onboarding.frog')}
    />
  );
}

const styles = StyleSheet.create({ frog: { width: size.mascot, height: size.mascot } });
