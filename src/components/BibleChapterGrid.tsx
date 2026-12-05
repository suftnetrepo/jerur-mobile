import { memo, useCallback, useMemo } from "react";
import { FlatList, StyleSheet, Text as RNText, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { COLORS } from "../theme/colors";

const GRID_GAP = 10;
const MIN_CELL_WIDTH = 52;
const MIN_COLUMNS = 5;
const MAX_COLUMNS = 7;

/**
 * Number grid for picking a chapter (or a verse, on the verse screen).
 *
 * Psalms has 150 chapters and Psalm 119 has 176 verses, so every cell is
 * mounted at once. Each cell is a single pressable Text drawn as the circle
 * (one native view, precomputed styles, the Jerur `label` type) rather than
 * styled() Pressable + Text components, which resolve their whole
 * style-variant table on every render and doubled the native views: those
 * screens took seconds to appear. Cells are memoised, and the grid itself
 * too, so a parent re-render (e.g. the reader's chapter popup while verses
 * are being selected) costs nothing.
 */
export const BibleChapterGrid = memo(function BibleChapterGrid({
  chapterCount,
  activeChapter,
  onSelect,
  tone,
  containerWidth,
  itemLabel = "Chapter",
}: {
  chapterCount: number;
  activeChapter?: number;
  onSelect: (chapter: number) => void;
  tone: { bg: string; fg: string };
  containerWidth: number;
  /** Accessibility label prefix for each cell: "Chapter 3", "Verse 3". */
  itemLabel?: string;
}) {
  const { cellStyles } = useGridLayout(containerWidth, tone);

  const cells = [];
  for (let number = 1; number <= chapterCount; number++) {
    cells.push(
      <GridCell
        key={number}
        number={number}
        isActive={number === activeChapter}
        style={number === activeChapter ? cellStyles.active : cellStyles.idle}
        label={itemLabel}
        onSelect={onSelect}
      />,
    );
  }

  return <View style={styles.grid}>{cells}</View>;
});

/**
 * The same grid as a virtualised list, for the full-screen chapter and verse
 * pickers: it is its own scroll container and mounts only the rows on and
 * near the screen, so Psalms (150) or Psalm 119 (176) appear as quickly as a
 * short book.
 */
export function BibleNumberGridList({
  count,
  onSelect,
  tone,
  containerWidth,
  itemLabel = "Chapter",
  contentContainerStyle,
}: {
  count: number;
  onSelect: (number: number) => void;
  tone: { bg: string; fg: string };
  containerWidth: number;
  itemLabel?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const { columns, cellStyles } = useGridLayout(containerWidth, tone);
  const numbers = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count]);
  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <GridCell number={item} isActive={false} style={cellStyles.idle} label={itemLabel} onSelect={onSelect} />
    ),
    [cellStyles, itemLabel, onSelect],
  );
  return (
    <FlatList
      key={columns} // numColumns can't change on a mounted list
      data={numbers}
      numColumns={columns}
      keyExtractor={String}
      renderItem={renderItem}
      columnWrapperStyle={styles.row}
      ItemSeparatorComponent={RowGap}
      initialNumToRender={9}
      maxToRenderPerBatch={8}
      windowSize={7}
      contentContainerStyle={contentContainerStyle}
    />
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

function useGridLayout(containerWidth: number, tone: { bg: string; fg: string }) {
  const columns = Math.min(
    MAX_COLUMNS,
    Math.max(MIN_COLUMNS, Math.floor(containerWidth / (MIN_CELL_WIDTH + GRID_GAP))),
  );
  // Floored: fractional sizes could add up to a hair over the width and
  // wrap the last column onto the next line.
  const cellSize = Math.floor((containerWidth - GRID_GAP * (columns - 1)) / columns);

  // Colours are read here, not in the StyleSheet: COLORS changes with the
  // theme, and the app remounts its screens when it does.
  const cellStyles = useMemo(() => {
    // lineHeight = inner height centres the number vertically on both platforms.
    const box = { width: cellSize, height: cellSize, borderRadius: cellSize / 2, lineHeight: cellSize - 2 };
    return {
      idle: [styles.cell, styles.label, box, { backgroundColor: COLORS.white, borderColor: COLORS.goldPale, color: COLORS.ink }],
      active: [styles.cell, styles.labelActive, box, { backgroundColor: tone.fg, borderColor: tone.fg, color: COLORS.onPrimary }],
    };
  }, [cellSize, tone.fg]);

  return { columns, cellStyles };
}

const GridCell = memo(function GridCell({
  number,
  isActive,
  style,
  label,
  onSelect,
}: {
  number: number;
  isActive: boolean;
  style: StyleProp<TextStyle>;
  label: string;
  onSelect: (number: number) => void;
}) {
  return (
    <RNText
      onPress={() => onSelect(number)}
      suppressHighlighting
      style={style}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${number}`}
      accessibilityState={{ selected: isActive }}
    >
      {number}
    </RNText>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  row: { gap: GRID_GAP },
  rowGap: { height: GRID_GAP },
  cell: {
    borderWidth: 1,
    overflow: "hidden",
    textAlign: "center",
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  // Jerur `label` text style (14/20), weight 600; 800 when active.
  label: { fontFamily: "PlusJakartaSans_600SemiBold", fontSize: 14, lineHeight: 20 },
  labelActive: { fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 14, lineHeight: 20 },
});

export function useBibleGridWidth(horizontalPadding: number): number {
  const { width } = useWindowDimensions();
  return width - horizontalPadding * 2;
}
