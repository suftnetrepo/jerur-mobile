import { useContext, useRef, type ComponentProps, type Ref } from "react";
import type { TextStyle, ViewStyle } from "react-native";
import { StyledTextInput, type StyledTextInputProps } from "fluent-styles";
import { COLORS, FORM_FIELD_COLORS } from "../../theme/colors";
import { FormScrollContext } from "./keyboard";

export type FormInputHandle = NonNullable<ComponentProps<typeof StyledTextInput>["ref"]> extends Ref<infer H> ? H : never;

type FormInputProps = Omit<StyledTextInputProps, "style" | "minHeight" | "maxHeight"> & {
  ref?: Ref<FormInputHandle>;
  /** Multiline only: resting height of the text area. */
  minHeight?: number;
  /** Multiline only: height at which it scrolls instead of growing. `null` = never. */
  maxHeight?: number | null;
};

/**
 * The one text field used across the app: 51dp single-line height, 16dp
 * padding, theme colours for text/placeholder/focus, and it asks the
 * surrounding FormScrollView to keep it above the keyboard.
 *
 * `style` is deliberately not accepted: StyledTextInput spreads it over its
 * own style, which drops the padding, height and text colour. Use
 * `inputStyle` for adjustments.
 */
export function FormInput({
  multiline,
  variant = "outline",
  minHeight = 120,
  maxHeight = 220,
  inputStyle,
  inputWrapStyle,
  labelProps,
  helperProps,
  errorProps,
  onFocus,
  onBlur,
  onContentSizeChange,
  ...props
}: FormInputProps) {
  const reveal = useContext(FormScrollContext);
  const focused = useRef(false);

  // Read while rendering so the field follows the active theme.
  const text: TextStyle = {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 15,
    ...(multiline
      ? {
          paddingHorizontal: 16,
          paddingVertical: 16,
          minHeight,
          ...(maxHeight === null ? null : { maxHeight }),
          textAlignVertical: "top",
        }
      : null),
  };
  // A constant border width stops the field resizing when it gains focus.
  const wrap: ViewStyle | undefined = variant === "outline" ? { borderWidth: 1.5 } : undefined;
  const meta = { fontFamily: "PlusJakartaSans_400Regular", color: COLORS.inkSoft };

  return (
    <StyledTextInput
      colors={FORM_FIELD_COLORS}
      focusColor={COLORS.indigo}
      variant={variant}
      multiline={multiline}
      selectionColor={COLORS.gold}
      labelProps={{ fontFamily: "PlusJakartaSans_600SemiBold", ...labelProps }}
      helperProps={{ ...meta, ...helperProps }}
      errorProps={{ fontFamily: "PlusJakartaSans_500Medium", color: COLORS.error, ...errorProps }}
      inputStyle={{ ...text, ...inputStyle }}
      inputWrapStyle={{ ...wrap, ...inputWrapStyle }}
      onFocus={(event) => {
        focused.current = true;
        reveal?.();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focused.current = false;
        onBlur?.(event);
      }}
      onContentSizeChange={(event) => {
        // A growing text area must not slide under the keyboard.
        if (multiline && focused.current) reveal?.();
        onContentSizeChange?.(event);
      }}
      {...props}
    />
  );
}
