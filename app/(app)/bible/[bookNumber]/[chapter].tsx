import { ThemeHeader } from "@/src/components/ThemeHeader";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Share, Text as RNText } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledScrollView,
  Stack,
  Popup,
  useToast,
  StyledShape,
  StyledPressable,
  StyledSpacer,
} from "fluent-styles";
import { Text } from "../../../../src/components/text";
import { FeatureGate } from "../../../../src/components/FeatureGate";
import { BibleReaderToolbar } from "../../../../src/components/BibleReaderToolbar";
import { BibleVerseSelectionBar } from "../../../../src/components/BibleVerseSelectionBar";
import { ReaderFontSizePopup } from "../../../../src/components/ReaderFontSizePopup";
import { BibleVersionPopup } from "../../../../src/components/BibleVersionPopup";
import {
  BibleChapterGrid,
  useBibleGridWidth,
} from "../../../../src/components/BibleChapterGrid";
import {
  getBook,
  getChapter,
  getPreviousChapterRef,
  getNextChapterRef,
  resolveVerse,
  type BibleChapter,
} from "../../../../src/bible/bible-lookup";
import { getBibleVersion } from "../../../../src/bible/bible-books";
import {
  formatShareText,
  formatVerseReference,
  formatNoteAppendText,
} from "../../../../src/bible/share-text";
import { useReaderFontSize } from "../../../../src/bible/use-reader-font-size";
import { useBibleVersion } from "../../../../src/bible/use-bible-version";
import { appendToMarkedNote } from "../../../../src/notes/marked-note";
import { COLORS , isDarkTheme } from "../../../../src/theme/colors";
import type { BibleVerse, BibleVerseSlot, BibleVersionId } from "../../../../src/bible/types";

const H_PAD = 24;
const SELECTED_BACKGROUND = { backgroundColor: "rgba(217,164,65,0.24)" };

export default function BibleChapterReaderScreen() {
  return (
    <FeatureGate feature="bible">
      <BibleChapterReaderScreenContent />
    </FeatureGate>
  );
}

type Selection = { anchor: number; start: number; end: number };

/**
 * Where a verse roughly sits within the flowing chapter paragraph, as a
 * 0-1 fraction of total character count. Not pixel-exact - the reader
 * renders one continuous <Text> (see the render below), and on iOS a
 * nested inline Text span has no native view of its own to report a real
 * onLayout position from (it's flattened into the parent's attributed
 * string). Character-position is a good enough proxy for scroll purposes
 * without restructuring the reader into a Text-per-verse-per-row layout.
 */
function estimateVerseOffsetRatio(
  slots: BibleVerseSlot[],
  targetVerse: number,
): number | null {
  let totalChars = 0;
  let offsetChars = 0;
  let found = false;
  for (const slot of slots) {
    if (slot.verse === targetVerse) {
      offsetChars = totalChars;
      found = true;
    }
    totalChars += (slot.text?.length ?? 1) + 6; // + a rough allowance for the "  N " verse-number prefix
  }
  if (!found || totalChars === 0) return null;
  return offsetChars / totalChars;
}

/**
 * One verse inside the flowing paragraph. Memoised with stable callbacks so
 * selecting a verse re-renders only the spans whose selected state changed,
 * not the whole chapter (Psalm 119 has 176 of them).
 */
const VerseSpan = memo(function VerseSpan({
  slot,
  isSelected,
  fontSize,
  onPress,
  onLongPress,
}: {
  slot: BibleVerseSlot;
  isSelected: boolean;
  fontSize: number;
  onPress: (verse: number) => void;
  onLongPress: (verse: number) => void;
}) {
  const numberStyle = { fontSize: Math.round(fontSize * 0.6), fontWeight: "800" as const, color: COLORS.gold };
  if (slot.text === null) {
    // The translation legitimately has no text here (e.g. WEB's footnote-only
    // verses): show the number with a dash rather than hiding the gap or
    // borrowing another translation's text.
    return (
      <RNText
        accessible
        accessibilityLabel={`Verse ${slot.verse} is not included in this translation`}
      >
        <RNText style={numberStyle}>{`  ${slot.verse} `}</RNText>
        <RNText style={{ fontSize, color: COLORS.inkSoftest, fontWeight: "400" }}>{"— "}</RNText>
      </RNText>
    );
  }
  return (
    <RNText
      onPress={() => onPress(slot.verse)}
      onLongPress={() => onLongPress(slot.verse)}
      suppressHighlighting
      style={isSelected ? SELECTED_BACKGROUND : undefined}
      accessibilityState={{ selected: isSelected }}
    >
      <RNText style={numberStyle}>{`  ${slot.verse} `}</RNText>
      <RNText style={{ fontSize, color: COLORS.ink, fontWeight: "400" }}>{`${slot.text} `}</RNText>
    </RNText>
  );
});

function BibleChapterReaderScreenContent() {
  const {
    bookNumber: bookNumberParam,
    chapter: chapterParam,
    verse: verseParam,
  } = useLocalSearchParams<{
    bookNumber: string;
    chapter: string;
    verse?: string;
  }>();
  const bookNumber = Number(bookNumberParam);
  const chapter = Number(chapterParam);

  // Null only for the first few ms of a session while the stored choice is
  // read: nothing is rendered rather than flashing the wrong translation.
  const { version, setVersion } = useBibleVersion();
  const versionInfo = getBibleVersion(version);

  const book = useMemo(() => getBook(bookNumber), [bookNumber]);
  // Loads only this book of this translation (see bible-lookup.ts).
  const chapterData: BibleChapter | null = useMemo(
    () => (version ? getChapter(version, bookNumber, chapter) : null),
    [version, bookNumber, chapter],
  );
  const verses = chapterData?.verses ?? [];
  const previousRef = useMemo(
    () => getPreviousChapterRef(bookNumber, chapter),
    [bookNumber, chapter],
  );
  const nextRef = useMemo(
    () => getNextChapterRef(bookNumber, chapter),
    [bookNumber, chapter],
  );

  const { fontSize, increase, decrease, reset, canIncrease, canDecrease } =
    useReaderFontSize();
  const toast = useToast();
  const gridWidth = useBibleGridWidth(H_PAD);

  const [selection, setSelection] = useState<Selection | null>(null);
  const [fontSizePopupVisible, setFontSizePopupVisible] = useState(false);
  const [chapterPopupVisible, setChapterPopupVisible] = useState(false);
  const [versionPopupVisible, setVersionPopupVisible] = useState(false);

  // Selection resets whenever the chapter itself changes (navigating away
  // and back shouldn't leave a stale highlight from a different chapter).
  // A translation change keeps it (see handleSelectVersion).
  useEffect(() => {
    setSelection(null);
  }, [bookNumber, chapter]);

  // Deep-scroll target set by the Verse Selection screen (?verse=15) - "Read
  // Full Chapter" via the FAB there omits the param, so this stays null and
  // the reader opens at the top exactly as it always has. Re-armed whenever
  // a fresh verse param arrives (e.g. picking another verse while already
  // on this chapter) and cleared the moment its onLayout below fires, so it
  // only scrolls once per navigation, not on every re-render.
  const scrollRef = useRef<{
    scrollTo: (opts: { y: number; animated: boolean }) => void;
  } | null>(null);
  const [targetVerse, setTargetVerse] = useState<number | null>(
    verseParam ? Number(verseParam) : null,
  );
  useEffect(() => {
    setTargetVerse(verseParam ? Number(verseParam) : null);
  }, [bookNumber, chapter, verseParam]);

  // Reading position, kept across a translation change as a fraction of the
  // chapter's height (texts differ in length, so a raw offset would drift).
  const scrollY = useRef(0);
  const textHeight = useRef(0);
  const pendingScrollRatio = useRef<number | null>(null);

  const selectedVerses = useMemo(() => {
    if (!selection) return [];
    return verses.filter(
      (v) => v.verse >= selection.start && v.verse <= selection.end,
    );
  }, [selection, verses]);

  const handleVersePress = useCallback((verseNumber: number) => {
    setSelection((current) => {
      if (!current)
        return { anchor: verseNumber, start: verseNumber, end: verseNumber };
      if (current.start === current.end && current.anchor === verseNumber)
        return null; // toggle off a single-verse selection
      const lo = Math.min(current.anchor, verseNumber);
      const hi = Math.max(current.anchor, verseNumber);
      return { anchor: current.anchor, start: lo, end: hi };
    });
  }, []);

  async function saveToMarkedNote(targetVerses: BibleVerse[]) {
    if (!book || targetVerses.length === 0) return;
    // The note records the translation the text came from; switching later
    // doesn't touch what's already saved.
    const text = formatNoteAppendText(book, chapter, targetVerses, versionInfo.abbreviation);
    const result = await appendToMarkedNote(text);
    if (result) {
      // Stay on the reader - the user should keep reading, not get bounced to Notes.
      toast.success("Added to Bible Note");
      setSelection(null);
    } else {
      toast.info(
        "Choose a Bible Note first",
        "Open Notes and select the note where you want Bible verses saved.",
      );
    }
  }

  // Long-press needs the latest chapter/translation; routed through a ref so
  // the callback handed to every VerseSpan stays the same object.
  const longPressRef = useRef<(verseNumber: number) => void>(() => {});
  longPressRef.current = (verseNumber: number) => {
    const verse = verses.find((v) => v.verse === verseNumber);
    if (verse) saveToMarkedNote([verse]);
  };
  const handleVerseLongPress = useCallback((verseNumber: number) => longPressRef.current(verseNumber), []);

  function handleSelectVersion(nextVersion: BibleVersionId) {
    setVersionPopupVisible(false);
    if (nextVersion === version) return;
    pendingScrollRatio.current = textHeight.current > 0 ? scrollY.current / textHeight.current : null;
    // Keep the selection unless none of it exists in the new translation
    // (e.g. a verse WEB omits): then say so instead of quietly moving it.
    if (selection && book) {
      const next = getChapter(nextVersion, bookNumber, chapter).verses;
      const stillPresent = next.some((v) => v.verse >= selection.start && v.verse <= selection.end);
      if (!stillPresent) {
        setSelection(null);
        const label = selection.start === selection.end ? `${book.name} ${chapter}:${selection.start}` : `${book.name} ${chapter}:${selection.start}-${selection.end}`;
        toast.info(`${label} isn't in the ${getBibleVersion(nextVersion).abbreviation}`, "That translation leaves it out; your selection was cleared.");
      }
    }
    setVersion(nextVersion);
  }

  function shareChapterOrSelection() {
    if (!book) return;
    const text =
      selectedVerses.length > 0
        ? formatShareText(book, chapter, selectedVerses, versionInfo.abbreviation)
        : formatShareText(book, chapter, verses, versionInfo.abbreviation, { wholeChapter: true });
    Share.share({ message: text });
  }

  function goToPrevious() {
    if (!previousRef) return;
    router.replace(`/bible/${previousRef.book}/${previousRef.chapter}` as any);
  }
  function goToNext() {
    if (!nextRef) return;
    router.replace(`/bible/${nextRef.book}/${nextRef.chapter}` as any);
  }

  function handleTextLayout(height: number) {
    textHeight.current = height;
    if (pendingScrollRatio.current != null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, height * pendingScrollRatio.current), animated: false });
      pendingScrollRatio.current = null;
      return;
    }
    if (targetVerse == null || !version || !chapterData || !book) return;
    // The requested verse may not exist in this translation: go to the
    // nearest verse that does and say so, rather than labelling it as the
    // one that was asked for.
    const resolved = resolveVerse(version, bookNumber, chapter, targetVerse);
    setTargetVerse(null);
    if (!resolved) return;
    if (!resolved.exact) {
      toast.info(
        `${book.name} ${chapter}:${targetVerse} isn't in the ${versionInfo.abbreviation}`,
        `Showing verse ${resolved.verse}, the nearest one.`,
      );
    }
    const ratio = estimateVerseOffsetRatio(chapterData.slots, resolved.verse);
    if (ratio == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, height * ratio - 24), animated: false });
  }

  if (!book) {
    return (
      <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
        <ThemeHeader
          showBackArrow
          onBackPress={() => router.back()}
          title="Bible"
          titleAlignment="center"
        />
        <Stack
          flex={1}
          alignItems="center"
          justifyContent="center"
          paddingHorizontal={32}
        >
          <Text
            fontSize={14}
            color={COLORS.inkSoft}
            style={{ textAlign: "center" }}
          >
            That chapter couldn't be found.
          </Text>
        </Stack>
      </StyledPage>
    );
  }

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        showBackArrow
        shapeProps ={{ cycle: true, size : 48, borderRadius: 24, borderWidth: 1, borderColor: COLORS.chromeBorder }}
        marginHorizontal={16}
        onBackPress={() =>
          router.canGoBack()
            ? router.back()
            : router.push(`/bible/${bookNumber}/${chapter}/verses` as any)
        }
        title={book.name}
        titleAlignment="left"
        backgroundColor={COLORS.paper}
        rightIcon={
          <Stack
            horizontal
            justifyContent="center"
            alignItems="center"
            gap={6}
            paddingHorizontal={10}
            paddingVertical={5}
          >
            <StyledPressable
              onPress={() => setVersionPopupVisible(true)}
              disabled={!version}
              flexDirection="row"
              alignItems="center"
              gap={3}
              paddingHorizontal={10}
              paddingVertical={5}
              borderRadius={20}
              backgroundColor={COLORS.goldPale}
              accessibilityRole="button"
              accessibilityLabel={`Translation: ${versionInfo.name}. Change translation`}
            >
              <Text
                variant="overline"
                fontSize={11}
                fontWeight="800"
                color={COLORS.goldDeep}
              >
                {version ? versionInfo.abbreviation : " "}
              </Text>
              <Icon name="chevron-down" size={13} color={COLORS.goldDeep} />
            </StyledPressable>
            <StyledPressable onPress={() => router.push(`/notes` as any)}>
              <StyledShape
                cycle
                size={48}
                borderRadius={24}
                borderWidth={1}
                borderColor={COLORS.chromeBorder}
              >
                <Icon name={"book"} size={24} color={COLORS.chromeBorder} />
              </StyledShape>
            </StyledPressable>
          </Stack>
        }
      />
      <StyledSpacer marginVertical={8} />
      <Stack paddingHorizontal={H_PAD} paddingTop={2} paddingBottom={8}>
        <Text variant="header" fontSize={21} fontWeight="800" color={COLORS.ink}>
          Chapter {chapter}
        </Text>
      </Stack>

      <StyledScrollView
        ref={scrollRef}
        scrollEventThrottle={64}
        onScrollBeginDrag={() => {
          pendingScrollRatio.current = null;
        }}
        onScroll={(e: { nativeEvent: { contentOffset: { y: number } } }) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 24 }}
      >
        {/* Flowing paragraph, not one row per verse - reads like scripture, not a list. */}
        {chapterData ? (
          <RNText
            style={{ lineHeight: fontSize * 1.7 }}
            onLayout={(e) => handleTextLayout(e.nativeEvent.layout.height)}
          >
            {chapterData.slots.map((slot) => (
              <VerseSpan
                key={slot.verse}
                slot={slot}
                isSelected={
                  !!selection &&
                  slot.verse >= selection.start &&
                  slot.verse <= selection.end
                }
                fontSize={fontSize}
                onPress={handleVersePress}
                onLongPress={handleVerseLongPress}
              />
            ))}
          </RNText>
        ) : null}
      </StyledScrollView>

      <Stack paddingHorizontal={16} paddingBottom={16} paddingTop={8}>
        {selection && selectedVerses.length > 0 ? (
          <BibleVerseSelectionBar
            referenceLabel={`${formatVerseReference(book, chapter, selectedVerses)} (${versionInfo.abbreviation})`}
            onShare={shareChapterOrSelection}
            onAddToNote={() => saveToMarkedNote(selectedVerses)}
            onClear={() => setSelection(null)}
          />
        ) : (
          <BibleReaderToolbar
            chapterLabel={`${book.name} ${chapter}`}
            canGoPrevious={!!previousRef}
            canGoNext={!!nextRef}
            onPrevious={goToPrevious}
            onNext={goToNext}
            onOpenChapterSelector={() => setChapterPopupVisible(true)}
            onOpenFontSize={() => setFontSizePopupVisible(true)}
            onShare={shareChapterOrSelection}
          />
        )}
      </Stack>

      <ReaderFontSizePopup
        visible={fontSizePopupVisible}
        onClose={() => setFontSizePopupVisible(false)}
        fontSize={fontSize}
        canDecrease={canDecrease}
        canIncrease={canIncrease}
        onDecrease={decrease}
        onIncrease={increase}
        onReset={reset}
      />

      {version ? (
        <BibleVersionPopup
          visible={versionPopupVisible}
          onClose={() => setVersionPopupVisible(false)}
          selected={version}
          onSelect={handleSelectVersion}
        />
      ) : null}

      <Popup
        visible={chapterPopupVisible}
        onClose={() => setChapterPopupVisible(false)}
        title={`${book.name} · Jump to chapter`}
        showClose
        safeAreaBottom
      >
        <Stack padding={20}>
          <BibleChapterGrid
            chapterCount={book.chapterCount}
            activeChapter={chapter}
            tone={{ bg: COLORS.goldPale, fg: COLORS.goldDeep }}
            containerWidth={gridWidth - 16}
            onSelect={(newChapter) => {
              setChapterPopupVisible(false);
              router.replace(`/bible/${bookNumber}/${newChapter}` as any);
            }}
          />
        </Stack>
      </Popup>
    </StyledPage>
  );
}
