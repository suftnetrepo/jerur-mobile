import { memo, useState } from "react";
import { Image, Linking } from "react-native";
import { Feather as Icon } from "@expo/vector-icons";
import { Stack, StyledPressable } from "fluent-styles";
import { Text } from "./text";
import { extractYouTubeVideoId, getYouTubeThumbnailUrls } from "../lib/youtube";
import { getNotificationType } from "../config/notificationTypes";
import { formatSermonDate } from "../sermons/sermons";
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
 * `youtubeUrl` via Linking — no in-app player, no WebView. Every text slot
 * keeps its height even when empty, so all cards are the same size.
 */
export const SermonCard = memo(function SermonCard({ sermon, isLatest }: { sermon: LatestSermon; isLatest: boolean }) {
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
    <StyledPressable onPress={handlePress} accessibilityRole="button" accessibilityLabel={`Watch sermon: ${sermon.title}`} style={{ flexGrow: 1 }}>
      <Stack flexGrow={1} backgroundColor={COLORS.white} borderRadius={CARD_RADIUS} overflow="hidden" style={SHADOW_CARD}>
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

        <Stack padding={18} gap={8}>
          <Text variant="overline" fontSize={11} letterSpacing={0.8} color={ACCENT_COLOR}>
            {isLatest ? "Latest Sermon" : "Sermon"}
          </Text>
          <Text variant="title" fontSize={17} fontWeight="800" color={COLORS.ink} numberOfLines={2} style={{ lineHeight: 22, minHeight: 44 }}>
            {sermon.title}
          </Text>

          <Stack gap={2}>
            <Text variant="label" fontSize={13} color={COLORS.inkSoft} numberOfLines={1} style={{ lineHeight: 18, minHeight: 18 }}>
              {sermon.speakerName}
            </Text>
            <Text variant="bodySmall" color={COLORS.inkSoft} numberOfLines={1} style={{ lineHeight: 18, minHeight: 18 }}>
              {metaParts.join(" · ")}
            </Text>
          </Stack>

          <Text variant="body" fontSize={13} color={COLORS.inkSoft} numberOfLines={2} style={{ lineHeight: 18, minHeight: 36 }}>
            {sermon.summary?.trim()}
          </Text>

          <Stack horizontal alignItems="center" gap={6} marginTop={4}>
            <Icon name="youtube" size={14} color={ACCENT_COLOR} />
            <Text variant="button" fontSize={13} color={ACCENT_COLOR}>
              Watch on YouTube
            </Text>
            <Icon name="arrow-right" size={13} color={ACCENT_COLOR} />
          </Stack>
        </Stack>
      </Stack>
    </StyledPressable>
  );
});
