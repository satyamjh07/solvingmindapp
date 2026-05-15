import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface LeaderboardEntry {
  id: string;
  name: string;
  aura_score: number;
  exam_type: string;
  streak?: number;
}

interface SubjectStat {
  subject: string;
  correct: number;
  total: number;
}

const SUBJECTS = [
  { name: "Physics", icon: "zap" as const, color: "#06B6D4" },
  { name: "Chemistry", icon: "activity" as const, color: "#10B981" },
  { name: "Maths", icon: "grid" as const, color: "#F59E0B" },
  { name: "Biology", icon: "heart" as const, color: "#EF4444" },
];

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [stats, setStats] = useState<SubjectStat[]>([]);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [correctToday, setCorrectToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }

    const [lbRes, attRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, name, aura_score, exam_type, streak")
        .order("aura_score", { ascending: false })
        .limit(5),
      profile?.user_id
        ? supabase
            .from("attempts")
            .select("is_correct, created_at, questions(subject)")
            .eq("user_id", profile.user_id)
        : Promise.resolve({ data: [] }),
    ]);

    if (lbRes.data) setLeaderboard(lbRes.data);

    if (attRes.data && attRes.data.length > 0) {
      setTotalAttempts(attRes.data.length);
      const today = new Date().toISOString().split("T")[0];
      const todayCorrect = attRes.data.filter(
        (a: any) => a.is_correct && a.created_at?.startsWith(today)
      ).length;
      setCorrectToday(todayCorrect);

      const subMap: Record<string, SubjectStat> = {};
      attRes.data.forEach((a: any) => {
        const sub = (a.questions as any)?.subject ?? "Unknown";
        if (!subMap[sub]) subMap[sub] = { subject: sub, correct: 0, total: 0 };
        subMap[sub].total++;
        if (a.is_correct) subMap[sub].correct++;
      });
      setStats(Object.values(subMap));
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [profile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), loadData()]);
    setRefreshing(false);
  };

  const accuracy = totalAttempts > 0
    ? Math.round(((stats.reduce((s, v) => s + v.correct, 0)) / totalAttempts) * 100)
    : 0;

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topInset + 16,
        paddingBottom: bottomInset + 100,
        paddingHorizontal: 16,
        gap: 20,
      }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
            Welcome back,
          </Text>
          <Text style={[styles.name, { color: colors.foreground }]}>
            {profile?.name ?? "Aspirant"}
          </Text>
        </View>
        <View style={styles.headerRight}>
          {profile?.streak != null && profile.streak > 0 && (
            <View style={[styles.streakPill, { backgroundColor: colors.streak + "22" }]}>
              <Feather name="flame" size={14} color={colors.streak} />
              <Text style={[styles.streakText, { color: colors.streak }]}>
                {profile.streak}
              </Text>
            </View>
          )}
          <Badge label={profile?.exam_type ?? "JEE"} variant="primary" />
        </View>
      </View>

      {/* Aura Card */}
      <Card padding={20} style={styles.auraCard}>
        <LinearGradient
          colors={[colors.primary + "33", colors.accent + "11"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.auraRow}>
          <View>
            <Text style={[styles.auraLabel, { color: colors.mutedForeground }]}>
              Aura Score
            </Text>
            <Text style={[styles.auraValue, { color: colors.foreground }]}>
              {(profile?.aura_score ?? 0).toLocaleString()}
            </Text>
          </View>
          <View
            style={[
              styles.auraIcon,
              { backgroundColor: colors.accent + "33", borderColor: colors.accent + "55" },
            ]}
          >
            <Feather name="zap" size={28} color={colors.accent} />
          </View>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/solve")}
          style={[styles.ctaBtn, { backgroundColor: colors.primary }]}
          activeOpacity={0.8}
        >
          <Text style={[styles.ctaText, { color: colors.primaryForeground }]}>
            Start Solving
          </Text>
          <Feather name="chevron-right" size={16} color={colors.primaryForeground} />
        </TouchableOpacity>
      </Card>

      {/* Stats Grid */}
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View style={styles.statsGrid}>
          <StatCard
            icon="target"
            label="Total Solved"
            value={totalAttempts}
            iconColor={colors.primary}
          />
          <StatCard
            icon="check-circle"
            label="Correct Today"
            value={correctToday}
            iconColor={(colors as any).success}
          />
          <StatCard
            icon="trending-up"
            label="Accuracy"
            value={`${accuracy}%`}
            iconColor={colors.accent}
          />
          <StatCard
            icon="flame"
            label="Streak"
            value={profile?.streak ?? 0}
            iconColor={(colors as any).streak}
          />
        </View>
      )}

      {/* Subjects */}
      {stats.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Subject Performance
          </Text>
          {stats.map((s) => {
            const pct = s.total > 0 ? (s.correct / s.total) * 100 : 0;
            const subInfo = SUBJECTS.find(
              (x) => x.name.toLowerCase() === s.subject.toLowerCase()
            );
            return (
              <Card key={s.subject} padding={14} style={styles.subjectCard}>
                <View style={styles.subjectRow}>
                  <Feather
                    name={subInfo?.icon ?? "book"}
                    size={16}
                    color={subInfo?.color ?? colors.primary}
                  />
                  <Text style={[styles.subjectName, { color: colors.foreground }]}>
                    {s.subject}
                  </Text>
                  <Text style={[styles.subjectStat, { color: colors.mutedForeground }]}>
                    {s.correct}/{s.total}
                  </Text>
                  <Text style={[styles.subjectPct, { color: subInfo?.color ?? colors.primary }]}>
                    {Math.round(pct)}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${pct}%` as any,
                        backgroundColor: subInfo?.color ?? colors.primary,
                      },
                    ]}
                  />
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Leaderboard */}
      {leaderboard.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Leaderboard
          </Text>
          {leaderboard.map((entry, idx) => (
            <Card key={entry.id} padding={14} style={styles.lbCard}>
              <Text style={[styles.lbRank, { color: colors.mutedForeground }]}>
                #{idx + 1}
              </Text>
              <View
                style={[
                  styles.lbAvatar,
                  { backgroundColor: colors.primary + "33", borderRadius: 18 },
                ]}
              >
                <Text style={[styles.lbInitials, { color: colors.primary }]}>
                  {entry.name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.lbName, { color: colors.foreground }]}>
                {entry.name}
              </Text>
              <View style={{ flex: 1 }} />
              <Feather name="zap" size={14} color={colors.accent} />
              <Text style={[styles.lbScore, { color: colors.accent }]}>
                {entry.aura_score.toLocaleString()}
              </Text>
            </Card>
          ))}
        </View>
      )}

      {!isSupabaseConfigured && (
        <Card padding={20}>
          <Text style={[styles.configNote, { color: colors.mutedForeground }]}>
            Connect your Supabase backend to see live dashboard data. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your environment.
          </Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greeting: { fontSize: 13, fontFamily: "Inter_400Regular" },
  name: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
    gap: 4,
  },
  streakText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  auraCard: { overflow: "hidden" },
  auraRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  auraLabel: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 4 },
  auraValue: { fontSize: 32, fontFamily: "Inter_700Bold" },
  auraIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    borderRadius: 10,
    gap: 6,
  },
  ctaText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  subjectCard: { gap: 10 },
  subjectRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  subjectName: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  subjectStat: { fontSize: 12, fontFamily: "Inter_400Regular" },
  subjectPct: { fontSize: 13, fontFamily: "Inter_600SemiBold", minWidth: 36, textAlign: "right" },
  progressTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  lbCard: { flexDirection: "row", alignItems: "center", gap: 10 },
  lbRank: { fontSize: 13, fontFamily: "Inter_600SemiBold", minWidth: 26 },
  lbAvatar: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  lbInitials: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  lbName: { fontSize: 14, fontFamily: "Inter_500Medium" },
  lbScore: { fontSize: 14, fontFamily: "Inter_700Bold" },
  configNote: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20, textAlign: "center" },
});
