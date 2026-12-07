import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useCallback, useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledShape,
  Stack,
} from "fluent-styles";
import { Text } from "../../../src/components/text";
import { FeatureGate } from "../../../src/components/FeatureGate";
import {
  BibleNumberGridList,
  useBibleGridWidth,
} from "../../../src/components/BibleChapterGrid";
import { getBook } from "../../../src/bible/bible-books";
import { Platform } from "react-native";
import { COLORS, ICON_TONES , isDarkTheme } from "../../../src/theme/colors";
import { SHADOW_CARD } from "../../../src/theme/shadows";

const H_PAD = 24;

export default function BibleBookScreen() {
  return (
    <FeatureGate feature="bible">
      <BibleBookScreenContent />
    </FeatureGate>
  );
}

function BibleBookScreenContent() {
  const { bookNumber: bookNumberParam } = useLocalSearchParams<{
    bookNumber: string;
  }>();
  const bookNumber = Number(bookNumberParam);
  const book = useMemo(() => getBook(bookNumber), [bookNumber]);
  const gridWidth = useBibleGridWidth(H_PAD);
  const openChapter = useCallback(
    (chapter: number) => router.push(`/bible/${bookNumber}/${chapter}/verses` as any),
    [bookNumber],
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
            That book couldn't be found.
          </Text>
        </Stack>
      </StyledPage>
    );
  }

  const tone = ICON_TONES[(book.number - 1) % ICON_TONES.length];

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        marginHorizontal={16}
        showBackArrow
         shapeProps ={{ cycle: true, size : 48, borderRadius: 24, borderWidth: 1, borderColor: COLORS.chromeBorder }}
   
        onBackPress={() => router.back()}
        title={book.name}
        titleAlignment="left"
        backgroundColor={COLORS.paper}
      />
      <BibleNumberGridList
        count={book.chapterCount}
        tone={tone}
        containerWidth={gridWidth}
        onSelect={openChapter}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 12, paddingBottom: 32 }}
      />
    </StyledPage>
  );
}
