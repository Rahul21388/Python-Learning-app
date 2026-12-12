// Shared building blocks for the Learn-series look (same shapes as Learn
// English): themed text variants, pill buttons, bordered cards, icon bubbles
// and the streak pill. Colours come from the app's own palette, so Learn
// Python keeps its blue accent.
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from "react-native";

import { ColorScheme, fonts, radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";

type Variant =
  | "display"
  | "title"
  | "subtitle"
  | "body"
  | "bodySemi"
  | "caption"
  | "label";

const variantStyle = (v: Variant, colors: ColorScheme) => {
  switch (v) {
    case "display":
      return { fontFamily: fonts.display, fontSize: 28, color: colors.onSurface };
    case "title":
      return { fontFamily: fonts.displayBold, fontSize: 20, color: colors.onSurface };
    case "subtitle":
      return { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.onSurface };
    case "bodySemi":
      return { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.onSurface };
    case "caption":
      return { fontFamily: fonts.body, fontSize: 13, color: colors.onSurfaceTertiary };
    case "label":
      return {
        fontFamily: fonts.bodyBold,
        fontSize: 12,
        letterSpacing: 0.5,
        color: colors.onSurfaceTertiary,
      };
    default:
      return { fontFamily: fonts.body, fontSize: 15, color: colors.onSurfaceSecondary };
  }
};

export function ThemedText({
  variant = "body",
  style,
  ...rest
}: TextProps & { variant?: Variant }) {
  const { colors } = useTheme();
  return <Text {...rest} style={[variantStyle(variant, colors), style]} />;
}

interface BtnProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  disabled,
  loading,
  icon,
  variant = "primary",
  testID,
  style,
}: BtnProps) {
  const { colors } = useTheme();
  const bg =
    variant === "primary"
      ? colors.brand
      : variant === "danger"
        ? colors.error
        : variant === "secondary"
          ? colors.surfaceTertiary
          : "transparent";
  const fg =
    variant === "primary"
      ? colors.onBrand
      : variant === "danger"
        ? colors.onError
        : colors.onSurface;

  const handle = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handle}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          borderWidth: variant === "ghost" ? 1 : 0,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.btnRow}>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: fg }}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function IconBubble({
  icon,
  size = 44,
  bg,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  size?: number;
  bg?: string;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        backgroundColor: bg ?? colors.brandTertiary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={size * 0.5} color={color ?? colors.onBrandTertiary} />
    </View>
  );
}

export function StreakBadge({ streak }: { streak: number }) {
  const { colors } = useTheme();
  return (
    <View
      testID="streak-badge"
      style={[styles.streak, { backgroundColor: colors.brandSecondary }]}
    >
      <Ionicons name="flame" size={16} color={colors.onBrandSecondary} />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.onBrandSecondary }}>
        {streak}
      </Text>
    </View>
  );
}

// Sticky screen header used by the tab screens: optional caption above a
// large title, with an optional element (e.g. the streak pill) on the right.
export function ScreenHeader({
  title,
  caption,
  right,
  topInset,
}: {
  title: string;
  caption?: string;
  right?: ReactNode;
  topInset: number;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: topInset + spacing.sm,
          backgroundColor: colors.surface,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        {caption ? <ThemedText variant="caption">{caption}</ThemedText> : null}
        <ThemedText variant="display" style={{ fontSize: 26 }}>
          {title}
        </ThemedText>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  btnRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  streak: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.md,
  },
});
