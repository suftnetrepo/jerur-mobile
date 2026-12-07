import { Platform } from "react-native";
import { Feather as Icon } from "@expo/vector-icons";
import { StyledPage, StyledPressable, StyledScrollView, Stack } from "fluent-styles";
import { AppBackHeader } from "../../src/components/AppBackHeader";
import { Text } from "../../src/components/text";
import { useMobileTheme } from "../../src/theme/ThemeContext";
import { THEME_OPTIONS } from "../../src/theme/themes";

export default function AppearanceScreen() {
  const { colors: Colors, theme, setTheme } = useMobileTheme();

  return (
    <StyledPage
      showStatusBar
      statusBarStyle={theme === "dark" ? "light-content" : "dark-content"}
      statusBarBackgroundColor={Platform.OS === "android" ? Colors.paperSoft : undefined}
      flex={1}
      backgroundColor={Colors.paperSoft}
    >
      <AppBackHeader title="Appearance" backgroundColor={Colors.paperSoft} />
      <StyledScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 }}>
        <Text variant="overline" fontSize={10} fontWeight="800" letterSpacing={1.2} color={Colors.inkSoft} style={{ marginBottom: 10 }}>
          THEME
        </Text>
        <Stack gap={10} accessibilityRole="radiogroup">
          {THEME_OPTIONS.map(({ name, label, icon, description }) => {
            const selected = theme === name;
            return (
              <StyledPressable
                key={name}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${label}. ${description}`}
                onPress={() => setTheme(name)}
                padding={16}
                borderRadius={18}
                backgroundColor={selected ? Colors.goldSoft : Colors.white}
                style={{ borderWidth: 1.5, borderColor: selected ? Colors.gold : Colors.chromeBorder }}
              >
                <Stack horizontal alignItems="center" gap={12}>
                  <Stack
                    width={40}
                    height={40}
                    borderRadius={12}
                    alignItems="center"
                    justifyContent="center"
                    backgroundColor={selected ? Colors.goldPale : Colors.chrome}
                  >
                    <Icon name={icon} size={18} color={selected ? Colors.goldDeep : Colors.ink} />
                  </Stack>

                  <Stack flex={1} gap={4}>
                    <Text variant="label" fontSize={14.5} fontWeight="800" color={Colors.ink}>{label}</Text>
                    <Text fontSize={11} color={Colors.inkSoft}>{description}</Text>
                  </Stack>

                  <Stack
                    width={25}
                    height={25}
                    borderRadius={12.5}
                    alignItems="center"
                    justifyContent="center"
                    backgroundColor={selected ? Colors.indigo : "transparent"}
                    style={{ borderWidth: 1, borderColor: selected ? Colors.indigo : Colors.chromeBorder }}
                  >
                    {selected ? <Icon name="check" size={14} color={Colors.onPrimary} /> : null}
                  </Stack>
                </Stack>
              </StyledPressable>
            );
          })}
        </Stack>

        <Stack horizontal alignItems="flex-start" gap={8} marginTop={18} paddingHorizontal={3}>
          <Icon name="shield" size={13} color={Colors.inkSoft} style={{ marginTop: 2 }} />
          <Text flex={1} fontSize={10.5} color={Colors.inkSoft} style={{ lineHeight: 16 }}>
            Your choice is stored only on this device and never changes the experience for other members.
          </Text>
        </Stack>
      </StyledScrollView>
    </StyledPage>
  );
}
