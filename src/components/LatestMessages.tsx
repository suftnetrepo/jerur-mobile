import { memo, useCallback, useMemo } from "react";
import { FlatList, Share, StyleSheet, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { Stack } from "fluent-styles";
import { Text } from "./text";
import { SermonCard } from "./SermonCard";
import { PillButton } from "./PillActionRow";
import { SermonCardSkeleton } from "./skeleton";
import { useFeatureFlags } from "../hooks/useFeatureFlags";
import { formatSermonShareText } from "../sermons/sermons";
import { COLORS } from "../theme/colors";
import { CARD_H_PAD } from "../theme/layout";
import type { LatestSermon } from "../api/types";

const CARD_GAP = 12;
/** How much of the next card shows, to signal that the row scrolls. */
const PEEK = 28;

const keyExtractor = (sermon: LatestSermon) => sermon.id;

const Message = memo(function Message({
  sermon,
  isLatest,
  width,
  churchName,
}: {
  sermon: LatestSermon;
  isLatest: boolean;
  width: number;
  churchName: string | undefined;
}) {
  return (
    // The gap is the card's own margin (not `gap` on the list), so every cell
    // is exactly one snap interval wide and getItemLayout below is exact.
    <View style={{ width, marginRight: CARD_GAP }}>
      <SermonCard sermon={sermon} isLatest={isLatest} />
      <Stack horizontal gap={10} marginTop={10}>
        <PillButton
          compact
          icon="file-text"
          label="Transcript"
          accessibilityLabel={`Transcript: ${sermon.title}`}
          onPress={() => router.push(`/sermon/${sermon.id}/transcript` as any)}
        />
        <PillButton
          compact
          icon="share-2"
          label="Share"
          accessibilityLabel={`Share: ${sermon.title}`}
          onPress={() => Share.share({ message: formatSermonShareText(sermon, churchName) })}
        />
      </Stack>
    </View>
  );
});

/**
 * Home's "Latest Messages": heading plus a snapping horizontal row of the
 * newest sermons. Shows nothing at all when the church has the sermons
 * feature off or, once loaded, has no sermon to show.
 */
export const LatestMessages = memo(function LatestMessages({
  sermons,
  isLoading,
  churchName,
}: {
  sermons: LatestSermon[] | undefined;
  isLoading: boolean;
  churchName: string | undefined;
}) {
  const { hasFeature } = useFeatureFlags();
  const { width: screenWidth } = useWindowDimensions();

  const count = sermons?.length ?? 0;
  // A lone card uses the full width: there is nothing to peek at.
  const cardWidth = screenWidth - CARD_H_PAD * 2 - (count > 1 ? PEEK : 0);

  const interval = cardWidth + CARD_GAP;
  // Known sizes let the list reach any card before it has been drawn.
  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: interval, offset: CARD_H_PAD + interval * index, index }),
    [interval],
  );

  // The row rests with a card at the left edge.
  const snapOffsets = useMemo(() => Array.from({ length: count }, (_, index) => interval * index), [count, interval]);

  const renderItem = useCallback(
    ({ item, index }: { item: LatestSermon; index: number }) => (
      <Message sermon={item} isLatest={index === 0} width={cardWidth} churchName={churchName} />
    ),
    [cardWidth, churchName],
  );

  if (!hasFeature("sermons")) return null;
  if (count === 0 && !isLoading) return null;

  return (
    <>
      <Stack paddingHorizontal={32} marginTop={16} marginBottom={8}>
        <Text variant="subtitle" fontWeight="400" color={COLORS.inkSoftest}>
          Latest Messages
        </Text>
      </Stack>
      {count === 0 ? (
        <SermonCardSkeleton />
      ) : (
        <FlatList
          horizontal
          data={sermons}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          snapToOffsets={snapOffsets}
          getItemLayout={getItemLayout}
          decelerationRate="fast"
          // Only what is visible (a card and the peek) loads with Home.
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          contentContainerStyle={styles.content}
        />
      )}
    </>
  );
});

const styles = StyleSheet.create({
  // Vertical padding keeps the card shadows from being clipped by the list.
  content: { paddingLeft: CARD_H_PAD, paddingRight: CARD_H_PAD - CARD_GAP, paddingVertical: 8 },
});
