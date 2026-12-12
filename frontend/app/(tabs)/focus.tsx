import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, ScreenHeader, ThemedText } from "@/src/components/ui";
import { findLesson } from "@/src/data/course";
import { useProgressStore } from "@/src/store/progressStore";
import { fonts, radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";

const WEAK_THRESHOLD = 70;

export default function FocusScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const quizScores = useProgressStore((s) => s.quizScores);
  const hasAnyQuizData = Object.keys(quizScores).length > 0;

  // Lessons whose quiz score is under 70%, weakest first.
  const weak = useMemo(
    () =>
      Object.entries(quizScores)
        .filter(([, score]) => score < WEAK_THRESHOLD)
        .map(([lessonId, score]) => ({ found: findLesson(lessonId), score }))
        .filter((w): w is { found: NonNullable<ReturnType<typeof findLesson>>; score: number } => !!w.found)
        .sort((a, b) => a.score - b.score),
    [quizScores],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScreenHeader topInset={insets.top} title="Weak Areas" caption="Lessons where your quiz score is below 70%" />

      {weak.length === 0 ? (
        <View style={styles.empty} testID="focus-empty-state">
          <View style={[styles.emptyIcon, { backgroundColor: colors.brandTertiary }]}>
            <Ionicons name="ribbon" size={40} color={colors.brand} />
          </View>
          <ThemedText variant="title" style={{ marginTop: spacing.xl, textAlign: "center" }}>
            {hasAnyQuizData ? "No weak areas right now!" : "No quiz scores yet"}
          </ThemedText>
          <ThemedText
            variant="caption"
            style={{ textAlign: "center", marginTop: spacing.sm, paddingHorizontal: spacing.xl }}
          >
            {hasAnyQuizData
              ? "All your quiz scores are 70% or above. Keep it up!"
              : "Finish a lesson quiz and any topic that needs another look shows up here."}
          </ThemedText>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          showsVerticalScrollIndicator={false}
        >
          {weak.map(({ found, score }) => (
            <Card
              key={found.lesson.lessonId}
              style={{ marginBottom: spacing.md }}
              testID={`weak-lesson-${found.lesson.lessonId}`}
            >
              <View style={styles.row}>
                <View style={[styles.scoreBadge, { backgroundColor: colors.errorTertiary }]}>
                  <ThemedText style={{ fontFamily: fonts.display, fontSize: 18, color: colors.error }}>
                    {score}%
                  </ThemedText>
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="caption" numberOfLines={1}>
                    {found.module.title}
                  </ThemedText>
                  <ThemedText variant="subtitle" numberOfLines={2} style={{ marginTop: 1 }}>
                    {found.lesson.title}
                  </ThemedText>
                </View>
              </View>
              <Button
                testID={`practice-now-${found.lesson.lessonId}`}
                title="Practice Now"
                icon="school"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: "/lesson/[lessonId]",
                    params: { lessonId: found.lesson.lessonId },
                  })
                }
                style={{ marginTop: spacing.md, height: 44 }}
              />
            </Card>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  scoreBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
