import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { FlatList, Platform, TextInput } from "react-native";
import { router } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import {
  StyledPage,
  StyledPressable,
  Stack,
  StyledSpacer,
  StyledShape,
} from "fluent-styles";
import { Text } from "../../../src/components/text";
import { FeatureGate } from "../../../src/components/FeatureGate";
import { AppBackHeader } from "../../../src/components/AppBackHeader";
import { BottomTabBar } from "../../../src/components/BottomTabBar";
import { HymnRow } from "../../../src/components/HymnRow";
import { getHymnCount, getHymnPosition, getHymns, searchHymns } from "../../../src/hymns/hymns-lookup";
import { loadLibraryNoticeDismissed, saveLibraryNoticeDismissed } from "../../../src/hymns/library-notice-storage";
import { COLORS, ICON_TONES , isDarkTheme } from "../../../src/theme/colors";
import type { HymnSummary } from "../../../src/hymns/types";

/** "12345" -> "12,345" without relying on Intl being available in every JS engine. */
function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function openHymn(id: string) {
  router.push(`/hymns/${encodeURIComponent(id)}` as any);
}

/**
 * One-time, dismissible notice that the hymn library and its numbering
 * changed (existing hymn numbers now refer to different hymns). Hidden until
 * the stored dismissal has been read, so it never flashes for users who
 * already closed it.
 */
function LibraryUpdatedNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    loadLibraryNoticeDismissed().then((dismissed) => {
      if (active && !dismissed) setVisible(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  return (
    <Stack
      horizontal
      alignItems="flex-start"
      gap={10}
      marginTop={14}
      paddingHorizontal={14}
      paddingVertical={12}
      borderRadius={8}
      backgroundColor={COLORS.paperAlt}
      accessibilityRole="summary"
    >
      <Icon name="info" size={16} color={COLORS.goldDeep} style={{ marginTop: 1 }} />
      <Stack flex={1} gap={2}>
        <Text variant="label" fontSize={13.5} fontWeight="700" color={COLORS.ink}>
          The hymn library has been updated
        </Text>
        <Text variant="bodySmall" fontSize={12.5} color={COLORS.inkSoft} style={{ lineHeight: 18 }}>
          There are now {formatCount(getHymnCount())} hymns, and hymn numbers have changed. Search by title if a familiar number shows a different hymn.
        </Text>
      </Stack>
      <StyledPressable
        onPress={() => {
          setVisible(false);
          saveLibraryNoticeDismissed();
        }}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notice"
      >
        <Icon name="x" size={16} color={COLORS.inkSoft} />
      </StyledPressable>
    </Stack>
  );
}

export default function HymnsScreen() {
  return (
    <FeatureGate feature="hymns">
      <HymnsScreenContent />
    </FeatureGate>
  );
}

function HymnsScreenContent() {
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  // getHymns()/searchHymns() only ever return {id, title} from the
  // lightweight index - full lyrics are never pulled into this list (see
  // src/hymns/hymns-lookup.ts). The deferred query keeps typing responsive:
  // the TextInput updates immediately and the filter over the whole library follows.
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => {
    const trimmed = deferredQuery.trim();
    return trimmed ? searchHymns(trimmed) : getHymns();
  }, [deferredQuery]);
  const libraryEmpty = getHymnCount() === 0;

  const renderItem = useCallback(
    ({ item }: { item: HymnSummary }) => (
      <HymnRow
        hymn={item}
        // Position in the library, not Number(id): ids like "20014A" or "008.15" aren't plain integers.
        tone={ICON_TONES[Math.max(0, getHymnPosition(item.id)) % ICON_TONES.length]}
        onPress={openHymn}
      />
    ),
    [],
  );

  return (
    <StyledPage showStatusBar backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        showBackArrow
        shapeProps={{
          cycle: true,
          size: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: COLORS.chromeBorder,
        }}
        title="Hymns"
        titleAlignment="center"
        onBackPress={() => router.push("/")}
        backgroundColor={COLORS.paper}
        marginHorizontal={16}
        rightIcon ={<StyledShape size={48}></StyledShape>}
      />

      <Stack paddingHorizontal={24} paddingTop={4} paddingBottom={16}>
        <Text
          textAlign="center"
          fontSize={13.5}
          color={COLORS.inkSoft}
          style={{ marginBottom: 18, lineHeight: 20 }}
        >
          Songs of faith, worship and praise
        </Text>
        <Stack
          horizontal
          alignItems="center"
          backgroundColor={COLORS.paperAlt}
          borderRadius={8}
          style={{
            borderWidth: searchFocused ? 1.5 : 1,
            borderColor: searchFocused ? COLORS.indigo : COLORS.chromeBorder,
          }}
        >
          <Stack paddingHorizontal={4} marginLeft={4}>
            <Icon name="search" size={15} color={COLORS.inkSoft} />
          </Stack>
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search hymns..."
            placeholderTextColor={COLORS.inkSoftest}
            maxLength={40}
            style={{
              flex: 1,
              fontSize: 15,
              fontWeight: "400",
              color: COLORS.ink,
              paddingHorizontal: 12,
              paddingVertical: 11,
              minHeight: 48,
              height: 48,
              textAlignVertical: "center",
              includeFontPadding: false,
            }}
          />
          {query.length > 0 && (
            <StyledPressable
              onPress={() => setQuery("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear input"
              style={{ paddingHorizontal: 4, marginRight: 4 }}
            >
              <Stack
                width={19}
                height={19}
                borderRadius={9.5}
                alignItems="center"
                justifyContent="center"
                backgroundColor={COLORS.chrome}
              >
                <Text fontSize={9.75} fontWeight="700" color={COLORS.inkSoft}>
                  ✕
                </Text>
              </Stack>
            </StyledPressable>
          )}
        </Stack>

        {/* <StyledSpacer marginVertical={16} /> */}
        <Stack
          horizontal
          alignItems="center"
          gap={7}
          marginTop={14}
          alignSelf="flex-start"
          paddingHorizontal={12}
          paddingVertical={7}
          borderRadius={50}
          backgroundColor={COLORS.goldPale}
        >
          <Icon name="music" size={13} color={COLORS.goldDeep} />
          <Text variant="subLabel" fontSize={13} fontWeight="700" color={COLORS.goldDeep}>
            {deferredQuery.trim()
              ? `${formatCount(results.length)} hymn${results.length === 1 ? "" : "s"} found`
              : `${formatCount(results.length)} hymns`}
          </Text>
        </Stack>
        {!libraryEmpty && <LibraryUpdatedNotice />}
      </Stack>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 6,
          paddingBottom: 32,
          gap: 9,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={10}
        removeClippedSubviews
        ListEmptyComponent={
          <Stack alignItems="center" paddingVertical={48} gap={6}>
            <Text variant="subtitle" fontSize={15} fontWeight="700" color={COLORS.ink}>
              {libraryEmpty ? "Hymns aren't available" : "No hymns found"}
            </Text>
            <Text
              fontSize={13}
              color={COLORS.inkSoft}
              style={{ textAlign: "center" }}
            >
              {libraryEmpty
                ? "The hymn library isn't included in this build."
                : "Try searching by hymn title or number."}
            </Text>
          </Stack>
        }
      />
      <BottomTabBar active="hymns" />
    </StyledPage>
  );
}
