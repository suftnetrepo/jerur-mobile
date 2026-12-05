import { memo } from "react";
import { Feather as Icon } from "@expo/vector-icons";
import { Stack } from "fluent-styles";
import { Text } from "./text";
import { ScalePressable } from "./ScalePressable";
import { COLORS } from "../theme/colors";
import type { HymnSummary } from "../hymns/types";

/** Badge text size by id length, so "001", "21268" and "20014A" all fit the same badge height without truncating. */
function badgeFontSize(id: string): number {
  if (id.length <= 3) return 12.5;
  if (id.length <= 5) return 11.5;
  return 10.5;
}

/**
 * A compact row for one hymn — number badge, title, chevron.
 * Wrapped in React.memo since this renders inside a ~2,700-row FlatList: a
 * row should only re-render when its own hymn/tone/onPress actually
 * change, not whenever the list's search query state changes elsewhere.
 */
function HymnRowComponent({ hymn, tone, onPress }: { hymn: HymnSummary; tone: { bg: string; fg: string }; onPress: (id: string) => void }) {
  return (
    <ScalePressable onPress={() => onPress(hymn.id)} accessibilityRole="button" accessibilityLabel={`Hymn ${hymn.id}, ${hymn.title}`}>
      <Stack
        horizontal
        alignItems="center"
        justifyContent="space-between"
        backgroundColor={COLORS.white}
        borderRadius={8}
        paddingHorizontal={14}
        paddingVertical={12}
      >
        <Stack horizontal alignItems="center" gap={12} flex={1}>
          {/* Pill rather than a fixed circle: grows with longer numbers (5 digits, decimals, suffixes). */}
          <Stack
            minWidth={44}
            height={44}
            borderRadius={22}
            paddingHorizontal={8}
            backgroundColor={tone.bg}
            alignItems="center"
            justifyContent="center"
            flexShrink={0}
          >
            <Text fontSize={badgeFontSize(hymn.id)} fontWeight="800" color={tone.fg} numberOfLines={1}>
              {hymn.id}
            </Text>
          </Stack>
          <Stack flex={1}>
            <Text variant="label" fontWeight="700" fontSize={14.5} color={COLORS.ink}>
              {hymn.title}
            </Text>
          </Stack>
        </Stack>
        <Icon name="chevron-right" size={17} color={COLORS.inkSoft} style={{ marginLeft: 8 }} />
      </Stack>
    </ScalePressable>
  );
}

export const HymnRow = memo(HymnRowComponent);
