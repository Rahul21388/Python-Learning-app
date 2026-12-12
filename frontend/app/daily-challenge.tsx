import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, ThemedText } from "@/src/components/ui";
import { useProgressStore } from "@/src/store/progressStore";
import { fonts, radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";
import { getDailyChallengeQuestions, localDayKey } from "@/src/utils/dailyChallenge";

export default function DailyChallengeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const completed = useProgressStore((s) => s.lessonsCompleted);
  const dailyChallengeDate = useProgressStore((s) => s.dailyChallengeDate);
  const completeDailyChallenge = useProgressStore((s) => s.completeDailyChallenge);
  const streak = useProgressStore((s) => s.streak);

  // Pick once when the screen opens, so finishing a lesson elsewhere can't
  // reshuffle the questions mid-challenge.
  const [questions] = useState(() => getDailyChallengeQuestions(completed));
  const alreadyCompleted = useMemo(() => dailyChallengeDate === localDayKey(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const goHome = () => router.replace("/(tabs)/courses");

  if (questions.length === 0 || (alreadyCompleted && !finished)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.surface }]}>
        <View style={[styles.resultBadge, { backgroundColor: colors.brandTertiary }]}>
          <Ionicons name="checkmark-circle" size={48} color={colors.brand} />
        </View>
        <ThemedText variant="title" style={{ marginTop: spacing.lg, textAlign: "center" }}>
          {questions.length === 0 ? "Challenge not available" : "Already done for today!"}
        </ThemedText>
        <ThemedText variant="caption" style={{ marginTop: spacing.sm, textAlign: "center" }}>
          Come back tomorrow for a new Daily Challenge.
        </ThemedText>
        <Button
          title="Back to Learn"
          variant="secondary"
          onPress={goHome}
          style={{ marginTop: spacing.xl, alignSelf: "stretch" }}
        />
      </View>
    );
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <View style={[styles.center, { backgroundColor: colors.surface }]}>
        <View style={[styles.resultBadge, { backgroundColor: colors.brandSecondary }]}>
          <Ionicons name="flame" size={48} color={colors.onBrandSecondary} />
        </View>
        <ThemedText variant="display" style={{ fontSize: 24, marginTop: spacing.lg, textAlign: "center" }}>
          Challenge complete!
        </ThemedText>
        <ThemedText variant="caption" style={{ marginTop: 4, textAlign: "center" }}>
          {score}/{questions.length} correct · {pct}% · {streak}-day streak
        </ThemedText>
        <Button
          title="Back to Learn"
          icon="school"
          onPress={goHome}
          style={{ marginTop: spacing.xl, alignSelf: "stretch" }}
        />
      </View>
    );
  }

  const current = questions[index];

  const onSubmit = () => {
    if (selected === null) return;
    const correct = selected === current.answer;
    setSubmitted(true);
    if (correct) setScore((s) => s + 1);
    Haptics.notificationAsync(
      correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => {});
  };

  const onNext = () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setSelected(null);
      setSubmitted(false);
    } else {
      completeDailyChallenge();
      setFinished(true);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={{ paddingTop: insets.top }}>
        <View style={{ height: 4, backgroundColor: colors.surfaceTertiary }}>
          <View
            style={{
              height: 4,
              width: `${((index + (submitted ? 1 : 0)) / questions.length) * 100}%`,
              backgroundColor: colors.brandSecondary,
            }}
          />
        </View>
      </View>

      <View style={styles.header}>
        <Pressable
          testID="daily-challenge-close-button"
          onPress={() => router.back()}
          hitSlop={12}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceTertiary }]}
        >
          <Ionicons name="close" size={20} color={colors.onSurface} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <ThemedText variant="caption">
            Daily Challenge · {index + 1} of {questions.length}
          </ThemedText>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText variant="label">FROM: {current.lessonTitle.toUpperCase()}</ThemedText>
        <ThemedText variant="display" style={{ fontSize: 22, lineHeight: 30, marginTop: spacing.sm }}>
          {current.q}
        </ThemedText>

        <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
          {current.options.map((opt, i) => {
            const isSelected = selected === i;
            const isCorrect = i === current.answer;
            let bg = colors.surfaceSecondary;
            let border = colors.border;
            let fg = colors.onSurface;
            if (submitted) {
              if (isCorrect) {
                bg = colors.brandTertiary;
                border = colors.brand;
                fg = colors.onBrandTertiary;
              } else if (isSelected) {
                bg = colors.errorTertiary;
                border = colors.error;
                fg = colors.error;
              }
            } else if (isSelected) {
              bg = colors.brandTertiary;
              border = colors.brand;
              fg = colors.onBrandTertiary;
            }
            return (
              <Pressable
                key={`${current.key}-${i}`}
                testID={`daily-challenge-option-${i}`}
                disabled={submitted}
                onPress={() => {
                  setSelected(i);
                  Haptics.selectionAsync().catch(() => {});
                }}
                style={[styles.option, { backgroundColor: bg, borderColor: border }]}
              >
                <ThemedText style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: fg }}>
                  {opt}
                </ThemedText>
                {submitted && isCorrect && (
                  <Ionicons name="checkmark-circle" size={22} color={colors.brand} />
                )}
                {submitted && isSelected && !isCorrect && (
                  <Ionicons name="close-circle" size={22} color={colors.error} />
                )}
              </Pressable>
            );
          })}
        </View>

        {submitted && (
          <View style={[styles.explanation, { backgroundColor: colors.surfaceTertiary }]}>
            <ThemedText style={{ fontFamily: fonts.bodyBold, fontSize: 13, marginBottom: 4, color: colors.onSurface }}>
              Explanation
            </ThemedText>
            <ThemedText style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.onSurfaceSecondary }}>
              {current.explanation}
            </ThemedText>
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            paddingBottom: insets.bottom + spacing.md,
            backgroundColor: colors.surface,
            borderTopColor: colors.divider,
          },
        ]}
      >
        {!submitted ? (
          <Button
            testID="daily-challenge-submit-button"
            title="Submit Answer"
            onPress={onSubmit}
            disabled={selected === null}
          />
        ) : (
          <Button
            testID="daily-challenge-next-button"
            title={index + 1 < questions.length ? "Next Question" : "Finish Challenge"}
            icon="arrow-forward"
            onPress={onNext}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  explanation: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: radius.md },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
  resultBadge: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
