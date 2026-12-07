import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform } from "react-native";
import { router } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledScrollView,
  StyledButton,
  Stack,
} from "fluent-styles";
import { Text } from "../../../src/components/text";
import { FeatureGate } from "../../../src/components/FeatureGate";
import { BottomTabBar } from "../../../src/components/BottomTabBar";
import { BibleBookRow } from "../../../src/components/BibleBookRow";
import { ReaderFontSizePopup } from "../../../src/components/ReaderFontSizePopup";
import { SpringChip } from "../../../src/components/SpringChip";
import { getBooks } from "../../../src/bible/bible-books";
import { ensureBibleVersionLoaded } from "../../../src/bible/version-preference";
import type { BibleBook } from "../../../src/bible/types";
import { useBookListFontSize } from "../../../src/bible/use-book-list-font-size";
import { COLORS, ICON_TONES, isDarkTheme } from "../../../src/theme/colors";
import { FormInput, KeyboardAwareView } from "../../../src/components/forms";

export default function BibleScreen() {
  return (
    <FeatureGate feature="bible">
      <BibleScreenContent />
    </FeatureGate>
  );
}

function BibleScreenContent() {
  const [query, setQuery] = useState("");
  const { fontSize, increase, decrease, reset, canIncrease, canDecrease } =
    useBookListFontSize();
  const [fontSizePopupVisible, setFontSizePopupVisible] = useState(false);
  const [activeTestament, setActiveTestament] = useState<"ALL" | "OT" | "NT">(
    "ALL",
  );

  // The catalogue is light metadata (names and chapter counts, no Scripture
  // text), so it renders straight away: the list below is virtualised and
  // only mounts the rows on screen, like the Hymns list.
  const books = getBooks();

  useEffect(() => {
    // Read the saved translation now (AsyncStorage only, no Bible text) so
    // the reader opens straight into it.
    ensureBibleVersionLoaded();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter((book) => book.name.toLowerCase().includes(q));
  }, [books, query]);

  // One flat list: a heading row per testament followed by its books.
  const rows = useMemo(() => {
    const out: BookListRow[] = [];
    const add = (testament: "OT" | "NT", title: string) => {
      const inSection = filtered.filter((book) => book.testament === testament);
      if (inSection.length === 0) return;
      out.push({ type: "heading", key: testament, title, first: out.length === 0 });
      for (const book of inSection) out.push({ type: "book", key: String(book.number), book });
    };
    if (activeTestament !== "NT") add("OT", "Old Testament");
    if (activeTestament !== "OT") add("NT", "New Testament");
    return out;
  }, [filtered, activeTestament]);
  const oldTestamentCount = useMemo(
    () => books.filter((book) => book.testament === "OT").length,
    [books],
  );
  const newTestamentCount = books.length - oldTestamentCount;

  const listRef = useRef<FlatList<BookListRow>>(null);

  function selectTestament(testament: "ALL" | "OT" | "NT") {
    setActiveTestament(testament);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  const renderRow = useCallback(
    ({ item }: { item: BookListRow }) =>
      item.type === "heading" ? (
        <Text
          variant="overline"
          fontSize={11}
          letterSpacing={1}
          color={COLORS.inkSoft}
          marginTop={item.first ? 0 : 13}
          marginBottom={10}
          paddingHorizontal={8}
        >
          {item.title}
        </Text>
      ) : (
        <Stack marginBottom={9}>
          <BibleBookRow
            book={item.book}
            tone={ICON_TONES[(item.book.number - 1) % ICON_TONES.length]}
            titleFontSize={fontSize}
            onPress={openBook}
          />
        </Stack>
      ),
    [fontSize],
  );

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        showBackArrow
        shapeProps={{
          cycle: true,
          size: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: COLORS.chromeBorder,
        }}
        title="Bible"
        titleAlignment="center"
        onBackPress={() => router.push("/")}
        backgroundColor={COLORS.paper}
        marginHorizontal={16}
        rightIcon={
          <StyledButton
            icon
            compact
            backgroundColor={COLORS.goldPale}
            onPress={() => setFontSizePopupVisible(true)}
            accessibilityLabel="Change book list text size"
          >
            <Icon name="type" size={18} color={COLORS.goldDeep} />
          </StyledButton>
        }
      />

      <Stack paddingHorizontal={24} marginTop={16} paddingBottom={16}>
        <FormInput
          variant="outline"
          placeholder="Search books..."
          leftIcon={<Icon name="search" size={15} color={COLORS.inkSoft} />}
          value={query}
          onChangeText={setQuery}
          clearable
          maxLength={30}
        />
      </Stack>
      <Stack height={48} marginBottom={10}>
        <StyledScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 20,
            gap: 10,
            alignItems: "center",
          }}
        >
          <SpringChip
            label="All"
            style={{ flex: 0, width: 88, height: 46 }}
            count={books.length}
            active={activeTestament === "ALL"}
            onPress={() => selectTestament("ALL")}
          />
          <SpringChip
            label="Old Testament"
            style={{ flex: 0, width: 144, height: 46 }}
            count={oldTestamentCount}
            active={activeTestament === "OT"}
            disabled={oldTestamentCount === 0}
            onPress={() => selectTestament("OT")}
          />
          <SpringChip
            label="New Testament"
            style={{ flex: 0, width: 148, height: 46 }}
            count={newTestamentCount}
            active={activeTestament === "NT"}
            disabled={newTestamentCount === 0}
            onPress={() => selectTestament("NT")}
          />
        </StyledScrollView>
      </Stack>

      <KeyboardAwareView>
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={renderRow}
          initialNumToRender={10}
          maxToRenderPerBatch={12}
          windowSize={9}
          removeClippedSubviews={Platform.OS === "android"}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
          ListEmptyComponent={
            <Text
              fontSize={14}
              color={COLORS.inkSoft}
              style={{ textAlign: "center", paddingVertical: 32 }}
            >
              No books match "{query}".
            </Text>
          }
        />
      </KeyboardAwareView>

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
      <BottomTabBar active="bible" />
    </StyledPage>
  );
}

type BookListRow =
  | { type: "heading"; key: string; title: string; first: boolean }
  | { type: "book"; key: string; book: BibleBook };

function openBook(bookNumber: number) {
  router.push(`/bible/${bookNumber}` as any);
}
