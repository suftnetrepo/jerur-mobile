import type { ComponentProps, ReactNode } from "react";
import { Dimensions, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Popup } from "fluent-styles";
import { FormScrollView, useKeyboardTop } from "./keyboard";

/** Handle, title, subtitle and the gap kept below the status bar. */
const SHEET_CHROME = 140;

/** Bottom-sheet form: lifts above the keyboard and scrolls when short of room. */
export function FormSheet({
  children,
  ...popup
}: Omit<ComponentProps<typeof Popup>, "children" | "style" | "safeAreaBottom"> & { children: ReactNode }) {
  const top = useKeyboardTop();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = top === null ? 0 : Math.max(0, Dimensions.get("screen").height - top);

  return (
    <Popup {...popup} safeAreaBottom={keyboard === 0} style={{ marginBottom: keyboard }}>
      <FormScrollView
        avoidKeyboard={false}
        bounces={false}
        containerStyle={{ flex: 0 }}
        style={{ flexGrow: 0, maxHeight: height - keyboard - insets.top - SHEET_CHROME }}
      >
        {children}
      </FormScrollView>
    </Popup>
  );
}
