// Daily Challenge: 3 quick questions a day, drawn from the quizzes of lessons
// the learner has already finished (or the first module's lessons if they
// haven't finished enough yet). The pick is seeded by the date, so it stays
// the same all day and changes tomorrow, with nothing extra to store.
import { ALL_LESSONS, COURSE_DATA } from "@/src/data/course";
import { QuizQuestion } from "@/src/data/types";

export const DAILY_CHALLENGE_SIZE = 3;

export interface ChallengeQuestion extends QuizQuestion {
  key: string; // lessonId#index, stable id for React keys
  lessonTitle: string;
}

export function localDayKey(d: Date = new Date()): string {
  const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return local.toISOString().slice(0, 10);
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Small deterministic PRNG (mulberry32).
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyChallengeQuestions(
  completedLessonIds: string[],
  dayKey: string = localDayKey(),
): ChallengeQuestion[] {
  const done = new Set(completedLessonIds);
  const toPool = (lessons: typeof ALL_LESSONS) =>
    lessons.flatMap((l) =>
      l.quiz.map((q, i) => ({ ...q, key: `${l.lessonId}#${i}`, lessonTitle: l.title })),
    );

  let pool = toPool(ALL_LESSONS.filter((l) => done.has(l.lessonId)));
  if (pool.length < DAILY_CHALLENGE_SIZE) {
    pool = toPool(COURSE_DATA.modules[0].lessons);
  }

  const rand = rng(hash(dayKey));
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, DAILY_CHALLENGE_SIZE);
}
