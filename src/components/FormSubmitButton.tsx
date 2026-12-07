import { StyledButton } from "fluent-styles";
import { COLORS, isDarkTheme } from "../theme/colors";

export function FormSubmitButton({
  label,
  loadingLabel,
  loading = false,
  onPress,
}: {
  label: string;
  loadingLabel: string;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <StyledButton
      block
      loading={loading}
      disabled={loading}
      backgroundColor={COLORS.gold}
      borderColor={COLORS.gold}
      onPress={onPress}
    >
      {/* Dark theme's gold and indigo are both teal: use the dark surface. */}
      <StyledButton.Text color={isDarkTheme ? COLORS.paper : COLORS.indigo} fontWeight="700">
        {loading ? loadingLabel : label}
      </StyledButton.Text>
    </StyledButton>
  );
}
