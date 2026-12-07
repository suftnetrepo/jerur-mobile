import { ThemeHeader } from "@/src/components/ThemeHeader";
import { useMemo, useState } from "react";
import { Platform, Share, Text as RNText } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { StyledPage, StyledScrollView, Stack, StyledShape } from "fluent-styles";
import { Text } from "../../../src/components/text";
import { FeatureGate } from "../../../src/components/FeatureGate";
import { HymnReaderToolbar } from "../../../src/components/HymnReaderToolbar";
import { ReaderFontSizePopup } from "../../../src/components/ReaderFontSizePopup";
import {
  getHymnById,
  getPreviousHymn,
  getNextHymn,
} from "../../../src/hymns/hymns-lookup";
import { formatCreditLines, formatNotationParts, formatVersionLines, getHymnAttribution } from "../../../src/hymns/attribution";
import { formatHymnShareText } from "../../../src/hymns/share-text";
import { useReaderFontSize } from "../../../src/hymns/use-reader-font-size";
import { COLORS , isDarkTheme } from "../../../src/theme/colors";
import type { Hymn, HymnBlock } from "../../../src/hymns/types";

const H_PAD = 24;

export default function HymnReaderScreen() {
  return (
    <FeatureGate feature="hymns">
      <HymnReaderScreenContent />
    </FeatureGate>
  );
}

function HymnReaderScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const idParam = Array.isArray(id) ? id[0] : id;

  // Loads only this hymn's JSON (see src/hymns/data/loaders.ts). Unknown or
  // malformed ids resolve to undefined and show the not-found state below.
  const hymn = useMemo(() => getHymnById(idParam), [idParam]);
  const previousHymn = useMemo(() => (hymn ? getPreviousHymn(hymn.id) : undefined), [hymn]);
  const nextHymn = useMemo(() => (hymn ? getNextHymn(hymn.id) : undefined), [hymn]);

  const { fontSize, increase, decrease, reset, canIncrease, canDecrease } =
    useReaderFontSize();
  const [fontSizePopupVisible, setFontSizePopupVisible] = useState(false);

  function goToPrevious() {
    if (previousHymn) router.replace(`/hymns/${encodeURIComponent(previousHymn.id)}` as any);
  }
  function goToNext() {
    if (nextHymn) router.replace(`/hymns/${encodeURIComponent(nextHymn.id)}` as any);
  }
  function share() {
    if (!hymn) return;
    Share.share({ message: formatHymnShareText(hymn) });
  }

  if (!hymn) {
    return (
      <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
        <ThemeHeader
          showBackArrow
          onBackPress={() => (router.canGoBack() ? router.back() : router.replace("/hymns" as any))}
          title="Hymns"
          titleAlignment="center"
             rightIcon ={<StyledShape size={48}></StyledShape>}
        />
        <Stack
          flex={1}
          alignItems="center"
          justifyContent="center"
          paddingHorizontal={32}
          gap={6}
        >
          <Text variant="subtitle" fontSize={15} fontWeight="700" color={COLORS.ink} style={{ textAlign: "center" }}>
            That hymn couldn't be found.
          </Text>
          <Text
            fontSize={13}
            color={COLORS.inkSoft}
            style={{ textAlign: "center" }}
          >
            Hymn numbers have changed. Try searching the hymn list by title.
          </Text>
        </Stack>
      </StyledPage>
    );
  }

  const notationParts = formatNotationParts(hymn.notation);

  return (
    <StyledPage showStatusBar flex={1} backgroundColor={COLORS.paper} statusBarStyle={isDarkTheme ? "light-content" : "dark-content"} statusBarBackgroundColor={Platform.OS === "android" ? COLORS.paper : undefined}>
      <ThemeHeader
        shapeProps={{
          cycle: true,
          size: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: COLORS.chromeBorder,
        }}
        marginHorizontal={16}
        title={`HYMN ${hymn.id}`}
        titleAlignment="center"
        showBackArrow
        onBackPress={() => router.back()}
        backgroundColor={COLORS.paper}
            rightIcon ={<StyledShape size={48}></StyledShape>}
      />

      <Stack paddingHorizontal={H_PAD} marginTop={8} paddingBottom={10} gap={4}>
        <Text
          variant="header"
          fontWeight="800"
          color={COLORS.ink}
          style={{ lineHeight: 30 }}
          accessibilityRole="header"
        >
          {hymn.title}
        </Text>
        {notationParts.length > 0 && (
          <Text variant="subLabel" fontSize={12.5} color={COLORS.inkSoft} accessibilityLabel={`Notation: ${notationParts.join(", ")}`}>
            {notationParts.join("  ·  ")}
          </Text>
        )}
      </Stack>

      <StyledScrollView
      showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 6, paddingBottom: 28 }}
      >
        {hymn.blocks.map((block, index) => (
          <HymnBlockView key={`${index}-${block.label}`} block={block} fontSize={fontSize} />
        ))}
        <HymnAttributionFooter hymn={hymn} />
      </StyledScrollView>

      <Stack paddingHorizontal={16} paddingBottom={16} paddingTop={8}>
        <HymnReaderToolbar
          canGoPrevious={!!previousHymn}
          canGoNext={!!nextHymn}
          onPrevious={goToPrevious}
          onNext={goToNext}
          onOpenFontSize={() => setFontSizePopupVisible(true)}
          onShare={share}
        />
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
    </StyledPage>
  );
}

/**
 * One stanza (label + verbatim lyric) or performance note. Labels scale with
 * the reader font size so the hierarchy holds at every size; choruses get a
 * subtle gold rule so they're easy to find when singing.
 */
function HymnBlockView({ block, fontSize }: { block: HymnBlock; fontSize: number }) {
  const spacing = Math.round(fontSize * 1.15);

  if (block.type === "note") {
    return (
      <Stack marginBottom={spacing}>
        <RNText style={{ fontSize: Math.round(fontSize * 0.8), fontStyle: "italic", color: COLORS.inkSoft }}>
          ({block.label})
        </RNText>
      </Stack>
    );
  }

  const isChorus = block.kind === "chorus";
  return (
    <Stack
      marginBottom={spacing}
      paddingLeft={isChorus ? 14 : 0}
      style={isChorus ? { borderLeftWidth: 3, borderLeftColor: COLORS.gold } : undefined}
    >
      <Text
        variant="overline"
        fontSize={Math.max(11, Math.round(fontSize * 0.62))}
        color={COLORS.goldDeep}
        style={{ marginBottom: 6, letterSpacing: 0.6 }}
        accessibilityRole="header"
      >
        {block.label.toUpperCase()}
      </Text>
      {/* Verbatim source text: punctuation, internal spacing and line breaks untouched. */}
      <RNText style={{ fontSize, lineHeight: Math.round(fontSize * 1.6), color: COLORS.ink }} selectable>
        {block.text}
      </RNText>
    </Stack>
  );
}

/** Discreet attribution: credits, scripture references, copyright statement and disclaimers, exactly as recorded in the source. */
function HymnAttributionFooter({ hymn }: { hymn: Hymn }) {
  const attribution = getHymnAttribution(hymn);
  const creditLines = formatCreditLines(attribution);
  const lines: { key: string; text: string }[] = [
    ...creditLines.map((text, i) => ({ key: `credit-${i}`, text })),
    ...(attribution.scriptures.length ? [{ key: "scripture", text: `Scripture: ${attribution.scriptures.join("; ")}` }] : []),
    ...attribution.copyright.map((text, i) => ({ key: `copyright-${i}`, text })),
    ...attribution.disclaimers.map((text, i) => ({ key: `disclaimer-${i}`, text })),
    ...formatVersionLines(hymn).map((text, i) => ({ key: `version-${i}`, text })),
  ];
  if (lines.length === 0) return null;

  return (
    <Stack marginTop={8} paddingTop={14} gap={4} style={{ borderTopWidth: 1, borderTopColor: COLORS.chromeBorder }}>
      {lines.map((line) => (
        <Text key={line.key} variant="caption" fontSize={12} color={COLORS.inkSoft} style={{ lineHeight: 17 }}>
          {line.text}
        </Text>
      ))}
    </Stack>
  );
}
