import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, ScreenHeader, ThemedText } from "@/src/components/ui";
import { getBookmarkedLessons } from "@/src/data/course";
import { useProgressStore } from "@/src/store/progressStore";
import { radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";

export default function SavedScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bookmarkedLessonIds = useProgressStore((s) => s.bookmarkedLessonIds);
  const completed = useProgressStore((s) => s.lessonsCompleted);
  const toggleBookmark = useProgressStore((s) => s.toggleBookmark);

  const saved = useMemo(() => getBookmarkedLessons(bookmarkedLessonIds), [bookmarkedLessonIds]);
  const doneSet = useMemo(() => new Set(completed), [completed]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScreenHeader
        topInset={insets.top}
        title="Saved Lessons"
        caption={saved.length > 0 ? `${saved.length} saved` : undefined}
      />

      {saved.length === 0 ? (
        <View style={styles.empty} testID="saved-lessons-empty-state">
          <View style={[styles.emptyIcon, { backgroundColor: colors.brandTertiary }]}>
            <Ionicons name="bookmark" size={40} color={colors.brand} />
          </View>
          <ThemedText variant="title" style={{ marginTop: spacing.lg, textAlign: "center" }}>
            Nothing saved yet
          </ThemedText>
          <ThemedText variant="caption" style={{ marginTop: spacing.sm, textAlign: "center" }}>
            Tap the bookmark on any lesson to keep it here for quick review.
          </ThemedText>
          <Button
            title="Browse lessons"
            icon="school"
            variant="secondary"
            onPress={() => router.navigate("/(tabs)/courses")}
            style={{ marginTop: spacing.xl, alignSelf: "stretch" }}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          showsVerticalScrollIndicator={false}
        >
          {saved.map(({ lesson, module, moduleIndex }) => {
            const done = doneSet.has(lesson.lessonId);
            return (
              <Pressable
                key={lesson.lessonId}
                testID={`saved-lesson-${lesson.lessonId}`}
                onPress={() =>
                  router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson.lessonId } })
                }
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.rowIcon,
                    { backgroundColor: done ? colors.success : colors.brandTertiary },
                  ]}
                >
                  <Ionicons
                    name={done ? "checkmark" : "bookmark"}
                    size={18}
                    color={done ? colors.onSuccess : colors.onBrandTertiary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="bodySemi" numberOfLines={1}>
                    {lesson.title}
                  </ThemedText>
                  <ThemedText variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
                    Module {String(moduleIndex).padStart(2, "0")} · {module.title} · {lesson.time}
                  </ThemedText>
                </View>
                <Pressable
                  testID={`remove-saved-${lesson.lessonId}`}
                  accessibilityLabel={`Remove ${lesson.title} from saved`}
                  hitSlop={10}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    toggleBookmark(lesson.lessonId);
                  }}
                >
                  <Ionicons name="close-circle" size={22} color={colors.onSurfaceTertiary} />
                </Pressable>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
