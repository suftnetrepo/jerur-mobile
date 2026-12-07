import { memo, useState } from "react";
import { Image, Linking, Share } from "react-native";
import { router } from "expo-router";
import { Feather as Icon } from "@expo/vector-icons";
import { Stack, StyledPressable } from "fluent-styles";
import { Text } from "./text";
import { PillButton } from "./PillActionRow";
import { extractYouTubeVideoId, getYouTubeThumbnailUrls } from "../lib/youtube";
import { getNotificationType } from "../config/notificationTypes";
import { formatSermonDate, formatSermonShareText } from "../sermons/sermons";
import { SHADOW_CARD } from "../theme/shadows";
import { COLORS } from "../theme/colors";
import { CARD_RADIUS } from "../theme/layout";
import type { LatestSermon } from "../api/types";

// Reuses the exact accent color already established for the "Sermon"
// notification type (src/config/notificationTypes.ts) rather than
// inventing a new one — same visual identity for "sermon" content
// wherever it shows up on Home.
const ACCENT_COLOR = getNotificationType("sermon").color;

/**
 * One sermon in Home's "Latest Messages" row. Tapping it opens
 * `youtubeUrl` via Linking — no in-app player, no WebView. Transcript and
 * Share sit below a divider, outside that touch area, and act on this sermon.
 * The card fills the row's height, with the actions at the bottom.
 */
export const SermonCard = memo(function SermonCard({
  sermon,
  isLatest,
  churchName,
}: {
  sermon: LatestSermon;
  isLatest: boolean;
  churchName: string | undefined;
}) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  const videoId = extractYouTubeVideoId(sermon.youtubeUrl);
  if (!videoId) return null;

  const thumbnailUrls = getYouTubeThumbnailUrls(videoId);
  if (!thumbnailUrls) return null;

  // Prefer the backend's already-derived maxresdefault; if it 404s (not
  // every video has one), swap to hqdefault, which YouTube always has.
  const thumbnailUri = thumbnailFailed ? thumbnailUrls.hq : sermon.thumbnail || thumbnailUrls.maxres;

  const dateLabel = formatSermonDate(sermon.preachedAt);
  const metaParts = [dateLabel, sermon.durationMinutes ? `${sermon.durationMinutes} min` : null].filter(
    (part): part is string => Boolean(part)
  );

  function handlePress() {
    Linking.openURL(sermon.youtubeUrl);
  }

  return (
    <Stack flexGrow={1} backgroundColor={COLORS.white} borderRadius={CARD_RADIUS} overflow="hidden" style={SHADOW_CARD}>
      <StyledPressable onPress={handlePress} accessibilityRole="button" accessibilityLabel={`Watch sermon: ${sermon.title}`} style={{ flexGrow: 1 }}>
        <Stack style={{ height: 190, overflow: "hidden" }}>
          <Image
            source={{ uri: thumbnailUri }}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
            onError={() => setThumbnailFailed(true)}
          />
          {/* Play badge, bottom-right corner of the thumbnail — style
              object, not flat props: see ChurchBanner.tsx/NotificationCard.tsx
              for why (`position: "absolute"` silently no-ops as a flat
              prop in this fluent-styles version). */}
          <Stack style={{ position: "absolute", bottom: 12, right: 12 }}>
            <Stack width={40} height={40} borderRadius={20} alignItems="center" justifyContent="center" backgroundColor="rgba(12,10,9,0.6)">
              <Icon name="play" size={17} color={COLORS.onPrimary} />
            </Stack>
          </Stack>
        </Stack>

        <Stack paddingHorizontal={18} paddingTop={16} paddingBottom={14} gap={8}>
          <Text variant="overline" fontSize={11} letterSpacing={0.8} color={ACCENT_COLOR}>
            {isLatest ? "Latest Sermon" : "Sermon"}
          </Text>
          <Text variant="title" fontSize={17} fontWeight="800" color={COLORS.ink} numberOfLines={2} style={{ lineHeight: 22 }}>
            {sermon.title}
          </Text>

          <Stack gap={2}>
            <Text variant="label" fontSize={13} color={COLORS.inkSoft} numberOfLines={1} style={{ lineHeight: 18 }}>
              {sermon.speakerName}
            </Text>
            <Text variant="bodySmall" color={COLORS.inkSoft} numberOfLines={1} style={{ lineHeight: 18 }}>
              {metaParts.join(" · ")}
            </Text>
          </Stack>

          {sermon.summary?.trim() ? (
            <Text variant="body" fontSize={13} color={COLORS.inkSoft} numberOfLines={2} style={{ lineHeight: 18 }}>
              {sermon.summary.trim()}
            </Text>
          ) : null}

          <Stack horizontal alignItems="center" gap={6} marginTop={4}>
            <Icon name="youtube" size={14} color={ACCENT_COLOR} />
            <Text variant="button" fontSize={13} color={ACCENT_COLOR}>
              Watch on YouTube
            </Text>
            <Icon name="arrow-right" size={13} color={ACCENT_COLOR} />
          </Stack>
        </Stack>
      </StyledPressable>

      <Stack paddingHorizontal={18} paddingBottom={16}>
        <Stack height={1} backgroundColor={COLORS.chromeBorder} marginBottom={14} />
        <Stack horizontal gap={10}>
          <PillButton
            compact
            accent={ACCENT_COLOR}
            icon="file-text"
            label="Transcript"
            accessibilityLabel={`Transcript: ${sermon.title}`}
            onPress={() => router.push(`/sermon/${sermon.id}/transcript` as any)}
          />
          <PillButton
            compact
            accent={ACCENT_COLOR}
            icon="share-2"
            label="Share"
            accessibilityLabel={`Share: ${sermon.title}`}
            onPress={() => Share.share({ message: formatSermonShareText(sermon, churchName) })}
          />
        </Stack>
      </Stack>
    </Stack>
  );
});
