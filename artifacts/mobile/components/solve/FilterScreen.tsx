import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface ChapterStat {
  chapter: string;
  mcq_count: number;
  integer_count: number;
  total: number;
}

export interface FilterState {
  subject: string;
  chapter: string | null;
  year: string;
  difficulty: string;
  questionType: string;
}

interface Props {
  exam: string;
  onBack: () => void;
  onStartSolving: (filters: FilterState) => void;
}

const SUBJECTS = [
  { id: "physics", label: "PHYSICS", symbol: "Σ" },
  { id: "chemistry", label: "CHEMISTRY", symbol: "Δ" },
  { id: "mathematics", label: "MATHS", symbol: "∫" },
];

const YEARS = ["ALL", "2026", "2025", "2024", "2023"];
const DIFFICULTIES = ["ALL", "EASY", "MED", "HARD"];
const Q_TYPES = ["ALL", "MCQ", "NUMERICAL"];

export function FilterScreen({ exam, onBack, onStartSolving }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const scrollRef = useRef<ScrollView>(null);

  const [subject, setSubject] = useState("physics");
  const [chapter, setChapter] = useState<string | null>(null);
  const [year, setYear] = useState("ALL");
  const [difficulty, setDifficulty] = useState("ALL");
  const [questionType, setQuestionType] = useState("ALL");
  const [chapters, setChapters] = useState<ChapterStat[]>([]);
  const [loadingChapters, setLoadingChapters] = useState(false);

  const examLabel = exam === "jee_mains" ? "JEE MAINS" : exam.toUpperCase();

  const fetchChapters = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoadingChapters(true);
    setChapter(null);

    const { data } = await supabase
      .from("question_stats")
      .select("chapter, mcq_count, integer_count, total")
      .eq("subject", subject)
      .eq("exam_type", "pyq");

    if (data) {
      const map = new Map<string, ChapterStat>();
      for (const row of data) {
        const existing = map.get(row.chapter);
        if (existing) {
          existing.mcq_count += row.mcq_count ?? 0;
          existing.integer_count += row.integer_count ?? 0;
          existing.total += row.total ?? 0;
        } else {
          map.set(row.chapter, {
            chapter: row.chapter,
            mcq_count: row.mcq_count ?? 0,
            integer_count: row.integer_count ?? 0,
            total: row.total ?? 0,
          });
        }
      }
      setChapters(Array.from(map.values()).sort((a, b) => a.chapter.localeCompare(b.chapter)));
    }
    setLoadingChapters(false);
  }, [subject]);

  useEffect(() => { fetchChapters(); }, [fetchChapters]);

  const chapterRefs = { subject: 0, chapter: 300, questions: 650 };

  const scrollTo = (section: "subject" | "chapter" | "questions") => {
    scrollRef.current?.scrollTo({ y: chapterRefs[section], animated: true });
  };

  const canStart = !!chapter;

  const handleStart = () => {
    if (!canStart) return;
    onStartSolving({ subject, chapter, year, difficulty, questionType });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
        <View style={styles.breadcrumb}>
          <TouchableOpacity onPress={() => onBack()}>
            <Text style={[styles.breadcrumbItem, { color: colors.mutedForeground }]}>MODES</Text>
          </TouchableOpacity>
          <Feather name="chevron-right" size={12} color={colors.mutedForeground} />
          <TouchableOpacity onPress={onBack}>
            <Text style={[styles.breadcrumbItem, { color: colors.mutedForeground }]}>EXAMS</Text>
          </TouchableOpacity>
          <Feather name="chevron-right" size={12} color={colors.mutedForeground} />
          <Text style={[styles.breadcrumbItem, { color: colors.foreground }]}>{examLabel}</Text>
        </View>
        <TouchableOpacity style={styles.backRow} onPress={onBack}>
          <Feather name="chevron-left" size={14} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>BACK TO EXAM SELECTION</Text>
        </TouchableOpacity>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
          Target high-yield concepts. Select your focus area to begin the deep-work session.
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 20, paddingBottom: bottomInset + 90, gap: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 01 SELECT SUBJECT */}
        <View style={{ gap: 14 }}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionNum, { backgroundColor: colors.primary + "33", borderColor: colors.primary + "66" }]}>
              <Text style={[styles.sectionNumText, { color: colors.primary }]}>01</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SELECT_SUBJECT</Text>
          </View>
          <View style={styles.subjectRow}>
            {SUBJECTS.map((s) => (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSubject(s.id)}
                activeOpacity={0.8}
                style={[
                  styles.subjectChip,
                  {
                    backgroundColor: subject === s.id ? colors.primary + "22" : colors.card,
                    borderColor: subject === s.id ? colors.primary : colors.border,
                    flex: 1,
                  },
                ]}
              >
                <Text style={[styles.subjectSymbol, { color: subject === s.id ? colors.primary : colors.mutedForeground }]}>
                  {s.symbol}
                </Text>
                <Text style={[styles.subjectLabel, { color: subject === s.id ? colors.foreground : colors.mutedForeground }]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 02 CHOOSE CHAPTER */}
        <View style={{ gap: 14 }}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionNum, { backgroundColor: colors.primary + "33", borderColor: colors.primary + "66" }]}>
              <Text style={[styles.sectionNumText, { color: colors.primary }]}>02</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>CHOOSE_CHAPTER</Text>
            {!chapter && (
              <View style={[styles.noneSelectedBadge, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.noneSelectedText, { color: colors.mutedForeground }]}>NONE SELECTED</Text>
              </View>
            )}
            {chapter && (
              <View style={[styles.noneSelectedBadge, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
                <Text style={[styles.noneSelectedText, { color: colors.primary }]} numberOfLines={1}>
                  {chapter.toUpperCase()}
                </Text>
              </View>
            )}
          </View>

          {loadingChapters ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.chapterGrid}>
              {chapters.map((ch) => (
                <TouchableOpacity
                  key={ch.chapter}
                  onPress={() => setChapter(chapter === ch.chapter ? null : ch.chapter)}
                  activeOpacity={0.8}
                  style={[
                    styles.chapterCard,
                    {
                      backgroundColor: chapter === ch.chapter ? colors.primary + "1A" : colors.card,
                      borderColor: chapter === ch.chapter ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.chapterName, { color: chapter === ch.chapter ? colors.foreground : colors.foreground }]} numberOfLines={2}>
                    {ch.chapter}
                  </Text>
                  <View style={styles.chapterMeta}>
                    {ch.mcq_count > 0 && (
                      <View style={styles.chapterStatRow}>
                        <Feather name="list" size={10} color={colors.mutedForeground} />
                        <Text style={[styles.chapterStatText, { color: colors.mutedForeground }]}>{ch.mcq_count} Q</Text>
                      </View>
                    )}
                    {ch.integer_count > 0 && (
                      <View style={styles.chapterStatRow}>
                        <Feather name="hash" size={10} color={colors.mutedForeground} />
                        <Text style={[styles.chapterStatText, { color: colors.mutedForeground }]}>{ch.integer_count} Q</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* 03 FINE_TUNE */}
        <View style={{ gap: 18 }}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionNum, { backgroundColor: colors.accent + "22", borderColor: colors.accent + "44" }]}>
              <Text style={[styles.sectionNumText, { color: colors.accent }]}>03</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>FINE_TUNE</Text>
          </View>

          {/* EXAM YEARS */}
          <View style={{ gap: 10 }}>
            <Text style={[styles.tuneLabel, { color: colors.mutedForeground }]}>EXAM YEARS</Text>
            <View style={styles.chipRow}>
              {YEARS.map((y) => (
                <TouchableOpacity
                  key={y}
                  onPress={() => setYear(y)}
                  activeOpacity={0.8}
                  style={[
                    styles.tuneChip,
                    {
                      backgroundColor: year === y ? colors.primary + "22" : colors.card,
                      borderColor: year === y ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.tuneChipText, { color: year === y ? colors.primary : colors.mutedForeground }]}>{y}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* DIFFICULTY */}
          <View style={{ gap: 10 }}>
            <Text style={[styles.tuneLabel, { color: colors.mutedForeground }]}>DIFFICULTY</Text>
            <View style={styles.chipRow}>
              {DIFFICULTIES.map((d) => (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDifficulty(d)}
                  activeOpacity={0.8}
                  style={[
                    styles.tuneChip,
                    {
                      backgroundColor: difficulty === d ? colors.primary + "22" : colors.card,
                      borderColor: difficulty === d ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.tuneChipText, { color: difficulty === d ? colors.primary : colors.mutedForeground }]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* QUESTION TYPE */}
          <View style={{ gap: 10 }}>
            <Text style={[styles.tuneLabel, { color: colors.mutedForeground }]}>QUESTION TYPE</Text>
            <View style={styles.chipRow}>
              {Q_TYPES.map((qt) => (
                <TouchableOpacity
                  key={qt}
                  onPress={() => setQuestionType(qt)}
                  activeOpacity={0.8}
                  style={[
                    styles.tuneChip,
                    {
                      backgroundColor: questionType === qt ? colors.primary + "22" : colors.card,
                      borderColor: questionType === qt ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.tuneChipText, { color: questionType === qt ? colors.primary : colors.mutedForeground }]}>{qt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomInset + 66 }]}>
        <View style={styles.bottomNav}>
          <TouchableOpacity onPress={() => scrollTo("subject")} style={styles.bottomNavItem}>
            <Text style={[styles.bottomNavText, { color: colors.mutedForeground }]}>SUBJECT</Text>
            <Text style={[styles.bottomNavValue, { color: colors.foreground }]} numberOfLines={1}>
              {subject.toUpperCase()}
            </Text>
          </TouchableOpacity>
          <View style={[styles.bottomNavDivider, { backgroundColor: colors.border }]} />
          <TouchableOpacity onPress={() => scrollTo("chapter")} style={styles.bottomNavItem}>
            <Text style={[styles.bottomNavText, { color: colors.mutedForeground }]}>CHAPTER</Text>
            <Text style={[styles.bottomNavValue, { color: chapter ? colors.foreground : colors.mutedForeground }]} numberOfLines={1}>
              {chapter ? chapter.slice(0, 14).toUpperCase() : "—"}
            </Text>
          </TouchableOpacity>
          <View style={[styles.bottomNavDivider, { backgroundColor: colors.border }]} />
          <TouchableOpacity onPress={() => scrollTo("questions")} style={styles.bottomNavItem}>
            <Text style={[styles.bottomNavText, { color: colors.mutedForeground }]}>TYPE</Text>
            <Text style={[styles.bottomNavValue, { color: colors.foreground }]}>{questionType}</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={handleStart}
          disabled={!canStart}
          activeOpacity={0.85}
          style={[
            styles.startBtn,
            { backgroundColor: canStart ? colors.primary : colors.secondary },
          ]}
        >
          <Text style={[styles.startBtnText, { color: canStart ? "#fff" : colors.mutedForeground }]}>
            START SOLVING
          </Text>
          {canStart && <Feather name="arrow-right" size={16} color="#fff" />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, gap: 8 },
  breadcrumb: { flexDirection: "row", alignItems: "center", gap: 6 },
  breadcrumbItem: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  backText: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 1 },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionNum: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  sectionNumText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 2, flex: 1 },
  noneSelectedBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, maxWidth: 150 },
  noneSelectedText: { fontSize: 9, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  subjectRow: { flexDirection: "row", gap: 10 },
  subjectChip: { borderRadius: 12, borderWidth: 1.5, padding: 14, alignItems: "center", gap: 6 },
  subjectSymbol: { fontSize: 22, fontFamily: "Inter_700Bold" },
  subjectLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  chapterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chapterCard: { width: "47%", borderRadius: 10, borderWidth: 1, padding: 12, gap: 8 },
  chapterName: { fontSize: 12, fontFamily: "Inter_500Medium", lineHeight: 16 },
  chapterMeta: { flexDirection: "row", gap: 10 },
  chapterStatRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  chapterStatText: { fontSize: 10, fontFamily: "Inter_400Regular" },
  tuneLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tuneChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, borderWidth: 1 },
  tuneChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  bottomBar: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  bottomNav: { flexDirection: "row", alignItems: "center" },
  bottomNavItem: { flex: 1, alignItems: "center", gap: 2 },
  bottomNavText: { fontSize: 9, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5 },
  bottomNavValue: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  bottomNavDivider: { width: 1, height: 28, marginHorizontal: 8 },
  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 46, borderRadius: 10, gap: 8 },
  startBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", letterSpacing: 1 },
});
