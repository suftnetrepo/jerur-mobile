import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useCallback, useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import { StyledPage, StyledPressable, Stack } from "fluent-styles";
import { Text } from "../../../../../src/components/text";
import { FeatureGate } from "../../../../../src/components/FeatureGate";
import { BibleNumberGridList, useBibleGridWidth } from "../../../../../src/components/BibleChapterGrid";
import { getBook, getVerseCount } from "../../../../../src/bible/bible-lookup";
import { DEFAULT_BIBLE_VERSION } from "../../../../../src/bible/bible-books";
import { useBibleVersion } from "../../../../../src/bible/use-bible-version";
import { Platform } from "react-native";
import { COLORS, ICON_TONES , isDarkTheme } from "../../../../../src/theme/colors";
import { SHADOW_CARD } from "../../../../../src/theme/shadows";

const H_PAD = 24;

/**
 * Inserted between Chapters and the reader: Books -> Chapters -> Verses ->
 * Scripture. Tapping a verse opens the reader positioned at that verse; the
 * FAB opens the reader at the top ("Read Full Chapter") - both land on the
 * same existing reader screen (app/(app)/bible/[bookNumber]/[chapter].tsx),
 * nothing about the reader or its data is duplicated here.
 */
export default function BibleVerseSelectionScreen() {
  return (
    <FeatureGate feature="bible">
      <BibleVerseSelectionScreenContent />
    </FeatureGate>
  );
}

function BibleVerseSelectionScreenContent() {
  const { bookNumber: bookNumberParam, chapter: chapterParam } = useLocalSearchParams<{ bookNumber: string; chapter: string }>();
  const bookNumber = Number(bookNumberParam);
  const chapter = Number(chapterParam);

  const book = useMemo(() => getBook(bookNumber), [bookNumber]);
  // Verse numbers come from the selected translation's verse-count table (no text loaded).
  const { version } = useBibleVersion();
  const verseCount = useMemo(
    () => getVerseCount(version ?? DEFAULT_BIBLE_VERSION, bookNumber, chapter),
    [version, bookNumber, chapter],
  );
  const gridWidth = useBibleGridWidth(H_PAD);
  const openVerse = useCallback(
    (verse: number) => router.push(`/bible/${bookNumber}/${chapter}?verse=${verse}` as any),
    [bookNumber, chapter],
  );

  if (!book) {
    return (
      <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
        <ThemeHeader showBackArrow onBackPress={() => router.back()} title="Bible" titleAlignment="center" />
        <Stack flex={1} alignItems="center" justifyContent="center" paddingHorizontal={32}>
          <Text fontSize={14} color={COLORS.inkSoft} style={{ textAlign: "center" }}>
            That chapter couldn't be found.
          </Text>
        </Stack>
      </StyledPage>
    );
  }

  const tone = ICON_TONES[(book.number - 1) % ICON_TONES.length];

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        showBackArrow
         shapeProps ={{ cycle: true, size : 48, borderRadius: 24, borderWidth: 1, borderColor: COLORS.chromeBorder }}
   
        marginHorizontal={16}
        onBackPress={() => router.back()}
        title={`${book.name} ${chapter}`}
        titleAlignment="left"
        backgroundColor={COLORS.paper}
      />

      <BibleNumberGridList
        count={verseCount}
        tone={tone}
        containerWidth={gridWidth}
        itemLabel="Verse"
        onSelect={openVerse}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 12, paddingBottom: 100 }}
      />

      <StyledPressable
        onPress={() => router.push(`/bible/${bookNumber}/${chapter}` as any)}
        alignItems="center"
        justifyContent="center"
        style={{
          position: "absolute",
          bottom: 56,
          right: 24,
          width: 58,
          height: 58,
          borderRadius: 29,
          backgroundColor: COLORS.gold,
          ...SHADOW_CARD,
        }}
        accessibilityRole="button"
        accessibilityLabel="Read full chapter"
      >
        <Icon name="book-open" size={24} color={COLORS.onPrimary} />
      </StyledPressable>
    </StyledPage>
  );
}
