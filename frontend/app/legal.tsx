import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { ThemedText } from "@/src/components/ui";
import { radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";

// Only our own legal pages open here, never a link passed in from elsewhere.
const LEGAL_PAGES: Record<string, { title: string; url: string }> = {
  privacy: {
    title: "Privacy Policy",
    url: "https://rahulprakash.co.in/apps/learnpython/privacy",
  },
  terms: {
    title: "Terms of Service",
    url: "https://rahulprakash.co.in/apps/learnpython/terms",
  },
};

export default function LegalScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const entry = LEGAL_PAGES[page ?? ""] ?? LEGAL_PAGES.privacy;
  const [loading, setLoading] = useState(true);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + spacing.sm, borderBottomColor: colors.divider },
        ]}
      >
        <Pressable
          testID="legal-close-button"
          onPress={() => router.back()}
          hitSlop={12}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceTertiary }]}
        >
          <Ionicons name="close" size={20} color={colors.onSurface} />
        </Pressable>
        <ThemedText variant="subtitle" numberOfLines={1} style={{ flex: 1 }}>
          {entry.title}
        </ThemedText>
      </View>

      <View style={{ flex: 1 }}>
        <WebView
          source={{ uri: entry.url }}
          onLoadEnd={() => setLoading(false)}
          style={{ flex: 1, backgroundColor: colors.surface }}
        />
        {loading && (
          <View style={styles.loader}>
            <ActivityIndicator color={colors.brand} size="large" />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  loader: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
});
