import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Updates from "expo-updates";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Modal, StyleSheet, View } from "react-native";

import { Button, ThemedText } from "@/src/components/ui";
import { radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";

/**
 * Checks for an EAS Update on launch and whenever the app is foregrounded.
 * When a new bundle has been downloaded, it prompts the user to restart so the
 * update takes effect immediately instead of on the next cold start.
 */
export function OtaUpdateGate() {
  const { colors } = useTheme();
  const { isUpdatePending } = Updates.useUpdates();

  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);
  const checking = useRef(false);

  const checkForUpdate = useCallback(async () => {
    if (__DEV__ || !Updates.isEnabled || checking.current) return;
    checking.current = true;
    try {
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable) {
        await Updates.fetchUpdateAsync();
      }
    } catch {
      // Offline or no update available — nothing to do.
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(() => {
    checkForUpdate();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setDismissed(false);
        checkForUpdate();
      }
    });
    return () => sub.remove();
  }, [checkForUpdate]);

  useEffect(() => {
    if (isUpdatePending) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [isUpdatePending]);

  const onRestart = async () => {
    setReloading(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setReloading(false);
    }
  };

  const visible = isUpdatePending && !dismissed;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => setDismissed(true)}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surfaceSecondary }]}>
          <View style={[styles.icon, { backgroundColor: colors.brandTertiary }]}>
            <Ionicons name="sparkles" size={28} color={colors.onBrandTertiary} />
          </View>
          <ThemedText variant="title" style={{ textAlign: "center", marginTop: spacing.md }}>
            Update ready
          </ThemedText>
          <ThemedText variant="body" style={{ textAlign: "center", marginTop: spacing.sm }}>
            A new version has been downloaded. Restart the app now to start using it.
          </ThemedText>
          <View style={{ gap: spacing.md, marginTop: spacing.xl, alignSelf: "stretch" }}>
            <Button
              testID="ota-restart-button"
              title="Restart Now"
              onPress={onRestart}
              loading={reloading}
            />
            <Button title="Later" variant="secondary" onPress={() => setDismissed(true)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    width: "100%",
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
