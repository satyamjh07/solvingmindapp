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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OptionButton } from "@/components/solve/OptionButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { MathText } from "@/components/ui/MathText";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface QuestionOption {
  text: string;
  image?: string;
}

interface Question {
  id: string;
  subject: string;
  chapter: string;
  topic?: string;
  difficulty: string;
  question_text: string;
  question_image_url?: string;
  options: QuestionOption[] | string;
  correct_answer: string;
  explanation?: string;
  type: "mcq" | "integer";
  year?: number;
  shift?: string;
  exam_type?: string;
}

function parseOptions(raw: QuestionOption[] | string): QuestionOption[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [];
}

const SUBJECTS = ["All", "Physics", "Chemistry", "Mathematics", "Biology"];
const DIFFICULTIES = ["All", "Easy", "Medium", "Hard"];
const OPTION_LABELS = ["A", "B", "C", "D"] as const;

async function updateAura(userId: string) {
  if (!isSupabaseConfigured) return;
  const [{ count: totalSolved }, { count: totalCorrect }, { data: profileData }] = await Promise.all([
    supabase.from("user_attempts").select("*", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("user_attempts").select("*", { count: "exact", head: true }).eq("user_id", userId).eq("is_correct", true),
    supabase.from("profiles").select("streak").eq("id", userId).single(),
  ]);
  const solved = totalSolved ?? 0;
  const correct = totalCorrect ?? 0;
  const accuracy = solved > 0 ? (correct / solved) * 100 : 0;
  const streak = profileData?.streak ?? 0;
  const aura = solved * 5 + streak * 25 + accuracy * 2;
  const level = `Level ${Math.floor(aura / 500) + 1}`;
  await supabase
    .from("profiles")
    .update({ aura_score: Math.round(aura), aura_level: level })
    .eq("id", userId);
}

export default function SolveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [activeQ, setActiveQ] = useState<Question | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [integerInput, setIntegerInput] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ correct: 0, wrong: 0 });

  const fetchQuestions = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    setLoading(true);
    let q = supabase.from("questions").select("*").limit(60);
    if (subject !== "All") q = q.ilike("subject", subject);
    if (difficulty !== "All") q = q.eq("difficulty", difficulty.toLowerCase());
    const { data } = await q;
    setQuestions((data ?? []) as Question[]);
    setLoading(false);
  }, [subject, difficulty]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const openQuestion = (q: Question) => {
    setActiveQ(q);
    setSelected(null);
    setIntegerInput("");
    setRevealed(false);
  };

  const handleSelectMCQ = async (idx: number) => {
    if (revealed || activeQ?.type !== "mcq") return;
    setSelected(idx);
    setRevealed(true);
    const correct = String(idx) === activeQ?.correct_answer;
    if (correct) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScore((s) => ({ ...s, correct: s.correct + 1 }));
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
    }
    if (user?.id) {
      await supabase.from("user_attempts").insert({
        user_id: user.id,
        question_id: activeQ!.id,
        selected_answer: String(idx),
        is_correct: correct,
      });
      updateAura(user.id);
    }
  };

  const handleSubmitInteger = async () => {
    if (revealed || activeQ?.type !== "integer") return;
    const correct = integerInput.trim() === activeQ?.correct_answer?.trim();
    setRevealed(true);
    if (correct) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScore((s) => ({ ...s, correct: s.correct + 1 }));
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
    }
    if (user?.id) {
      await supabase.from("user_attempts").insert({
        user_id: user.id,
        question_id: activeQ!.id,
        selected_answer: integerInput.trim(),
        is_correct: correct,
      });
      updateAura(user.id);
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
    const opts = parseOptions(activeQ.options);
    const correctIdx = parseInt(activeQ.correct_answer);
    const isInteger = activeQ.type === "integer";

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.solveHeader, { paddingTop: topInset + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => setActiveQ(null)} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={colors.mutedForeground} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[styles.chapterLabel, { color: colors.mutedForeground }]} numberOfLines={1}>
              {activeQ.chapter}{activeQ.topic ? ` · ${activeQ.topic}` : ""}
            </Text>
          </View>
          <View style={styles.scoreRow}>
            <View style={styles.scoreChip}>
              <Feather name="check-circle" size={13} color={(colors as any).success ?? "#10B981"} />
              <Text style={[styles.scoreNum, { color: (colors as any).success ?? "#10B981" }]}>{score.correct}</Text>
            </View>
            <View style={styles.scoreChip}>
              <Feather name="x-circle" size={13} color={colors.destructive} />
              <Text style={[styles.scoreNum, { color: colors.destructive }]}>{score.wrong}</Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 40, gap: 14 }} showsVerticalScrollIndicator={false}>
          {/* Meta badges */}
          <View style={styles.qMeta}>
            <Badge label={activeQ.subject} variant="primary" />
            <Badge label={activeQ.difficulty} variant="accent" />
            {activeQ.type === "integer" && <Badge label="Integer" variant="muted" />}
            {activeQ.year && <Badge label={String(activeQ.year)} variant="muted" />}
            {activeQ.shift && <Badge label={activeQ.shift} variant="muted" />}
          </View>

          {/* Question text */}
          <Card padding={16}>
            <MathText
              text={activeQ.question_text}
              color={colors.foreground}
              fontSize={15}
            />
          </Card>

          {/* Options for MCQ */}
          {!isInteger && opts.map((opt, idx) => {
            let state: "idle" | "selected" | "correct" | "wrong" = "idle";
            if (revealed) {
              if (idx === correctIdx) state = "correct";
              else if (idx === selected) state = "wrong";
            } else if (idx === selected) {
              state = "selected";
            }
            return (
              <OptionButton
                key={idx}
                label={OPTION_LABELS[idx] ?? String(idx + 1)}
                text={opt.text}
                state={state}
                onPress={() => handleSelectMCQ(idx)}
                disabled={revealed}
              />
            );
          })}

          {/* Integer type input */}
          {isInteger && (
            <View style={{ gap: 10 }}>
              <Text style={[styles.integerLabel, { color: colors.mutedForeground }]}>
                Enter your numerical answer:
              </Text>
              <View style={[styles.integerInputWrap, { borderColor: revealed ? (integerInput.trim() === activeQ.correct_answer ? "#10B981" : colors.destructive) : colors.border, backgroundColor: colors.card }]}>
                <TextInput
                  value={integerInput}
                  onChangeText={setIntegerInput}
                  placeholder="e.g. 42"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.integerInput, { color: colors.foreground }]}
                  keyboardType="numeric"
                  editable={!revealed}
                />
              </View>
              {!revealed && (
                <TouchableOpacity
                  onPress={handleSubmitInteger}
                  disabled={!integerInput.trim()}
                  style={[styles.submitIntBtn, { backgroundColor: integerInput.trim() ? colors.primary : colors.secondary }]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.submitIntTxt, { color: integerInput.trim() ? "#fff" : colors.mutedForeground }]}>
                    Submit Answer
                  </Text>
                </TouchableOpacity>
              )}
              {revealed && (
                <View style={[styles.integerResult, { backgroundColor: integerInput.trim() === activeQ.correct_answer ? "#10B98122" : colors.destructive + "22", borderColor: integerInput.trim() === activeQ.correct_answer ? "#10B98155" : colors.destructive + "55" }]}>
                  <Feather
                    name={integerInput.trim() === activeQ.correct_answer ? "check-circle" : "x-circle"}
                    size={16}
                    color={integerInput.trim() === activeQ.correct_answer ? "#10B981" : colors.destructive}
                  />
                  <Text style={{ color: integerInput.trim() === activeQ.correct_answer ? "#10B981" : colors.destructive, fontFamily: "Inter_500Medium", fontSize: 14 }}>
                    {integerInput.trim() === activeQ.correct_answer ? "Correct!" : `Correct answer: ${activeQ.correct_answer}`}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Explanation */}
          {revealed && activeQ.explanation ? (
            <Card padding={14} style={{ borderLeftWidth: 3, borderLeftColor: colors.accent }}>
              <Text style={[styles.explainTitle, { color: colors.accent }]}>Explanation</Text>
              <Text style={[styles.explainText, { color: colors.foreground }]}>{activeQ.explanation}</Text>
            </Card>
          ) : null}

          {revealed && (
            <TouchableOpacity
              onPress={nextQuestion}
              style={[styles.nextBtn, { backgroundColor: colors.primary, borderRadius: 12 }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.nextBtnText, { color: "#fff" }]}>Next Question</Text>
              <Feather name="arrow-right" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Solver</Text>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>JEE / NEET Previous Year Questions</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: bottomInset + 100, paddingTop: 16 }} showsVerticalScrollIndicator={false}>
        {/* Subject filter */}
        <FlatList
          data={SUBJECTS}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 10 }}
          keyExtractor={(i) => i}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSubject(item)}
              activeOpacity={0.7}
              style={[styles.filterChip, { backgroundColor: subject === item ? colors.primary : colors.secondary, borderColor: subject === item ? colors.primary : colors.border, borderRadius: 100 }]}
            >
              <Text style={[styles.filterChipText, { color: subject === item ? "#fff" : colors.mutedForeground }]}>{item}</Text>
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
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setDifficulty(item)}
              activeOpacity={0.7}
              style={[styles.filterChip, { backgroundColor: difficulty === item ? colors.accent + "33" : colors.muted, borderColor: difficulty === item ? colors.accent : colors.border, borderRadius: 100 }]}
            >
              <Text style={[styles.filterChipText, { color: difficulty === item ? colors.accent : colors.mutedForeground }]}>{item}</Text>
            </TouchableOpacity>
          )}
        />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : questions.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="file-text" size={44} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No questions found</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {isSupabaseConfigured ? "Try a different filter" : "Connect Supabase to load questions"}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, paddingHorizontal: 16 }}>
            {questions.map((q) => (
              <TouchableOpacity key={q.id} onPress={() => openQuestion(q)} activeOpacity={0.75}>
                <Card padding={14} style={styles.qCard}>
                  <View style={styles.qCardTop}>
                    <Badge label={q.subject} variant="primary" />
                    <Badge label={q.difficulty} variant="accent" />
                    {q.type === "integer" && <Badge label="Integer" variant="muted" />}
                    {q.year && <Text style={[styles.qYear, { color: colors.mutedForeground }]}>{q.year}</Text>}
                  </View>
                  <Text style={[styles.qPreview, { color: colors.foreground }]} numberOfLines={2}>
                    {q.question_text}
                  </Text>
                  <View style={styles.qCardBottom}>
                    <Text style={[styles.chapter, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {q.chapter}{q.topic ? ` · ${q.topic}` : ""}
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
  header: { paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  solveHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, gap: 10 },
  backBtn: { padding: 4 },
  chapterLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  scoreRow: { flexDirection: "row", gap: 10 },
  scoreChip: { flexDirection: "row", alignItems: "center", gap: 4 },
  scoreNum: { fontSize: 15, fontFamily: "Inter_700Bold" },
  qMeta: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  qContent: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 26 },
  integerLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  integerInputWrap: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  integerInput: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  submitIntBtn: { height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  submitIntTxt: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  integerResult: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 10, borderWidth: 1 },
  explainTitle: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 },
  explainText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  nextBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 52, gap: 8, marginTop: 4 },
  nextBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  filterChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  emptyState: { alignItems: "center", gap: 12, marginTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  qCard: { gap: 10 },
  qCardTop: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  qYear: { fontSize: 12, fontFamily: "Inter_400Regular", marginLeft: "auto" },
  qPreview: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  qCardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chapter: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
});
