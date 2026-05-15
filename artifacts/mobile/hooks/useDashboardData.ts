import { useCallback, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface DashboardData {
  streak: { current: number; best: number };
  accuracy: {
    overall: number;
    physics: number;
    chemistry: number;
    mathematics: number;
  };
  questionsSolved: {
    today: number;
    week: number;
    month: number;
    todayTarget: number;
    weekTarget: number;
    monthTarget: number;
  };
  performanceTrend: {
    dates: string[];
    physics: (number | null)[];
    chemistry: (number | null)[];
    mathematics: (number | null)[];
  };
  chapters: {
    top: ChapterItem[];
    weak: ChapterItem[];
  };
  weakTopics: WeakTopic[];
  resourceAllocation: ResourceItem[];
  activityMap: Record<string, number>;
  leaderboard: LeaderboardEntry[];
}

export interface ChapterItem {
  subject: string;
  chapter: string;
  total: number;
  correct: number;
  accuracy: number;
}

export interface WeakTopic {
  topic: string;
  subject: string;
  chapter: string;
  accuracy: number;
  total: number;
}

export interface ResourceItem {
  subject: string;
  timeSpent: number;
  totalQuestions: number;
  correctQuestions: number;
  accuracy: number;
  avgTimePerQ: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  aura_score: number;
  exam_type?: string;
  avatar_url?: string;
  streak?: number;
}

function isoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

function computeStreak(activityMap: Record<string, number>, now: Date) {
  let streak = 0;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (!activityMap[isoDate(d)]) {
    d.setDate(d.getDate() - 1);
  }
  while (activityMap[isoDate(d)]) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function computeBestStreak(activityMap: Record<string, number>) {
  const dates = Object.keys(activityMap)
    .filter((k) => activityMap[k] > 0)
    .sort();
  let best = 0;
  let current = 0;
  let prevDate: Date | null = null;
  dates.forEach((ds) => {
    const curr = new Date(ds);
    if (prevDate) {
      const diff = (curr.getTime() - prevDate.getTime()) / 86400000;
      current = diff === 1 ? current + 1 : 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prevDate = curr;
  });
  return best;
}

function getAcc(stats: { total: number; correct: number } | undefined) {
  if (!stats || stats.total === 0) return null;
  return Math.round((stats.correct / stats.total) * 100);
}

const normaliseSubject = (s: string) => {
  const l = s.toLowerCase();
  if (l === "math" || l === "maths" || l === "mathematics") return "mathematics";
  if (l === "chem" || l === "chemistry") return "chemistry";
  if (l === "phys" || l === "physics") return "physics";
  if (l === "bio" || l === "biology") return "biology";
  return l;
};

export function useDashboardData(userId: string | undefined) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const now = new Date();
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      weekStart.setHours(0, 0, 0, 0);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const [attRes, lbRes, sessRes] = await Promise.all([
        supabase
          .from("user_attempts")
          .select("id, is_correct, created_at, questions!inner(subject, chapter, topic)")
          .eq("user_id", userId)
          .gte("created_at", threeMonthsAgo.toISOString())
          .order("created_at", { ascending: true }),
        supabase
          .from("profiles")
          .select("id, name, aura_score, exam_type, avatar_url, streak")
          .order("aura_score", { ascending: false })
          .limit(10),
        supabase
          .from("study_sessions")
          .select("subject, duration_seconds")
          .eq("user_id", userId)
          .eq("status", "complete"),
      ]);

      const rows: any[] = attRes.data ?? [];
      const leaderboard: LeaderboardEntry[] = lbRes.data ?? [];
      const sessions: any[] = sessRes.data ?? [];

      const activityMap: Record<string, number> = {};
      const chapterMap: Record<string, ChapterItem & { topics: Record<string, { total: number; correct: number }> }> = {};
      const subjectMap: Record<string, { total: number; correct: number; time: number }> = {
        physics: { total: 0, correct: 0, time: 0 },
        chemistry: { total: 0, correct: 0, time: 0 },
        mathematics: { total: 0, correct: 0, time: 0 },
      };
      const sessionByDay: Record<string, Record<string, { total: number; correct: number }>> = {};

      rows.forEach((row) => {
        const date = isoDate(new Date(row.created_at));
        const subj = normaliseSubject((row.questions as any)?.subject ?? "");
        const chap = (row.questions as any)?.chapter ?? "Unknown";
        const topic = (row.questions as any)?.topic ?? "";
        const isCorr = !!row.is_correct;

        activityMap[date] = (activityMap[date] ?? 0) + 1;

        const chapKey = `${subj}/${chap}`;
        if (!chapterMap[chapKey]) {
          chapterMap[chapKey] = {
            subject: subj,
            chapter: chap,
            total: 0,
            correct: 0,
            accuracy: 0,
            topics: {},
          };
        }
        chapterMap[chapKey].total++;
        if (isCorr) chapterMap[chapKey].correct++;
        if (topic) {
          if (!chapterMap[chapKey].topics[topic]) {
            chapterMap[chapKey].topics[topic] = { total: 0, correct: 0 };
          }
          chapterMap[chapKey].topics[topic].total++;
          if (isCorr) chapterMap[chapKey].topics[topic].correct++;
        }

        if (subjectMap[subj]) {
          subjectMap[subj].total++;
          if (isCorr) subjectMap[subj].correct++;
        }

        if (!sessionByDay[date]) sessionByDay[date] = {};
        if (!sessionByDay[date][subj]) sessionByDay[date][subj] = { total: 0, correct: 0 };
        sessionByDay[date][subj].total++;
        if (isCorr) sessionByDay[date][subj].correct++;
      });

      sessions.forEach((s) => {
        const subj = normaliseSubject(s.subject ?? "");
        if (subjectMap[subj]) subjectMap[subj].time += s.duration_seconds ?? 0;
      });

      const chaptersArr = Object.values(chapterMap).map((c) => ({
        ...c,
        accuracy: c.total > 0 ? Math.round((c.correct / c.total) * 100) : 0,
      }));
      const topChapters = chaptersArr.filter((c) => c.accuracy >= 75).sort((a, b) => b.accuracy - a.accuracy).slice(0, 5);
      const weakChapters = chaptersArr.filter((c) => c.accuracy < 75).sort((a, b) => a.accuracy - b.accuracy).slice(0, 5);

      const weakTopics: WeakTopic[] = [];
      chaptersArr.filter((c) => c.accuracy < 75).forEach((c) => {
        Object.entries(c.topics).forEach(([topicName, t]) => {
          const acc = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
          weakTopics.push({ topic: topicName, subject: c.subject, chapter: c.chapter, accuracy: acc, total: t.total });
        });
      });
      weakTopics.sort((a, b) => a.accuracy - b.accuracy);

      const resourceAllocation: ResourceItem[] = Object.entries(subjectMap).map(([subj, s]) => ({
        subject: subj,
        timeSpent: s.time,
        totalQuestions: s.total,
        correctQuestions: s.correct,
        accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
        avgTimePerQ: s.total > 0 ? Math.round(s.time / s.total) : 0,
      }));

      const uniqueDates = Object.keys(sessionByDay).sort();
      const last7 = uniqueDates.slice(-7);
      const performanceTrend = {
        dates: last7,
        physics: last7.map((d) => getAcc(sessionByDay[d]?.physics)),
        chemistry: last7.map((d) => getAcc(sessionByDay[d]?.chemistry)),
        mathematics: last7.map((d) => getAcc(sessionByDay[d]?.mathematics)),
      };

      const totalCorr = rows.filter((r) => r.is_correct).length;

      setData({
        streak: {
          current: computeStreak(activityMap, now),
          best: computeBestStreak(activityMap),
        },
        accuracy: {
          overall: rows.length > 0 ? Math.round((totalCorr / rows.length) * 100) : 0,
          physics: getAcc(subjectMap.physics) ?? 0,
          chemistry: getAcc(subjectMap.chemistry) ?? 0,
          mathematics: getAcc(subjectMap.mathematics) ?? 0,
        },
        questionsSolved: {
          today: rows.filter((r) => new Date(r.created_at) >= todayStart).length,
          week: rows.filter((r) => new Date(r.created_at) >= weekStart).length,
          month: rows.filter((r) => new Date(r.created_at) >= monthStart).length,
          todayTarget: 70,
          weekTarget: 350,
          monthTarget: 1200,
        },
        performanceTrend,
        chapters: { top: topChapters, weak: weakChapters },
        weakTopics: weakTopics.slice(0, 8),
        resourceAllocation,
        activityMap,
        leaderboard,
      });
    } catch (err) {
      console.error("Dashboard data error:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return { data, loading, refresh: loadData };
}
