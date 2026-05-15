import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface Level {
  name: string;
  minAura: number;
  maxAura: number;
  color: string;
}

const LEVELS: Level[] = [
  { name: "Initiate", minAura: 0, maxAura: 500, color: "#6B7280" },
  { name: "Apprentice", minAura: 500, maxAura: 1500, color: "#06B6D4" },
  { name: "Adept", minAura: 1500, maxAura: 3000, color: "#10B981" },
  { name: "Scholar", minAura: 3000, maxAura: 6000, color: "#7C3AED" },
  { name: "Expert", minAura: 6000, maxAura: 12000, color: "#F59E0B" },
  { name: "Master", minAura: 12000, maxAura: 25000, color: "#EF4444" },
  { name: "Grandmaster", minAura: 25000, maxAura: Infinity, color: "#F97316" },
];

function getCurrentLevel(aura: number): Level {
  return LEVELS.findLast((l) => aura >= l.minAura) ?? LEVELS[0];
}

export default function LevelUpScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [rank, setRank] = useState<number | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);

  const aura = profile?.aura_score ?? 0;
  const currentLevel = getCurrentLevel(aura);
  const nextLevel = LEVELS[LEVELS.indexOf(currentLevel) + 1];
  const progress = nextLevel
    ? ((aura - currentLevel.minAura) / (nextLevel.minAura - currentLevel.minAura)) * 100
    : 100;

  useEffect(() => {
    if (!isSupabaseConfigured || !profile?.user_id) {
      setLoading(false);
      return;
    }
    Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact" })
        .gt("aura_score", aura),
      supabase
        .from("profiles")
        .select("id", { count: "exact" }),
    ]).then(([rankRes, totalRes]) => {
      setRank((rankRes.count ?? 0) + 1);
      setTotalUsers(totalRes.count ?? 0);
      setLoading(false);
    });
  }, [profile]);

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
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: colors.foreground }]}>
        Level Up
      </Text>

      {/* Level Card */}
      <Card padding={24} style={styles.levelCard}>
        <LinearGradient
          colors={[currentLevel.color + "33", "transparent"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.levelBadge}>
          <View
            style={[
              styles.levelIcon,
              { backgroundColor: currentLevel.color + "22", borderColor: currentLevel.color + "55" },
            ]}
          >
            <Feather name="award" size={32} color={currentLevel.color} />
          </View>
          <View>
            <Text style={[styles.levelName, { color: currentLevel.color }]}>
              {currentLevel.name}
            </Text>
            <Text style={[styles.auraValue, { color: colors.foreground }]}>
              {aura.toLocaleString()} Aura
            </Text>
          </View>
        </View>

        {nextLevel && (
          <View style={styles.progressSection}>
            <View style={styles.progressLabels}>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                Next: {nextLevel.name}
              </Text>
              <Text style={[styles.progressPct, { color: currentLevel.color }]}>
                {Math.round(progress)}%
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(progress, 100)}%` as any, backgroundColor: currentLevel.color },
                ]}
              />
            </View>
            <Text style={[styles.progressSub, { color: colors.mutedForeground }]}>
              {(nextLevel.minAura - aura).toLocaleString()} aura to {nextLevel.name}
            </Text>
          </View>
        )}

        {!nextLevel && (
          <Text style={[styles.maxLevel, { color: currentLevel.color }]}>
            Maximum level reached!
          </Text>
        )}
      </Card>

      {/* Stats Row */}
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View style={styles.statsRow}>
          <Card padding={16} style={styles.statBox}>
            <Feather name="trending-up" size={20} color={colors.accent} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {rank != null ? `#${rank}` : "--"}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Global Rank
            </Text>
          </Card>
          <Card padding={16} style={styles.statBox}>
            <Feather name="users" size={20} color={colors.primary} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {totalUsers.toLocaleString()}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Total Users
            </Text>
          </Card>
          <Card padding={16} style={styles.statBox}>
            <Feather name="flame" size={20} color={(colors as any).streak} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {profile?.streak ?? 0}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Day Streak
            </Text>
          </Card>
        </View>
      )}

      {/* All Levels */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        All Levels
      </Text>
      {LEVELS.map((level, i) => {
        const isUnlocked = aura >= level.minAura;
        const isCurrent = level.name === currentLevel.name;
        return (
          <Card
            key={level.name}
            padding={14}
            style={[styles.levelRow, isCurrent && { borderColor: level.color }]}
          >
            <View
              style={[
                styles.levelNum,
                {
                  backgroundColor: isUnlocked ? level.color + "22" : colors.muted,
                  borderColor: isUnlocked ? level.color + "44" : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.levelNumText,
                  { color: isUnlocked ? level.color : colors.mutedForeground },
                ]}
              >
                {i + 1}
              </Text>
            </View>
            <View style={styles.levelInfo}>
              <Text
                style={[
                  styles.levelRowName,
                  { color: isUnlocked ? colors.foreground : colors.mutedForeground },
                ]}
              >
                {level.name}
              </Text>
              <Text style={[styles.levelRange, { color: colors.mutedForeground }]}>
                {level.minAura.toLocaleString()}
                {level.maxAura !== Infinity
                  ? ` – ${level.maxAura.toLocaleString()}`
                  : "+"}
                {" "}aura
              </Text>
            </View>
            {isCurrent && (
              <View
                style={[
                  styles.currentBadge,
                  { backgroundColor: level.color + "22" },
                ]}
              >
                <Text style={[styles.currentText, { color: level.color }]}>
                  Current
                </Text>
              </View>
            )}
            {isUnlocked && !isCurrent && (
              <Feather name="check-circle" size={18} color={(colors as any).success} />
            )}
            {!isUnlocked && (
              <Feather name="lock" size={16} color={colors.mutedForeground} />
            )}
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  levelCard: { overflow: "hidden", gap: 20 },
  levelBadge: { flexDirection: "row", alignItems: "center", gap: 16 },
  levelIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  levelName: { fontSize: 20, fontFamily: "Inter_700Bold" },
  auraValue: { fontSize: 15, fontFamily: "Inter_500Medium", marginTop: 2 },
  progressSection: { gap: 8 },
  progressLabels: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  progressPct: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  maxLevel: { fontSize: 14, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  statsRow: { flexDirection: "row", gap: 12 },
  statBox: { flex: 1, alignItems: "center", gap: 6 },
  statValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  levelRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  levelNum: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  levelNumText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  levelInfo: { flex: 1 },
  levelRowName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  levelRange: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  currentBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  currentText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
