import { ThemeHeader } from "@/src/components/ThemeHeader";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform, Share, StyleSheet, Text as RNText, type ViewToken } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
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
const SELECTED_BACKGROUND = { backgroundColor: "rgba(217,164,65,0.24)" } as const;

export default function BibleChapterReaderScreen() {
  return (
    <FeatureGate feature="bible">
      <BibleChapterReaderScreenContent />
    </FeatureGate>
  );
}

type Selection = { anchor: number; start: number; end: number };

/**
 * One verse as its own text block, numbered, the way the KJV is
 * traditionally set. Each verse lays out independently: a chapter the size
 * of Psalm 119 (176 verses) no longer has to be measured as one enormous
 * paragraph, and selecting a verse re-renders and re-lays out only the
 * verses whose selected state changed, never the whole chapter. Memoised
 * with stable callbacks for the same reason.
 */
const VerseBlock = memo(function VerseBlock({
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
  const lineHeight = Math.round(fontSize * 1.7);
  const numberStyle = { fontSize: Math.round(fontSize * 0.6), fontWeight: "800" as const, color: COLORS.gold };
  if (slot.text === null) {
    // The translation legitimately has no text here (e.g. WEB's footnote-only
    // verses): show the number with a dash rather than hiding the gap or
    // borrowing another translation's text.
    return (
      <RNText
        style={[styles.verse, { lineHeight }]}
        accessible
        accessibilityLabel={`Verse ${slot.verse} is not included in this translation`}
      >
        <RNText style={numberStyle}>{`${slot.verse}  `}</RNText>
        <RNText style={{ fontSize, color: COLORS.inkSoftest, fontWeight: "400" }}>—</RNText>
      </RNText>
    );
  }
  return (
    <RNText
      onPress={() => onPress(slot.verse)}
      onLongPress={() => onLongPress(slot.verse)}
      suppressHighlighting
      style={[styles.verse, { lineHeight }, isSelected ? styles.selected : null]}
      accessibilityState={{ selected: isSelected }}
    >
      <RNText style={numberStyle}>{`${slot.verse}  `}</RNText>
      <RNText style={{ fontSize, color: COLORS.ink, fontWeight: "400" }}>{slot.text}</RNText>
    </RNText>
  );
});

const verseKey = (slot: BibleVerseSlot) => String(slot.verse);
const VIEWABILITY = { itemVisiblePercentThreshold: 30 };

const styles = StyleSheet.create({
  verse: { marginBottom: 6, paddingHorizontal: 4, borderRadius: 6 },
  selected: SELECTED_BACKGROUND,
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

  // Stable, so the chapter popup's grid doesn't re-render while verses are selected.
  const jumpToChapter = useCallback(
    (newChapter: number) => {
      setChapterPopupVisible(false);
      router.replace(`/bible/${bookNumber}/${newChapter}` as any);
    },
    [bookNumber],
  );
  const chapterGridTone = useMemo(() => ({ bg: COLORS.goldPale, fg: COLORS.goldDeep }), []);

  // Selection resets whenever the chapter itself changes (navigating away
  // and back shouldn't leave a stale highlight from a different chapter).
  // A translation change keeps it (see handleSelectVersion).
  useEffect(() => {
    setSelection(null);
  }, [bookNumber, chapter]);

  // Deep-scroll target set by the Verse Selection screen (?verse=15) - "Read
  // Full Chapter" via the FAB there omits the param, so this stays null and
  // the reader opens at the top exactly as it always has. Re-armed whenever
  // a fresh verse param arrives and cleared once the list has scrolled to
  // it, so it only scrolls once per navigation, not on every re-render.
  const listRef = useRef<FlatList<BibleVerseSlot>>(null);
  const [targetVerse, setTargetVerse] = useState<number | null>(
    verseParam ? Number(verseParam) : null,
  );
  useEffect(() => {
    setTargetVerse(verseParam ? Number(verseParam) : null);
  }, [bookNumber, chapter, verseParam]);

  // Reading position, kept across a translation change as the verse at the
  // top of the screen (texts differ in length, so a pixel offset would drift).
  const topVerse = useRef<number | null>(null);
  const pendingTopVerse = useRef<number | null>(null);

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
  // the callback handed to every VerseBlock stays the same object.
  const longPressRef = useRef<(verseNumber: number) => void>(() => {});
  longPressRef.current = (verseNumber: number) => {
    const verse = verses.find((v) => v.verse === verseNumber);
    if (verse) saveToMarkedNote([verse]);
  };
  const handleVerseLongPress = useCallback((verseNumber: number) => longPressRef.current(verseNumber), []);

  function handleSelectVersion(nextVersion: BibleVersionId) {
    setVersionPopupVisible(false);
    if (nextVersion === version) return;
    pendingTopVerse.current = topVerse.current;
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

  // The requested verse may not exist in this translation: open at the
  // nearest verse that does and say so, rather than labelling it as the one
  // that was asked for.
  const resolvedTarget = useMemo(
    () => (targetVerse != null && version && chapterData ? resolveVerse(version, bookNumber, chapter, targetVerse) : null),
    [targetVerse, version, chapterData, bookNumber, chapter],
  );

  // When the reader opens at a verse, the first render reaches down to it,
  // so the list can scroll straight there; otherwise only a screenful of
  // verses is mounted up front.
  const targetIndex = useMemo(
    () => (resolvedTarget && chapterData ? chapterData.slots.findIndex((slot) => slot.verse >= resolvedTarget.verse) : -1),
    [resolvedTarget, chapterData],
  );
  const scrollRetries = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  const scrollToVerse = useCallback(
    (verse: number) => {
      const slots = chapterData?.slots ?? [];
      const index = slots.findIndex((slot) => slot.verse >= verse);
      scrollRetries.current = 0;
      if (index <= 0) {
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
        return;
      }
      listRef.current?.scrollToIndex({ index, animated: false, viewOffset: 12 });
      // Rows above the verse can still be finishing layout on the first
      // pass; scrolling again a moment later lands exactly on it.
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(
        () => listRef.current?.scrollToIndex({ index, animated: false, viewOffset: 12 }),
        250,
      );
    },
    [chapterData],
  );

  // The verse isn't measured yet (its row hasn't been laid out): move
  // towards its estimated position and try again once rows have rendered.
  const handleScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      if (scrollRetries.current++ >= 20) return;
      listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
      setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: false, viewOffset: 12 }), 100);
    },
    [],
  );

  useEffect(() => {
    if (!resolvedTarget || targetVerse == null || !book) return; // once per target
    setTargetVerse(null);
    if (!resolvedTarget.exact) {
      toast.info(
        `${book.name} ${chapter}:${targetVerse} isn't in the ${versionInfo.abbreviation}`,
        `Showing verse ${resolvedTarget.verse}, the nearest one.`,
      );
    }
    requestAnimationFrame(() => scrollToVerse(resolvedTarget.verse));
  }, [resolvedTarget, targetVerse, book, chapter, toast, versionInfo.abbreviation, scrollToVerse]);

  // After a translation change, return to the verse that was at the top.
  useEffect(() => {
    const verse = pendingTopVerse.current;
    if (verse == null || !chapterData) return;
    pendingTopVerse.current = null;
    requestAnimationFrame(() => scrollToVerse(verse));
  }, [chapterData, scrollToVerse]);

  // Must keep the same identity for the life of the list.
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<BibleVerseSlot>[] }) => {
      topVerse.current = viewableItems.length > 0 ? viewableItems[0].item.verse : null;
    },
    [],
  );

  const renderVerse = useCallback(
    ({ item }: { item: BibleVerseSlot }) => (
      <VerseBlock
        slot={item}
        isSelected={!!selection && item.verse >= selection.start && item.verse <= selection.end}
        fontSize={fontSize}
        onPress={handleVersePress}
        onLongPress={handleVerseLongPress}
      />
    ),
    [selection, fontSize, handleVersePress, handleVerseLongPress],
  );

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

      {/* Virtualised: only the verses on and near the screen are mounted,
          so a long chapter (Psalm 119: 176 verses) opens as fast as a short one. */}
      {chapterData ? (
        <FlatList
          ref={listRef}
          data={chapterData.slots}
          keyExtractor={verseKey}
          renderItem={renderVerse}
          extraData={renderVerse}
          initialNumToRender={Math.max(12, targetIndex + 8)}
          maxToRenderPerBatch={12}
          windowSize={11}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={VIEWABILITY}
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 24 }}
          style={{ flex: 1 }}
        />
      ) : (
        <Stack flex={1} />
      )}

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
            tone={chapterGridTone}
            containerWidth={gridWidth - 16}
            onSelect={jumpToChapter}
          />
        </Stack>
      </Popup>
    </StyledPage>
  );
}
