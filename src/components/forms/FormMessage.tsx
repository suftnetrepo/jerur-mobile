import { Feather as Icon } from "@expo/vector-icons";
import { Stack } from "fluent-styles";
import { Text } from "../text";
import { COLORS } from "../../theme/colors";

/** Validation or success notice. Place it directly above the submit button. */
export function FormMessage({ tone, children }: { tone: "error" | "success"; children: string }) {
  const error = tone === "error";
  const color = error ? COLORS.error : COLORS.sage;
  return (
    <Stack
      horizontal
      alignItems="flex-start"
      gap={10}
      backgroundColor={error ? COLORS.errorLight : COLORS.sageSoft}
      borderRadius={12}
      padding={14}
      accessibilityLiveRegion="polite"
    >
      <Icon name={error ? "alert-circle" : "check-circle"} size={18} color={color} />
      <Text flex={1} variant="label" fontSize={13.5} color={color} style={{ lineHeight: 19 }}>
        {children}
      </Text>
    </Stack>
  );
}
