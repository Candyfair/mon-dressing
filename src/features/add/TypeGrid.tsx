import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, StyleSheet, Text, type TextStyle, View } from 'react-native';

import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import { spacing } from '../../ui/tokens';
import { TypeTile } from '../../ui/TypeTile';
import { typeSections } from './typeSections';

const TILES_PER_ROW = 4;

function rowsOf<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += TILES_PER_ROW) {
    rows.push(items.slice(start, start + TILES_PER_ROW));
  }
  return rows;
}

interface TypeGridProps {
  recentSubtypes: readonly SubtypeKey[];
  selected: SubtypeKey | null;
  onChoose: (subtype: SubtypeKey) => void;
  /** The types that may be chosen; every one by default. */
  offers?: (subtype: SubtypeKey) => boolean;
  labelStyle: StyleProp<TextStyle>;
}

/**
 * Every garment type as tiles, four per row: the recent types, then each
 * section of the type sheet (burst add, and « Changer de type » on the
 * garment sheet).
 */
export function TypeGrid({
  recentSubtypes,
  selected,
  onChoose,
  offers = () => true,
  labelStyle,
}: TypeGridProps) {
  const { t } = useTranslation();
  const recent = recentSubtypes.filter(offers);
  const sections = typeSections()
    .map((section) => ({ ...section, subtypes: section.subtypes.filter(offers) }))
    .filter((section) => section.subtypes.length > 0);

  const tiles = (keys: readonly SubtypeKey[]) =>
    rowsOf(keys).map((row) => (
      <View key={row.join()} style={styles.row}>
        {row.map((key) => (
          <TypeTile
            key={key}
            label={t(`subtypes.${key}`)}
            selected={key === selected}
            onPress={() => onChoose(key)}
          />
        ))}
        {/* Keeps the last row's tiles at a quarter of the width. */}
        {Array.from({ length: TILES_PER_ROW - row.length }, (_, i) => (
          <View key={`gap-${i}`} style={styles.gap} />
        ))}
      </View>
    ));

  return (
    <>
      {recent.length > 0 ? (
        <>
          <Text style={labelStyle}>{t('add.recent')}</Text>
          {tiles(recent)}
        </>
      ) : null}
      {sections.map((section) => (
        <Fragment key={section.key}>
          <Text style={labelStyle}>{t(`add.section.${section.key}`)}</Text>
          {tiles(section.subtypes)}
        </Fragment>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.space8, marginBottom: spacing.space8 },
  gap: { flex: 1 },
});
