import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/*
 * Why not `adjustResize` / KeyboardAvoidingView: the app draws edge-to-edge,
 * so Android no longer shrinks the window for the keyboard, and
 * KeyboardAvoidingView's offsets differ per screen. These measure how much of
 * the container the keyboard really covers, which works on both platforms,
 * above a tab bar, and is zero if the window did resize.
 */

/** Screen y of the top of the open keyboard, or null when it is closed. */
export function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(() => Keyboard.metrics()?.screenY ?? null);

  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillChangeFrame" : "keyboardDidShow", (event) => {
      Keyboard.scheduleLayoutAnimation(event);
      setTop(event.endCoordinates.height > 0 ? event.endCoordinates.screenY : null);
    });
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", (event) => {
      if (ios) Keyboard.scheduleLayoutAnimation(event);
      setTop(null);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return top;
}

function useKeyboardOverlap(enabled: boolean) {
  const frame = useRef<View>(null);
  const top = useKeyboardTop();
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    if (!enabled || top === null) {
      setOverlap(0);
      return;
    }
    frame.current?.measureInWindow((_x, y, _width, height) => {
      setOverlap(Math.max(0, Math.round(y + height - top)));
    });
  }, [enabled, top]);

  useEffect(measure, [measure]);

  return { frame, top, overlap, measure };
}

/** Keeps its content (a list, an editor) above the keyboard. */
export function KeyboardAwareView({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { frame, overlap, measure } = useKeyboardOverlap(true);
  return (
    <View ref={frame} collapsable={false} onLayout={measure} style={[{ flex: 1 }, style, { paddingBottom: overlap }]}>
      {children}
    </View>
  );
}

/** Lets a FormInput ask to be scrolled into view. */
export const FormScrollContext = createContext<(() => void) | null>(null);

const LABEL_ROOM = 36;
const GAP_ABOVE_KEYBOARD = 24;

/**
 * Scroll view for any screen with inputs: stays above the keyboard, scrolls
 * the focused field into view, and keeps the keyboard open while the member
 * scrolls or moves between fields.
 */
export function FormScrollView({
  children,
  containerStyle,
  avoidKeyboard = true,
  onScroll,
  ref,
  ...props
}: ScrollViewProps & {
  containerStyle?: StyleProp<ViewStyle>;
  /** False inside a container that already moves above the keyboard. */
  avoidKeyboard?: boolean;
  ref?: React.Ref<ScrollView>;
}) {
  const { frame, top, overlap, measure } = useKeyboardOverlap(avoidKeyboard);
  const scroll = useRef<ScrollView | null>(null);
  const offset = useRef(0);
  const keyboardTop = useRef(top);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  keyboardTop.current = top;

  const scrollToFocused = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const keyboard = keyboardTop.current;
    if (!input || keyboard === null) return;
    frame.current?.measureInWindow((_fx, frameY, _fw, frameHeight) => {
      input.measureInWindow((_x, y, _width, height) => {
        const visibleTop = frameY + LABEL_ROOM;
        const visibleBottom = Math.min(frameY + frameHeight, keyboard) - GAP_ABOVE_KEYBOARD;
        let delta = Math.max(0, y + height - visibleBottom);
        // Never push the field's top (and label) out of sight.
        if (y - delta < visibleTop) delta = y - visibleTop;
        if (Math.abs(delta) > 1) {
          scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
        }
      });
    });
  }, [frame]);

  const reveal = useCallback(() => {
    timers.current.forEach(clearTimeout);
    // Once the new layout is in, and again after the keyboard has settled:
    // iOS adds the number pad's "Done" bar late. The second pass is a no-op
    // when the field is already clear.
    timers.current = [80, 450].map((delay) => setTimeout(scrollToFocused, delay));
  }, [scrollToFocused]);

  useEffect(() => {
    if (top !== null) reveal();
  }, [top, overlap, reveal]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return (
    <FormScrollContext.Provider value={reveal}>
      <View
        ref={frame}
        collapsable={false}
        onLayout={measure}
        style={[{ flex: 1 }, containerStyle, { paddingBottom: overlap }]}
      >
        <ScrollView
          ref={(node) => {
            scroll.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
          scrollEventThrottle={16}
          onScroll={(event) => {
            offset.current = event.nativeEvent.contentOffset.y;
            onScroll?.(event);
          }}
          {...props}
        >
          {children}
        </ScrollView>
      </View>
    </FormScrollContext.Provider>
  );
}
