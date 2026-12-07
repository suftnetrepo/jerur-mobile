import { ScrollView } from "react-native";
import { Feather as Icon } from "@expo/vector-icons";
import { router } from "expo-router";
import { Stack, StyledPressable } from "fluent-styles";
import { Text } from "./text";
import { COLORS } from "../theme/colors";
import type { MobileFeature } from "../config/mobileFeatures";

export type PillAction = { key: string; label: string; icon: string; route: string };

export function buildHomeFeatureActions(features: MobileFeature[], flagsLoaded: boolean): PillAction[] {
  if (!flagsLoaded) return [];
  return features
    .filter((feature) => feature.id !== "contact-us" && feature.route)
    .map((feature) => ({ key: feature.id, label: feature.label, icon: feature.icon, route: feature.route! }));
}

export function PillActionRow({ actions }: { actions: PillAction[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
      {actions.map((action) => (
        <PillButton key={action.key} icon={action.icon} label={action.label} onPress={() => router.push(action.route as any)} />
      ))}
    </ScrollView>
  );
}

/**
 * The Home category pill. `compact` is the smaller one inside a sermon card,
 * where `accent` colours the icon and a stronger border separates it from
 * the card behind.
 */
export function PillButton({
  icon,
  label,
  onPress,
  compact = false,
  accent,
  accessibilityLabel,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  compact?: boolean;
  accent?: string;
  accessibilityLabel?: string;
}) {
  return (
    <StyledPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}>
      <Stack
        horizontal
        alignItems="center"
        gap={8}
        backgroundColor={COLORS.white}
        borderRadius={999}
        paddingHorizontal={compact ? 14 : 16}
        paddingVertical={compact ? 8 : 11}
        borderWidth={1}
        borderColor={accent ? COLORS.chromeBorder : COLORS.paperAlt}
      >
        <Icon name={icon as any} size={compact ? 14 : 15} color={accent ?? COLORS.ink} />
        <Text variant="button" fontSize={compact ? 12.5 : 13} color={COLORS.ink}>
          {label}
        </Text>
      </Stack>
    </StyledPressable>
  );
}
