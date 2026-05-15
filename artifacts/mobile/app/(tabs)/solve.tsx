import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OptionButton } from "@/components/solve/OptionButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface Question {
  id: string;
  subject: string;
  chapter: string;
  difficulty: string;
  content: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  year: number;
  type?: string;
}

const SUBJECTS = ["All", "Physics", "Chemistry", "Maths", "Biology"];
const DIFFICULTIES = ["All", "Easy", "Medium", "Hard"];

type OptionKey = "A" | "B" | "C" | "D";

export default function SolveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [activeQ, setActiveQ] = useState<Question | null>(null);
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ correct: 0, wrong: 0 });

  const fetchQuestions = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    setLoading(true);
    let q = supabase.from("questions").select("*").eq("is_active", true).limit(50);
    if (subject !== "All") q = q.eq("subject", subject);
    if (difficulty !== "All") q = q.eq("difficulty", difficulty);
    const { data } = await q;
    setQuestions(data ?? []);
    setLoading(false);
  }, [subject, difficulty]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const openQuestion = (q: Question) => {
    setActiveQ(q);
    setSelected(null);
    setRevealed(false);
  };

  const handleSelect = async (opt: OptionKey) => {
    if (revealed) return;
    setSelected(opt);
    setRevealed(true);
    const correct = opt === activeQ?.correct_option;
    if (correct) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScore((s) => ({ ...s, correct: s.correct + 1 }));
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
    }

    if (profile?.user_id && isSupabaseConfigured) {
      await supabase.from("attempts").insert({
        user_id: profile.user_id,
        question_id: activeQ?.id,
        selected_option: opt,
        is_correct: correct,
        time_taken: 0,
      });
    }
  };

  const nextQuestion = () => {
    if (!activeQ) return;
    const idx = questions.indexOf(activeQ);
    const next = questions[idx + 1];
    if (next) openQuestion(next);
    else setActiveQ(null);
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  if (activeQ) {
    const opts: { key: OptionKey; text: string }[] = [
      { key: "A", text: activeQ.option_a },
      { key: "B", text: activeQ.option_b },
      { key: "C", text: activeQ.option_c },
      { key: "D", text: activeQ.option_d },
    ];

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.solveHeader,
            {
              paddingTop: topInset + 12,
              backgroundColor: colors.card,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveQ(null)}
            style={styles.backBtn}
          >
            <Feather name="x" size={22} color={colors.mutedForeground} />
          </TouchableOpacity>
          <View style={styles.scoreRow}>
            <View style={styles.scoreChip}>
              <Feather name="check" size={12} color={(colors as any).success} />
              <Text style={[styles.scoreNum, { color: (colors as any).success }]}>
                {score.correct}
              </Text>
            </View>
            <View style={styles.scoreChip}>
              <Feather name="x" size={12} color={colors.destructive} />
              <Text style={[styles.scoreNum, { color: colors.destructive }]}>
                {score.wrong}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: bottomInset + 40,
            gap: 12,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.qMeta}>
            <Badge label={activeQ.subject} variant="primary" />
            <Badge label={activeQ.difficulty} variant="accent" />
            {activeQ.year && (
              <Badge label={String(activeQ.year)} variant="muted" />
            )}
          </View>

          <Card padding={16}>
            <Text style={[styles.qContent, { color: colors.foreground }]}>
              {activeQ.content}
            </Text>
          </Card>

          {opts.map((opt) => {
            let state: "idle" | "selected" | "correct" | "wrong" = "idle";
            if (revealed) {
              if (opt.key === activeQ.correct_option) state = "correct";
              else if (opt.key === selected) state = "wrong";
            } else if (opt.key === selected) {
              state = "selected";
            }
            return (
              <OptionButton
                key={opt.key}
                label={opt.key}
                text={opt.text}
                state={state}
                onPress={() => handleSelect(opt.key)}
                disabled={revealed}
              />
            );
          })}

          {revealed && (
            <TouchableOpacity
              onPress={nextQuestion}
              style={[styles.nextBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.nextBtnText, { color: colors.primaryForeground }]}>
                Next Question
              </Text>
              <Feather name="arrow-right" size={16} color={colors.primaryForeground} />
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset + 12,
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          Solver
        </Text>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
          JEE / NEET Previous Year Questions
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingBottom: bottomInset + 100,
          paddingTop: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Subject filter */}
        <FlatList
          data={SUBJECTS}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 12 }}
          keyExtractor={(i) => i}
          scrollEnabled
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSubject(item)}
              activeOpacity={0.7}
              style={[
                styles.filterChip,
                {
                  backgroundColor: subject === item ? colors.primary : colors.secondary,
                  borderColor: subject === item ? colors.primary : colors.border,
                  borderRadius: 100,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  {
                    color: subject === item ? colors.primaryForeground : colors.mutedForeground,
                  },
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />

        {/* Difficulty filter */}
        <FlatList
          data={DIFFICULTIES}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 20 }}
          keyExtractor={(i) => i}
          scrollEnabled
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setDifficulty(item)}
              activeOpacity={0.7}
              style={[
                styles.filterChip,
                {
                  backgroundColor: difficulty === item ? colors.accent + "33" : colors.muted,
                  borderColor: difficulty === item ? colors.accent : colors.border,
                  borderRadius: 100,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: difficulty === item ? colors.accent : colors.mutedForeground },
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : questions.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="file-text" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No questions found
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {isSupabaseConfigured
                ? "Try a different filter"
                : "Connect Supabase to load questions"}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, paddingHorizontal: 16 }}>
            {questions.map((q) => (
              <TouchableOpacity
                key={q.id}
                onPress={() => openQuestion(q)}
                activeOpacity={0.7}
              >
                <Card padding={14} style={styles.qCard}>
                  <View style={styles.qCardTop}>
                    <Badge label={q.subject} variant="primary" />
                    <Badge label={q.difficulty} variant="accent" />
                    {q.year && (
                      <Text style={[styles.qYear, { color: colors.mutedForeground }]}>
                        {q.year}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[styles.qPreview, { color: colors.foreground }]}
                    numberOfLines={2}
                  >
                    {q.content}
                  </Text>
                  <View style={styles.qCardBottom}>
                    <Text style={[styles.chapter, { color: colors.mutedForeground }]}>
                      {q.chapter}
                    </Text>
                    <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  solveHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  scoreRow: { flexDirection: "row", gap: 12 },
  scoreChip: { flexDirection: "row", alignItems: "center", gap: 4 },
  scoreNum: { fontSize: 16, fontFamily: "Inter_700Bold" },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  emptyState: { alignItems: "center", gap: 12, marginTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  qCard: { gap: 10 },
  qCardTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  qYear: { fontSize: 12, fontFamily: "Inter_400Regular", marginLeft: "auto" },
  qPreview: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  qCardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chapter: { fontSize: 12, fontFamily: "Inter_400Regular" },
  qMeta: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  qContent: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 24 },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 50,
    gap: 8,
    marginTop: 8,
  },
  nextBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
