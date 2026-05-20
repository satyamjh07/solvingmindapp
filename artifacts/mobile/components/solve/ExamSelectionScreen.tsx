import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

interface Props {
  onBack: () => void;
  onSelectExam: (exam: string) => void;
}

const EXAMS = [
  {
    id: "jee_mains",
    name: "JEE MAIN",
    icon: "user" as const,
    desc: "Complete archive of JEE Main past year questions (2023–2026). Calibrated with chapter-wise micro analytics and custom solving modes.",
    active: true,
    badge: "ACTIVE ENGINE",
  },
  {
    id: "jee_advanced",
    name: "JEE ADVANCED",
    icon: "award" as const,
    desc: "High-difficulty multi-correct and numerical problems from IIT-JEE Advanced. Coming soon.",
    active: false,
    badge: "COMING SOON",
  },
  {
    id: "neet",
    name: "NEET (UG)",
    icon: "activity" as const,
    desc: "High-speed biological & chemical entry drills. Authentic negative marking mock tests and error notebooks.",
    active: false,
    badge: "COMING SOON",
  },
  {
    id: "bitsat",
    name: "BITSAT",
    icon: "zap" as const,
    desc: "Speed-accuracy optimiser focusing on rapid mathematical drills, logical reasoning, and English proficiency modules.",
    active: false,
    badge: "COMING SOON",
  },
];

export function ExamSelectionScreen({ onBack, onSelectExam }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
        <View style={styles.breadcrumb}>
          <TouchableOpacity onPress={onBack}>
            <Text style={[styles.breadcrumbItem, { color: colors.mutedForeground }]}>MODES</Text>
          </TouchableOpacity>
          <Feather name="chevron-right" size={12} color={colors.mutedForeground} />
          <Text style={[styles.breadcrumbItem, { color: colors.foreground }]}>EXAM SELECTION</Text>
        </View>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>EXAM SELECTION PORTAL</Text>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
          Select your target qualification. Solving Minds provides authentic past-year exam simulation engines calibrated to the latest syllabus standards.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: bottomInset + 100, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {EXAMS.map((exam) => (
          <TouchableOpacity
            key={exam.id}
            onPress={() => exam.active && onSelectExam(exam.id)}
            activeOpacity={exam.active ? 0.8 : 1}
            style={[
              styles.examCard,
              {
                backgroundColor: colors.card,
                borderColor: exam.active ? colors.primary + "44" : colors.border,
                opacity: exam.active ? 1 : 0.65,
              },
            ]}
          >
            <View style={styles.examCardTop}>
              <View style={[styles.examIconWrap, { backgroundColor: exam.active ? colors.primary + "22" : colors.secondary, borderColor: exam.active ? colors.primary + "44" : colors.border }]}>
                <Feather name={exam.icon} size={20} color={exam.active ? colors.primary : colors.mutedForeground} />
              </View>
              <View style={[styles.examBadge, { backgroundColor: exam.active ? "#10B98122" : colors.secondary, borderColor: exam.active ? "#10B98155" : colors.border }]}>
                <View style={[styles.badgeDot, { backgroundColor: exam.active ? "#10B981" : colors.mutedForeground }]} />
                <Text style={[styles.badgeText, { color: exam.active ? "#10B981" : colors.mutedForeground }]}>
                  {exam.badge}
                </Text>
              </View>
            </View>

            <Text style={[styles.examName, { color: exam.active ? colors.foreground : colors.mutedForeground }]}>
              {exam.name}
            </Text>
            <Text style={[styles.examDesc, { color: colors.mutedForeground }]}>
              {exam.desc}
            </Text>

            {exam.active ? (
              <View style={styles.initiateRow}>
                <Text style={[styles.initiateText, { color: colors.primary }]}>INITIATE SESSION</Text>
                <Feather name="chevron-right" size={14} color={colors.primary} />
              </View>
            ) : (
              <View style={styles.lockedRow}>
                <Feather name="lock" size={11} color={colors.mutedForeground} />
                <Text style={[styles.lockedText, { color: colors.mutedForeground }]}>PROTOCOL LOCKED</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, gap: 8 },
  breadcrumb: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  breadcrumbItem: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5 },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: 0.5, lineHeight: 28 },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  examCard: { borderRadius: 14, borderWidth: 1, padding: 18, gap: 10 },
  examCardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  examIconWrap: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  examBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100, borderWidth: 1 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  examName: { fontSize: 18, fontFamily: "Inter_700Bold", letterSpacing: 0.3 },
  examDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  initiateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  initiateText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  lockedText: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 1 },
});
