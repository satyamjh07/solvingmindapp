import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { MathText } from "@/components/ui/MathText";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { FilterState } from "./FilterScreen";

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
  explanation_image_url?: string;
  type: "mcq" | "integer";
  year?: number;
  shift?: string;
  exam_type?: string;
}

type QuestionStatus = "unseen" | "correct" | "wrong" | "skipped";

interface SessionState {
  selected: number | null;
  integerInput: string;
  revealed: boolean;
  status: QuestionStatus;
  previousAttempt?: {
    selected_answer: string;
    is_correct: boolean;
    created_at: string;
  } | null;
  cooldownActive?: boolean;
}

function parseOptions(raw: QuestionOption[] | string): QuestionOption[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw as string);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [];
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;
const COOLDOWN_MS = 12 * 60 * 60 * 1000;

async function updateAura(userId: string) {
  if (!isSupabaseConfigured) return;
  const [{ count: totalSolved }, { count: totalCorrect }, { data: profileData }] = await Promise.all([
    supabase.from("user_attempts").select("*", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("user_attempts").select("*", { count: "exact", head: true }).eq("user_id", userId).eq("is_correct", true),
    supabase.from("profiles").select("streak").eq("user_id", userId).single(),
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
    .eq("user_id", userId);
}

interface Props {
  filters: FilterState;
  exam: string;
  onBack: () => void;
}

export function QuestionSolverScreen({ filters, exam, onBack }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const scrollRef = useRef<ScrollView>(null);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sessionMap, setSessionMap] = useState<Record<string, SessionState>>({});
  const [showSolution, setShowSolution] = useState(false);

  const chapterLabel = filters.chapter ?? "ALL CHAPTERS";

  const fetchQuestions = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    setLoading(true);

    let q = supabase
      .from("questions")
      .select("*")
      .eq("exam_type", "pyq")
      .ilike("subject", filters.subject)
      .limit(100);

    if (filters.chapter) q = q.eq("chapter", filters.chapter);
    if (filters.year !== "ALL") q = q.eq("year", parseInt(filters.year));
    if (filters.difficulty !== "ALL") q = q.eq("difficulty", filters.difficulty.toLowerCase());
    if (filters.questionType === "MCQ") q = q.eq("type", "mcq");
    if (filters.questionType === "NUMERICAL") q = q.eq("type", "integer");

    const { data } = await q;
    const qs = (data ?? []) as Question[];
    setQuestions(qs);

    if (qs.length > 0 && user?.id && isSupabaseConfigured) {
      const ids = qs.map((q) => q.id);
      const cutoff = new Date(Date.now() - COOLDOWN_MS).toISOString();
      const { data: attempts } = await supabase
        .from("user_attempts")
        .select("question_id, selected_answer, is_correct, created_at")
        .eq("user_id", user.id)
        .in("question_id", ids)
        .gte("created_at", cutoff)
        .order("created_at", { ascending: false });

      const latestByQ: Record<string, typeof attempts extends (infer T)[] | null ? T : never> = {};
      if (attempts) {
        for (const a of attempts) {
          if (!latestByQ[a.question_id]) latestByQ[a.question_id] = a;
        }
      }

      const initialMap: Record<string, SessionState> = {};
      for (const q of qs) {
        const prev = latestByQ[q.id];
        if (prev) {
          const isInteger = q.type === "integer";
          const selectedIdx = isInteger ? null : parseInt(prev.selected_answer);
          initialMap[q.id] = {
            selected: isInteger ? null : selectedIdx,
            integerInput: isInteger ? prev.selected_answer : "",
            revealed: true,
            status: prev.is_correct ? "correct" : "wrong",
            previousAttempt: prev,
            cooldownActive: true,
          };
        } else {
          initialMap[q.id] = { selected: null, integerInput: "", revealed: false, status: "unseen" };
        }
      }
      setSessionMap(initialMap);
    }

    setLoading(false);
  }, [filters, user?.id]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  useEffect(() => {
    setShowSolution(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentIdx]);

  const currentQ = questions[currentIdx];
  const currentState = currentQ ? (sessionMap[currentQ.id] ?? { selected: null, integerInput: "", revealed: false, status: "unseen" as QuestionStatus }) : null;

  const updateState = (qId: string, patch: Partial<SessionState>) => {
    setSessionMap((prev) => ({ ...prev, [qId]: { ...(prev[qId] ?? { selected: null, integerInput: "", revealed: false, status: "unseen" }), ...patch } }));
  };

  const handleSelectMCQ = async (idx: number) => {
    if (!currentQ || currentState?.revealed) return;
    const correct = String(idx) === currentQ.correct_answer;
    updateState(currentQ.id, {
      selected: idx,
      revealed: true,
      status: correct ? "correct" : "wrong",
    });
    if (correct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    if (user?.id) {
      await supabase.from("user_attempts").insert({
        user_id: user.id,
        question_id: currentQ.id,
        selected_answer: String(idx),
        is_correct: correct,
      });
      updateAura(user.id);
    }
  };

  const handleSubmitInteger = async () => {
    if (!currentQ || currentState?.revealed || !currentState?.integerInput.trim()) return;
    const answer = currentState.integerInput.trim();
    const correct = answer === currentQ.correct_answer?.trim();
    updateState(currentQ.id, { revealed: true, status: correct ? "correct" : "wrong" });
    if (correct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    if (user?.id) {
      await supabase.from("user_attempts").insert({
        user_id: user.id,
        question_id: currentQ.id,
        selected_answer: answer,
        is_correct: correct,
      });
      updateAura(user.id);
    }
  };

  const handleSkip = () => {
    if (!currentQ || currentState?.revealed) {
      goNext();
      return;
    }
    updateState(currentQ.id, { status: "skipped", revealed: false });
    goNext();
  };

  const goNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const correctCount = Object.values(sessionMap).filter((s) => s.status === "correct").length;
  const wrongCount = Object.values(sessionMap).filter((s) => s.status === "wrong").length;
  const skippedCount = Object.values(sessionMap).filter((s) => s.status === "skipped").length;

  const diffLabel = filters.difficulty === "ALL" ? "ALL" : filters.difficulty.toUpperCase().slice(0, 3);
  const typeLabel = filters.questionType === "ALL" ? "ALL" : filters.questionType;

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading questions...</Text>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.solveHeader, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.solveHeaderTitle, { color: colors.foreground }]}>No Questions Found</Text>
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
          <Feather name="inbox" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No questions match your filters</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Try adjusting difficulty, year, or question type</Text>
          <TouchableOpacity onPress={onBack} style={[styles.backToFilterBtn, { backgroundColor: colors.primary }]}>
            <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 }}>Adjust Filters</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const opts = currentQ ? parseOptions(currentQ.options) : [];
  const correctIdx = currentQ ? parseInt(currentQ.correct_answer) : -1;
  const isInteger = currentQ?.type === "integer";
  const integerCorrect = currentState?.integerInput.trim() === currentQ?.correct_answer?.trim();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.solveHeader, { paddingTop: topInset + 10, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.solveHeaderChapter, { color: colors.foreground }]} numberOfLines={1}>
            {chapterLabel.toUpperCase()}
          </Text>
          <View style={styles.solveHeaderBreadcrumb}>
            <Text style={[styles.breadcrumbChip, { color: colors.mutedForeground }]}>{diffLabel}</Text>
            <Text style={[styles.breadcrumbSep, { color: colors.border }]}>·</Text>
            <Text style={[styles.breadcrumbChip, { color: colors.mutedForeground }]}>{typeLabel}</Text>
          </View>
        </View>
        <View style={styles.scoreRow}>
          <View style={styles.scoreChip}>
            <View style={[styles.scoreDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.scoreNum, { color: colors.success }]}>{correctCount}</Text>
          </View>
          <View style={styles.scoreChip}>
            <View style={[styles.scoreDot, { backgroundColor: colors.destructive }]} />
            <Text style={[styles.scoreNum, { color: colors.destructive }]}>{wrongCount}</Text>
          </View>
          <View style={styles.scoreChip}>
            <View style={[styles.scoreDot, { backgroundColor: colors.streak }]} />
            <Text style={[styles.scoreNum, { color: colors.streak }]}>{skippedCount}</Text>
          </View>
        </View>
      </View>

      {/* Question number grid */}
      <View style={[styles.numGridWrap, { borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 6 }}>
          {questions.map((q, idx) => {
            const st = sessionMap[q.id]?.status ?? "unseen";
            const isCurrent = idx === currentIdx;
            const bg =
              st === "correct" ? colors.success :
              st === "wrong" ? colors.destructive :
              st === "skipped" ? colors.streak :
              isCurrent ? colors.primary :
              colors.secondary;
            const textColor =
              st === "correct" || st === "wrong" || st === "skipped" || isCurrent
                ? "#fff"
                : colors.mutedForeground;
            return (
              <TouchableOpacity
                key={q.id}
                onPress={() => setCurrentIdx(idx)}
                activeOpacity={0.8}
                style={[
                  styles.numCell,
                  {
                    backgroundColor: bg,
                    borderColor: isCurrent ? colors.primary : "transparent",
                    borderWidth: isCurrent ? 2 : 0,
                  },
                ]}
              >
                <Text style={[styles.numCellText, { color: textColor }]}>{idx + 1}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 80, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cooldown notice */}
        {currentState?.cooldownActive && (
          <View style={[styles.cooldownBanner, { backgroundColor: colors.streak + "22", borderColor: colors.streak + "55" }]}>
            <Feather name="clock" size={13} color={colors.streak} />
            <Text style={[styles.cooldownText, { color: colors.streak }]}>
              Showing your last attempt (within 12h cooldown)
            </Text>
          </View>
        )}

        {/* Meta row */}
        <View style={styles.metaRow}>
          <View style={[styles.metaChip, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
            <Text style={[styles.metaChipText, { color: colors.primary }]}>{currentQ?.chapter}</Text>
          </View>
          <View style={[styles.metaChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>{currentQ?.difficulty?.toUpperCase()}</Text>
          </View>
          <View style={[styles.metaChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>{currentQ?.type === "integer" ? "NUMERICAL" : "MCQ"}</Text>
          </View>
          {currentQ?.year && (
            <View style={[styles.metaChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>{currentQ.year}</Text>
            </View>
          )}
        </View>

        {/* Question text */}
        <View style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MathText text={currentQ?.question_text ?? ""} color={colors.foreground} fontSize={15} />
          {currentQ?.question_image_url ? (
            <Image
              source={{ uri: currentQ.question_image_url }}
              style={styles.questionImage}
              contentFit="contain"
            />
          ) : null}
        </View>

        {/* MCQ Options */}
        {!isInteger && opts.map((opt, idx) => {
          let state: "idle" | "selected" | "correct" | "wrong" = "idle";
          if (currentState?.revealed) {
            if (idx === correctIdx) state = "correct";
            else if (idx === currentState.selected) state = "wrong";
          } else if (idx === currentState?.selected) {
            state = "selected";
          }
          return (
            <OptionButton
              key={idx}
              label={OPTION_LABELS[idx] ?? String(idx + 1)}
              text={opt.text}
              state={state}
              onPress={() => handleSelectMCQ(idx)}
              disabled={!!currentState?.revealed}
            />
          );
        })}

        {/* Integer input */}
        {isInteger && (
          <View style={{ gap: 10 }}>
            <Text style={[styles.intLabel, { color: colors.mutedForeground }]}>Enter your numerical answer:</Text>
            <View style={[styles.intInputWrap, {
              borderColor: currentState?.revealed
                ? (integerCorrect ? colors.success : colors.destructive)
                : colors.border,
              backgroundColor: colors.card,
            }]}>
              <TextInput
                value={currentState?.integerInput ?? ""}
                onChangeText={(v) => currentQ && updateState(currentQ.id, { integerInput: v })}
                placeholder="e.g. 42"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.intInput, { color: colors.foreground }]}
                keyboardType="numeric"
                editable={!currentState?.revealed}
              />
            </View>
            {!currentState?.revealed && (
              <TouchableOpacity
                onPress={handleSubmitInteger}
                disabled={!currentState?.integerInput.trim()}
                style={[styles.submitBtn, { backgroundColor: currentState?.integerInput.trim() ? colors.primary : colors.secondary }]}
                activeOpacity={0.8}
              >
                <Text style={[styles.submitBtnText, { color: currentState?.integerInput.trim() ? "#fff" : colors.mutedForeground }]}>
                  Submit Answer
                </Text>
              </TouchableOpacity>
            )}
            {currentState?.revealed && (
              <View style={[styles.intResult, {
                backgroundColor: integerCorrect ? colors.success + "22" : colors.destructive + "22",
                borderColor: integerCorrect ? colors.success + "55" : colors.destructive + "55",
              }]}>
                <Feather name={integerCorrect ? "check-circle" : "x-circle"} size={16} color={integerCorrect ? colors.success : colors.destructive} />
                <Text style={{ color: integerCorrect ? colors.success : colors.destructive, fontFamily: "Inter_500Medium", fontSize: 14 }}>
                  {integerCorrect ? "Correct!" : `Correct answer: ${currentQ?.correct_answer}`}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Solution toggle */}
        {currentState?.revealed && currentQ?.explanation && (
          <TouchableOpacity
            onPress={() => setShowSolution((v) => !v)}
            activeOpacity={0.8}
            style={[styles.solutionToggle, { backgroundColor: colors.accent + "11", borderColor: colors.accent + "33" }]}
          >
            <Feather name="zap" size={14} color={colors.accent} />
            <Text style={[styles.solutionToggleText, { color: colors.accent }]}>
              {showSolution ? "HIDE SOLUTION" : "SHOW SOLUTION"}
            </Text>
            <Feather name={showSolution ? "chevron-up" : "chevron-down"} size={14} color={colors.accent} />
          </TouchableOpacity>
        )}

        {currentState?.revealed && showSolution && currentQ?.explanation && (
          <View style={[styles.solutionCard, { backgroundColor: colors.card, borderColor: colors.accent + "44" }]}>
            <View style={styles.solutionHeader}>
              <Feather name="zap" size={13} color={colors.accent} />
              <Text style={[styles.solutionTitle, { color: colors.accent }]}>SOLUTION</Text>
            </View>
            <MathText text={currentQ.explanation} color={colors.foreground} fontSize={14} />
            {currentQ.explanation_image_url ? (
              <Image
                source={{ uri: currentQ.explanation_image_url }}
                style={styles.questionImage}
                contentFit="contain"
              />
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Bottom action bar */}
      <View style={[styles.actionBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomInset + 66 }]}>
        <TouchableOpacity
          onPress={handleSkip}
          activeOpacity={0.8}
          style={[styles.skipBtn, { borderColor: colors.border }]}
        >
          <Text style={[styles.skipBtnText, { color: colors.mutedForeground }]}>SKIP</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={goNext}
          activeOpacity={0.85}
          disabled={currentIdx >= questions.length - 1}
          style={[styles.nextBtn, { backgroundColor: currentIdx < questions.length - 1 ? colors.primary : colors.secondary }]}
        >
          <Text style={[styles.nextBtnText, { color: currentIdx < questions.length - 1 ? "#fff" : colors.mutedForeground }]}>
            NEXT →
          </Text>
        </TouchableOpacity>

        <Text style={[styles.counter, { color: colors.mutedForeground }]}>
          {currentIdx + 1} / {questions.length}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingText: { fontFamily: "Inter_400Regular", fontSize: 14, marginTop: 12 },
  solveHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, gap: 10 },
  backBtn: { padding: 4 },
  solveHeaderTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  solveHeaderChapter: { fontSize: 13, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  solveHeaderBreadcrumb: { flexDirection: "row", alignItems: "center", gap: 5 },
  breadcrumbChip: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 1 },
  breadcrumbSep: { fontSize: 10 },
  scoreRow: { flexDirection: "row", gap: 8 },
  scoreChip: { flexDirection: "row", alignItems: "center", gap: 4 },
  scoreDot: { width: 7, height: 7, borderRadius: 4 },
  scoreNum: { fontSize: 14, fontFamily: "Inter_700Bold" },
  numGridWrap: { borderBottomWidth: 1 },
  numCell: { width: 30, height: 30, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  numCellText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  cooldownBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 8, borderWidth: 1 },
  cooldownText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  metaChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  metaChipText: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  questionCard: { borderRadius: 12, borderWidth: 1, padding: 16 },
  questionImage: { width: "100%", height: 200, marginTop: 12, borderRadius: 8 },
  intLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  intInputWrap: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  intInput: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  submitBtn: { height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  submitBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  intResult: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 10, borderWidth: 1 },
  solutionToggle: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 10, borderWidth: 1 },
  solutionToggleText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 1, flex: 1 },
  solutionCard: { borderRadius: 12, borderWidth: 1, borderLeftWidth: 3, padding: 16, gap: 10 },
  solutionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  solutionTitle: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  actionBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: 1 },
  skipBtn: { paddingHorizontal: 18, height: 44, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  skipBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  nextBtn: { flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  nextBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  counter: { fontSize: 13, fontFamily: "Inter_500Medium", minWidth: 36, textAlign: "right" },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  backToFilterBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
});
