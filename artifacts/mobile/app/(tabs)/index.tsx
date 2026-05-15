import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CircularProgress } from "@/components/dashboard/CircularProgress";
import { MiniLineChart } from "@/components/dashboard/MiniLineChart";
import { StreakCalendar } from "@/components/dashboard/StreakCalendar";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useDashboardData, type LeaderboardEntry, type ChapterItem, type ResourceItem } from "@/hooks/useDashboardData";

const QUICK_ACTIONS = [
  { label: "Practice", icon: "zap" as const, route: "/(tabs)/solve" as const, color: "#7C3AED" },
  { label: "Mock Test", icon: "clipboard" as const, route: "/(tabs)/solve" as const, color: "#06B6D4" },
  { label: "Solver", icon: "cpu" as const, route: "/(tabs)/solve" as const, color: "#10B981" },
  { label: "Revision", icon: "refresh-cw" as const, route: "/(tabs)/solve" as const, color: "#F59E0B" },
];

const SUBJECT_META: Record<string, { color: string; icon: string }> = {
  physics: { color: "#06B6D4", icon: "zap" },
  chemistry: { color: "#10B981", icon: "activity" },
  mathematics: { color: "#F59E0B", icon: "grid" },
  biology: { color: "#EF4444", icon: "heart" },
};

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fmtTime(secs: number) {
  if (!secs) return "—";
  if (secs < 60) return `${secs}s`;
  if (secs < 3600) return `${Math.round(secs / 60)}m`;
  return `${(secs / 3600).toFixed(1)}h`;
}

function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  const colors = useColors();
  return (
    <View style={sh.row}>
      <Text style={[sh.title, { color: colors.foreground }]}>{title}</Text>
      {sub && <Text style={[sh.sub, { color: colors.mutedForeground }]}>{sub}</Text>}
    </View>
  );
}

const sh = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  title: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular" },
});

function AccuracyBadge({ pct }: { pct: number }) {
  const color = pct >= 75 ? "#10B981" : pct >= 50 ? "#F59E0B" : "#EF4444";
  return (
    <View style={[ab.pill, { backgroundColor: color + "22" }]}>
      <Text style={[ab.txt, { color }]}>{pct}%</Text>
    </View>
  );
}
const ab = StyleSheet.create({
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100 },
  txt: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const { data, loading, refresh } = useDashboardData(profile?.user_id);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), refresh()]);
    setRefreshing(false);
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const chartWidth = width - 64;

  const qs = data?.questionsSolved;
  const acc = data?.accuracy;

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
      {/* ── Header ── */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>Welcome back,</Text>
          <Text style={[styles.name, { color: colors.foreground }]}>{profile?.name ?? "Aspirant"}</Text>
        </View>
        <View style={styles.headerRight}>
          {(profile?.streak ?? 0) > 0 && (
            <View style={[styles.streakPill, { backgroundColor: "#F59E0B22" }]}>
              <Feather name="zap" size={13} color="#F59E0B" />
              <Text style={[styles.streakText, { color: "#F59E0B" }]}>{profile?.streak ?? data?.streak.current ?? 0}</Text>
            </View>
          )}
          <Badge label={profile?.exam_type ?? "JEE"} variant="primary" />
        </View>
      </View>

      {/* ── Quick Access ── */}
      <View style={styles.qaGrid}>
        {QUICK_ACTIONS.map((a) => (
          <TouchableOpacity
            key={a.label}
            onPress={() => router.push(a.route)}
            activeOpacity={0.75}
            style={[styles.qaBtn, { backgroundColor: a.color + "22", borderColor: a.color + "44" }]}
          >
            <Feather name={a.icon} size={18} color={a.color} />
            <Text style={[styles.qaLabel, { color: a.color }]}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── KPI Strip ── */}
      <View style={styles.kpiRow}>
        {[
          { icon: "zap" as const, label: "Streak", value: data?.streak.current ?? profile?.streak ?? 0, color: "#F59E0B" },
          { icon: "star" as const, label: "Aura", value: (profile?.aura_score ?? 0).toLocaleString(), color: colors.primary },
          { icon: "target" as const, label: "Accuracy", value: `${acc?.overall ?? 0}%`, color: colors.accent },
          { icon: "check-circle" as const, label: "Today", value: qs?.today ?? 0, color: "#10B981" },
        ].map((k) => (
          <Card key={k.label} padding={10} style={styles.kpiCard}>
            <Feather name={k.icon} size={16} color={k.color} />
            <Text style={[styles.kpiValue, { color: colors.foreground }]}>{k.value}</Text>
            <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>{k.label}</Text>
          </Card>
        ))}
      </View>

      {/* ── Questions Solved ── */}
      <Card padding={16} style={{ gap: 14 }}>
        <LinearGradient
          colors={[colors.primary + "18", colors.accent + "08"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <SectionHeader title="Questions Solved" />
        <View style={styles.qsRow}>
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            [
              { label: "Today", value: qs?.today ?? 0, target: qs?.todayTarget ?? 70, color: colors.primary },
              { label: "This Week", value: qs?.week ?? 0, target: qs?.weekTarget ?? 350, color: colors.accent },
              { label: "This Month", value: qs?.month ?? 0, target: qs?.monthTarget ?? 1200, color: "#10B981" },
            ].map((q) => (
              <View key={q.label} style={styles.qsItem}>
                <CircularProgress
                  size={84}
                  strokeWidth={9}
                  progress={q.target > 0 ? q.value / q.target : 0}
                  color={q.color}
                  trackColor={q.color + "22"}
                >
                  <View style={{ alignItems: "center" }}>
                    <Text style={[styles.qsValue, { color: colors.foreground }]}>{q.value}</Text>
                    <Text style={[styles.qsTarget, { color: colors.mutedForeground }]}>/{q.target}</Text>
                  </View>
                </CircularProgress>
                <Text style={[styles.qsLabel, { color: colors.mutedForeground }]}>{q.label}</Text>
              </View>
            ))
          )}
        </View>
      </Card>

      {/* ── Subject Mastery ── */}
      <Card padding={16} style={{ gap: 14 }}>
        <SectionHeader title="Subject Mastery" />
        <View style={styles.masteryRow}>
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            [
              { key: "physics", label: "Physics", val: acc?.physics ?? 0 },
              { key: "chemistry", label: "Chemistry", val: acc?.chemistry ?? 0 },
              { key: "mathematics", label: "Maths", val: acc?.mathematics ?? 0 },
            ].map((s) => {
              const meta = SUBJECT_META[s.key] ?? { color: colors.primary, icon: "book" };
              return (
                <View key={s.key} style={styles.masteryItem}>
                  <CircularProgress
                    size={76}
                    strokeWidth={8}
                    progress={s.val / 100}
                    color={meta.color}
                    trackColor={meta.color + "22"}
                  >
                    <Text style={[styles.masteryPct, { color: colors.foreground }]}>{s.val}%</Text>
                  </CircularProgress>
                  <Text style={[styles.masteryLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
                </View>
              );
            })
          )}
        </View>
      </Card>

      {/* ── Performance Trend ── */}
      {data?.performanceTrend && data.performanceTrend.dates.length > 0 && (
        <Card padding={16} style={{ gap: 12, overflow: "hidden" }}>
          <SectionHeader title="Performance Trend" sub="Last 7 active days" />
          <MiniLineChart
            dates={data.performanceTrend.dates}
            series={[
              { label: "Physics", values: data.performanceTrend.physics, color: "#06B6D4" },
              { label: "Chemistry", values: data.performanceTrend.chemistry, color: "#10B981" },
              { label: "Maths", values: data.performanceTrend.mathematics, color: "#F59E0B" },
            ]}
            width={chartWidth}
            height={150}
            textColor={colors.mutedForeground}
            gridColor={colors.border}
          />
        </Card>
      )}

      {/* ── Top & Weak Chapters ── */}
      {(data?.chapters.top.length ?? 0) + (data?.chapters.weak.length ?? 0) > 0 && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          {[
            { label: "Top Chapters", items: data?.chapters.top ?? [], positive: true },
            { label: "Weak Chapters", items: data?.chapters.weak ?? [], positive: false },
          ].map((col) => (
            <Card key={col.label} padding={14} style={{ flex: 1, gap: 10 }}>
              <Text style={[styles.colTitle, { color: col.positive ? "#10B981" : "#EF4444" }]}>
                {col.positive ? "🏆 " : "⚠️ "}{col.label}
              </Text>
              {col.items.slice(0, 4).map((ch: ChapterItem) => {
                const meta = SUBJECT_META[ch.subject] ?? { color: colors.primary };
                return (
                  <View key={`${ch.subject}/${ch.chapter}`} style={{ gap: 4 }}>
                    <View style={styles.chapRow}>
                      <Text style={[styles.chapName, { color: colors.foreground }]} numberOfLines={1}>
                        {ch.chapter}
                      </Text>
                      <AccuracyBadge pct={ch.accuracy} />
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${ch.accuracy}%` as any,
                            backgroundColor: meta.color,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
              {col.items.length === 0 && (
                <Text style={[styles.emptyTxt, { color: colors.mutedForeground }]}>No data yet</Text>
              )}
            </Card>
          ))}
        </View>
      )}

      {/* ── Weak Topics Grid ── */}
      {(data?.weakTopics.length ?? 0) > 0 && (
        <Card padding={16} style={{ gap: 12 }}>
          <SectionHeader title="Weak Topics" sub="Focus areas" />
          <View style={styles.topicsGrid}>
            {(data?.weakTopics ?? []).map((t, i) => {
              const meta = SUBJECT_META[t.subject] ?? { color: "#EF4444" };
              return (
                <View
                  key={i}
                  style={[styles.topicChip, { backgroundColor: meta.color + "18", borderColor: meta.color + "33" }]}
                >
                  <Text style={[styles.topicName, { color: colors.foreground }]} numberOfLines={1}>
                    {t.topic}
                  </Text>
                  <Text style={[styles.topicPct, { color: meta.color }]}>{t.accuracy}%</Text>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      {/* ── Study Streak Calendar ── */}
      <Card padding={16} style={{ gap: 14 }}>
        <SectionHeader title="Study Streak" sub="Last 14 days" />
        <StreakCalendar
          activityMap={data?.activityMap ?? {}}
          days={14}
          activeColor={colors.primary}
          inactiveColor={colors.border}
          textColor={colors.mutedForeground}
          todayColor="#F59E0B"
        />
        {data && (
          <View style={styles.streakStats}>
            <View style={styles.streakStat}>
              <Feather name="zap" size={14} color="#F59E0B" />
              <Text style={[styles.streakStatLabel, { color: colors.mutedForeground }]}>
                Current: <Text style={{ color: "#F59E0B", fontFamily: "Inter_700Bold" }}>{data.streak.current}</Text>
              </Text>
            </View>
            <View style={styles.streakStat}>
              <Feather name="award" size={14} color={colors.primary} />
              <Text style={[styles.streakStatLabel, { color: colors.mutedForeground }]}>
                Best: <Text style={{ color: colors.primary, fontFamily: "Inter_700Bold" }}>{data.streak.best}</Text>
              </Text>
            </View>
          </View>
        )}
      </Card>

      {/* ── Leaderboard ── */}
      {(data?.leaderboard.length ?? 0) > 0 && (
        <Card padding={16} style={{ gap: 12 }}>
          <SectionHeader title="Global Leaderboard" />
          {(data?.leaderboard ?? []).map((entry: LeaderboardEntry, idx) => {
            const rankColors = ["#F59E0B", "#9CA3AF", "#CD7F32"];
            const rankColor = rankColors[idx] ?? colors.mutedForeground;
            const initials = (entry.name ?? "??").slice(0, 2).toUpperCase();
            return (
              <View key={entry.id} style={[styles.lbRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.lbRank, { color: rankColor }]}>
                  {idx < 3 ? ["🥇", "🥈", "🥉"][idx] : `#${idx + 1}`}
                </Text>
                {entry.avatar_url ? (
                  <Image
                    source={{ uri: entry.avatar_url }}
                    style={styles.lbAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.lbAvatar, styles.lbAvatarFallback, { backgroundColor: colors.primary + "33" }]}>
                    <Text style={[styles.lbInitials, { color: colors.primary }]}>{initials}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.lbName, { color: colors.foreground }]} numberOfLines={1}>
                    {entry.name}
                  </Text>
                  {entry.exam_type && (
                    <Text style={[styles.lbMeta, { color: colors.mutedForeground }]}>{entry.exam_type}</Text>
                  )}
                </View>
                <View style={styles.lbScoreRow}>
                  <Feather name="zap" size={12} color={colors.accent} />
                  <Text style={[styles.lbScore, { color: colors.accent }]}>
                    {(entry.aura_score ?? 0).toLocaleString()}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      {/* ── Resource Allocation ── */}
      {(data?.resourceAllocation.length ?? 0) > 0 && (
        <Card padding={16} style={{ gap: 12 }}>
          <SectionHeader title="Resource Allocation" />
          <View style={styles.tableHeader}>
            {["Subject", "Q's", "Acc.", "Time", "Avg/Q"].map((h) => (
              <Text key={h} style={[styles.thCell, { color: colors.mutedForeground }]}>{h}</Text>
            ))}
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          {(data?.resourceAllocation ?? []).map((r: ResourceItem) => {
            const meta = SUBJECT_META[r.subject] ?? { color: colors.primary };
            return (
              <View key={r.subject} style={styles.tableRow}>
                <View style={[styles.subjectDot, { backgroundColor: meta.color }]} />
                <Text style={[styles.tdSubject, { color: colors.foreground }]} numberOfLines={1}>
                  {capitalize(r.subject)}
                </Text>
                <Text style={[styles.tdCell, { color: colors.foreground }]}>{r.totalQuestions}</Text>
                <AccuracyBadge pct={r.accuracy} />
                <Text style={[styles.tdCell, { color: colors.mutedForeground }]}>{fmtTime(r.timeSpent)}</Text>
                <Text style={[styles.tdCell, { color: colors.mutedForeground }]}>{fmtTime(r.avgTimePerQ)}</Text>
              </View>
            );
          })}
        </Card>
      )}

      {/* ── Empty / Loading state ── */}
      {!loading && !data && (
        <Card padding={24}>
          <Text style={[styles.emptyMsg, { color: colors.mutedForeground }]}>
            Start solving questions to see your analytics here!
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/solve")}
            style={[styles.startBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.8}
          >
            <Feather name="zap" size={16} color="#fff" />
            <Text style={styles.startBtnTxt}>Start Solving</Text>
          </TouchableOpacity>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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

  qaGrid: { flexDirection: "row", gap: 10 },
  qaBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  qaLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  kpiRow: { flexDirection: "row", gap: 8 },
  kpiCard: { flex: 1, alignItems: "center", gap: 4 },
  kpiValue: { fontSize: 16, fontFamily: "Inter_700Bold" },
  kpiLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },

  qsRow: { flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  qsItem: { alignItems: "center", gap: 8 },
  qsValue: { fontSize: 16, fontFamily: "Inter_700Bold", textAlign: "center" },
  qsTarget: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  qsLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },

  masteryRow: { flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  masteryItem: { alignItems: "center", gap: 6 },
  masteryPct: { fontSize: 14, fontFamily: "Inter_700Bold" },
  masteryLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },

  colTitle: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  chapRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chapName: { fontSize: 11, fontFamily: "Inter_500Medium", flex: 1, marginRight: 4 },
  barTrack: { height: 3, borderRadius: 2, overflow: "hidden" },
  barFill: { height: 3, borderRadius: 2 },

  topicsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  topicChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: "48%",
  },
  topicName: { fontSize: 11, fontFamily: "Inter_500Medium", flex: 1 },
  topicPct: { fontSize: 11, fontFamily: "Inter_700Bold" },

  streakStats: { flexDirection: "row", gap: 20 },
  streakStat: { flexDirection: "row", alignItems: "center", gap: 5 },
  streakStatLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },

  lbRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lbRank: { fontSize: 16, minWidth: 28, textAlign: "center" },
  lbAvatar: { width: 36, height: 36, borderRadius: 18 },
  lbAvatarFallback: { alignItems: "center", justifyContent: "center" },
  lbInitials: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  lbName: { fontSize: 13, fontFamily: "Inter_500Medium" },
  lbMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  lbScoreRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  lbScore: { fontSize: 13, fontFamily: "Inter_700Bold" },

  tableHeader: { flexDirection: "row", alignItems: "center", paddingLeft: 20, gap: 0 },
  thCell: { flex: 1, fontSize: 10, fontFamily: "Inter_600SemiBold", textTransform: "uppercase" },
  divider: { height: StyleSheet.hairlineWidth },
  tableRow: { flexDirection: "row", alignItems: "center", gap: 0, paddingVertical: 4 },
  subjectDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  tdSubject: { width: 80, fontSize: 12, fontFamily: "Inter_500Medium" },
  tdCell: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular" },

  emptyTxt: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  emptyMsg: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 16,
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  startBtnTxt: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
