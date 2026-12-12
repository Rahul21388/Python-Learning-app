import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProgressBar } from "@/src/components/ProgressBar";
import { ProgressRing } from "@/src/components/ProgressRing";
import { Button, Card, ScreenHeader, StreakBadge, ThemedText } from "@/src/components/ui";
import {
  ALL_LESSONS,
  COURSE_DATA,
  LessonSearchResult,
  findLesson,
  getFirstLessonId,
  getModuleProgress,
  getOverallProgress,
  searchLessons,
} from "@/src/data/course";
import { Module } from "@/src/data/types";
import { useProgressStore } from "@/src/store/progressStore";
import { fonts, radius, spacing } from "@/src/theme/colors";
import { useTheme } from "@/src/theme/useTheme";
import { localDayKey } from "@/src/utils/dailyChallenge";

// First lesson not yet completed, starting after the last one opened.
function nextLessonId(completed: string[], lastLessonId: string): string {
  const done = new Set(completed);
  if (lastLessonId && !done.has(lastLessonId) && findLesson(lastLessonId)) return lastLessonId;
  const start = Math.max(0, ALL_LESSONS.findIndex((l) => l.lessonId === lastLessonId));
  for (let i = 0; i < ALL_LESSONS.length; i++) {
    const l = ALL_LESSONS[(start + i) % ALL_LESSONS.length];
    if (!done.has(l.lessonId)) return l.lessonId;
  }
  return lastLessonId || getFirstLessonId();
}

export default function LearnScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const completed = useProgressStore((s) => s.lessonsCompleted);
  const quizScores = useProgressStore((s) => s.quizScores);
  const streak = useProgressStore((s) => s.streak);
  const lastLessonId = useProgressStore((s) => s.lastLessonId);
  const dailyChallengeDate = useProgressStore((s) => s.dailyChallengeDate);

  const overall = getOverallProgress(completed);
  const modulesDone = COURSE_DATA.modules.filter(
    (m) => getModuleProgress(m, completed).pct >= 1,
  ).length;
  const scores = Object.values(quizScores);
  const avgQuiz = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;
  const challengeDone = dailyChallengeDate === localDayKey();

  const nextId = nextLessonId(completed, lastLessonId);
  const next = findLesson(nextId);
  const allDone = overall.done >= overall.total && overall.total > 0;

  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const results = useMemo(() => searchLessons(query), [query]);
  const completedSet = useMemo(() => new Set(completed), [completed]);

  const openLesson = (lessonId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Keyboard.dismiss();
    router.push({ pathname: "/lesson/[lessonId]", params: { lessonId } });
  };

  const header = (
    <View>
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.onSurfaceTertiary} />
        <TextInput
          testID="lesson-search-input"
          value={query}
          onChangeText={setQuery}
          placeholder="Search lessons or topics"
          placeholderTextColor={colors.muted}
          style={[styles.searchInput, { color: colors.onSurface }]}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable testID="search-clear-button" onPress={() => setQuery("")} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {searching ? (
        results.length > 0 ? (
          <ThemedText variant="label" style={{ marginBottom: spacing.md }}>
            RESULTS ({results.length})
          </ThemedText>
        ) : null
      ) : (
        <>
          {/* Overall progress summary */}
          <Card testID="overall-progress-card" style={{ marginBottom: spacing.lg }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <ThemedText variant="label">OVERALL PROGRESS</ThemedText>
                <ThemedText variant="title" style={{ marginTop: 2 }}>
                  {overall.done} / {overall.total} lessons
                </ThemedText>
              </View>
              <View style={styles.ringWrap}>
                <ProgressRing
                  progress={overall.pct}
                  size={58}
                  strokeWidth={7}
                  color={colors.brand}
                  trackColor={colors.surfaceTertiary}
                />
                <View style={styles.ringLabel}>
                  <ThemedText style={{ fontFamily: fonts.displayBold, fontSize: 13, color: colors.onSurface }}>
                    {Math.round(overall.pct * 100)}%
                  </ThemedText>
                </View>
              </View>
            </View>
            <View style={[styles.miniStats, { borderTopColor: colors.divider }]}>
              <MiniStat label="Modules" value={`${modulesDone}/${COURSE_DATA.modules.length}`} />
              <MiniStat label="Avg Quiz" value={`${avgQuiz}%`} />
              <MiniStat label="Streak" value={`${streak}d`} />
            </View>
          </Card>

          {/* Continue hero */}
          {next && !allDone && (
            <Pressable
              testID="continue-hero-card"
              onPress={() => openLesson(next.lesson.lessonId)}
              style={({ pressed }) => [styles.hero, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
            >
              <LinearGradient
                colors={dark ? ["#2B5A85", "#16304A"] : ["#3776AB", "#1F4A70"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons
                name="logo-python"
                size={132}
                color="rgba(255,212,59,0.16)"
                style={styles.heroMark}
              />
              <View style={styles.heroContent}>
                <View style={[styles.heroTag, { backgroundColor: colors.brandSecondary }]}>
                  <Ionicons name="play" size={12} color={colors.onBrandSecondary} />
                  <ThemedText
                    style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: colors.onBrandSecondary }}
                  >
                    {completed.length > 0 ? "CONTINUE LEARNING" : "START LEARNING"}
                  </ThemedText>
                </View>
                <ThemedText
                  numberOfLines={2}
                  style={{ fontFamily: fonts.display, fontSize: 22, color: "#FFFFFF", marginTop: spacing.sm }}
                >
                  {next.lesson.title}
                </ThemedText>
                <ThemedText
                  numberOfLines={1}
                  style={{ fontFamily: fonts.body, fontSize: 13, color: "rgba(255,255,255,0.85)", marginTop: 2 }}
                >
                  {next.module.title} · {next.lesson.time}
                </ThemedText>
              </View>
            </Pressable>
          )}

          {/* Daily Challenge */}
          <Pressable
            testID="daily-challenge-card"
            onPress={() => !challengeDone && router.push("/daily-challenge")}
            style={({ pressed }) => [
              styles.challengeCard,
              {
                backgroundColor: challengeDone ? colors.surfaceSecondary : colors.brandSecondary,
                borderColor: colors.border,
                borderWidth: challengeDone ? 1 : 0,
                opacity: pressed && !challengeDone ? 0.92 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.challengeIcon,
                { backgroundColor: challengeDone ? colors.brandTertiary : "rgba(0,0,0,0.1)" },
              ]}
            >
              <Ionicons
                name={challengeDone ? "checkmark-circle" : "flash"}
                size={26}
                color={challengeDone ? colors.brand : colors.onBrandSecondary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText
                style={{
                  fontFamily: fonts.displayBold,
                  fontSize: 16,
                  color: challengeDone ? colors.onSurface : colors.onBrandSecondary,
                }}
              >
                Daily Challenge
              </ThemedText>
              <ThemedText
                style={{
                  fontFamily: fonts.body,
                  fontSize: 13,
                  marginTop: 2,
                  color: challengeDone ? colors.onSurfaceTertiary : colors.onBrandSecondary,
                }}
              >
                {challengeDone
                  ? "Done for today. Come back tomorrow!"
                  : "3 quick questions · keeps your streak alive"}
              </ThemedText>
            </View>
            {!challengeDone && (
              <Button
                testID="start-challenge-button"
                title="Start"
                onPress={() => router.push("/daily-challenge")}
                style={{ height: 40, paddingHorizontal: spacing.lg }}
              />
            )}
          </Pressable>

          <ThemedText variant="title" style={{ marginBottom: spacing.md }}>
            Modules
          </ThemedText>
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScreenHeader
        topInset={insets.top}
        caption="Welcome back 👋"
        title="Learn Python"
        right={<StreakBadge streak={streak} />}
      />
      <FlatList
        testID="courses-list"
        data={(searching ? results : COURSE_DATA.modules) as (Module | LessonSearchResult)[]}
        keyExtractor={(item) => ("lesson" in item ? item.lesson.lessonId : item.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          searching ? (
            <View style={styles.emptyWrap} testID="search-empty-state">
              <Ionicons name="search" size={32} color={colors.muted} />
              <ThemedText variant="subtitle">No lessons found</ThemedText>
              <ThemedText variant="caption" style={{ textAlign: "center" }}>
                Try a keyword like “loops”, “strings”, or “functions”.
              </ThemedText>
            </View>
          ) : null
        }
        renderItem={({ item, index }) => {
          if ("lesson" in item) {
            const done = completedSet.has(item.lesson.lessonId);
            return (
              <Pressable
                testID={`search-result-${item.lesson.lessonId}`}
                onPress={() => openLesson(item.lesson.lessonId)}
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
                    name={done ? "checkmark" : "book-outline"}
                    size={18}
                    color={done ? colors.onSuccess : colors.onBrandTertiary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="bodySemi" numberOfLines={1}>
                    {item.lesson.title}
                  </ThemedText>
                  <ThemedText variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
                    Module {String(item.moduleIndex).padStart(2, "0")} · {item.module.title} ·{" "}
                    {item.lesson.time}
                  </ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
              </Pressable>
            );
          }
          return (
            <ModuleRow
              module={item}
              index={index}
              completed={completed}
              onPress={() =>
                router.push({ pathname: "/module/[moduleId]", params: { moduleId: item.id } })
              }
            />
          );
        }}
      />
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <ThemedText style={{ fontFamily: fonts.displayBold, fontSize: 16, color: colors.onSurface }}>
        {value}
      </ThemedText>
      <ThemedText variant="caption" style={{ marginTop: 2 }}>
        {label}
      </ThemedText>
    </View>
  );
}

function ModuleRow({
  module,
  index,
  completed,
  onPress,
}: {
  module: Module;
  index: number;
  completed: string[];
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const prog = getModuleProgress(module, completed);
  const done = prog.pct >= 1;

  return (
    <Pressable
      testID={`module-card-${module.id}`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.moduleCard,
        {
          backgroundColor: colors.surfaceSecondary,
          borderColor: done ? colors.brand : colors.border,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <View style={[styles.moduleIcon, { backgroundColor: colors.brandTertiary }]}>
        <Ionicons
          name={module.icon as keyof typeof Ionicons.glyphMap}
          size={22}
          color={colors.onBrandTertiary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText variant="caption">Module {String(index).padStart(2, "0")}</ThemedText>
        <ThemedText variant="subtitle" numberOfLines={1} style={{ marginTop: 1 }}>
          {module.title}
        </ThemedText>
        <View style={{ marginTop: spacing.sm }}>
          <ProgressBar progress={prog.pct} />
        </View>
        <ThemedText variant="caption" style={{ marginTop: 4 }}>
          {prog.done}/{prog.total} lessons
        </ThemedText>
      </View>
      {done && <Ionicons name="checkmark-circle" size={22} color={colors.brand} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    height: 46,
    marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: fonts.body, paddingVertical: 0 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ringWrap: { width: 58, height: 58, alignItems: "center", justifyContent: "center" },
  ringLabel: { position: "absolute", alignItems: "center", justifyContent: "center" },
  miniStats: {
    flexDirection: "row",
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
  hero: {
    height: 168,
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: spacing.lg,
    justifyContent: "flex-end",
  },
  heroMark: { position: "absolute", right: -18, top: -14 },
  heroContent: { padding: spacing.lg },
  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  challengeCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  challengeIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  moduleCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  moduleIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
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
  emptyWrap: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl },
});
