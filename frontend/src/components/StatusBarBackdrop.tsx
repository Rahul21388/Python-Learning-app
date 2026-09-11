import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Android draws edge-to-edge with a transparent status bar, so a scrollable
// screen's top inset is only useful as initial content padding — once the
// user scrolls, later content passes directly under the (still transparent)
// status bar with nothing behind it. This renders a fixed, opaque strip the
// height of the status bar so scrolled content is hidden rather than
// showing through the clock/battery icons. Render it as the last sibling
// in a screen's root View, after the scrollable content.
export function StatusBarBackdrop({ color }: { color: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      style={[styles.bar, { height: insets.top, backgroundColor: color }]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
