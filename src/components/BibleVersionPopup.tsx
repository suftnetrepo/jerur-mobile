import { Popup, Stack, StyledPressable } from "fluent-styles";
import { Feather as Icon } from "@expo/vector-icons";
import { Text } from "./text";
import { COLORS } from "../theme/colors";
import { getBibleVersions } from "../bible/bible-books";
import type { BibleVersionId } from "../bible/types";

/**
 * Translation picker for the Bible reader, inside the existing fluent-styles
 * bottom-sheet Popup (same pattern as ReaderFontSizePopup). Purely
 * presentational: the caller owns the selected translation and closing.
 */
export function BibleVersionPopup({
  visible,
  onClose,
  selected,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  selected: BibleVersionId;
  onSelect: (version: BibleVersionId) => void;
}) {
  return (
    <Popup visible={visible} onClose={onClose} title="Bible Translation" showClose safeAreaBottom>
      <Stack paddingHorizontal={16} paddingVertical={12} gap={8} accessibilityRole="radiogroup">
        {getBibleVersions().map((version) => {
          const isSelected = version.id === selected;
          return (
            <StyledPressable
              key={version.id}
              onPress={() => onSelect(version.id)}
              flexDirection="row"
              alignItems="center"
              gap={14}
              paddingHorizontal={14}
              paddingVertical={12}
              borderRadius={14}
              backgroundColor={isSelected ? COLORS.goldPale : COLORS.white}
              style={{ borderWidth: 1, borderColor: isSelected ? COLORS.gold : COLORS.chromeBorder }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              accessibilityLabel={`${version.name} (${version.abbreviation})`}
            >
              <Stack
                width={52}
                paddingVertical={6}
                borderRadius={10}
                alignItems="center"
                backgroundColor={isSelected ? COLORS.gold : COLORS.chrome}
              >
                <Text variant="overline" fontSize={12} fontWeight="800" color={isSelected ? COLORS.onAccent : COLORS.ink}>
                  {version.abbreviation}
                </Text>
              </Stack>
              <Stack flex={1}>
                <Text fontSize={15} fontWeight={isSelected ? "700" : "500"} color={COLORS.ink}>
                  {version.name}
                </Text>
              </Stack>
              {isSelected ? <Icon name="check" size={20} color={COLORS.goldDeep} /> : null}
            </StyledPressable>
          );
        })}
        <Text fontSize={12} color={COLORS.inkSoft} style={{ textAlign: "center", marginTop: 6 }}>
          All four translations are in the public domain.
        </Text>
      </Stack>
    </Popup>
  );
}
