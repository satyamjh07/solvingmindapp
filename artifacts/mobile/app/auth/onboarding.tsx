import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";

const CLASS_OPTIONS = ["CLASS 11", "CLASS 12", "DROPPER"] as const;
const YEAR_OPTIONS = ["2025", "2026", "2027", "2028", "2029"] as const;
const EXAM_OPTIONS = ["JEE", "NEET"] as const;

type ClassOption = typeof CLASS_OPTIONS[number];
type YearOption = typeof YEAR_OPTIONS[number];
type ExamOption = typeof EXAM_OPTIONS[number];

function OptionPicker<T extends string>({
  label,
  options,
  selected,
  onSelect,
  colors,
}: {
  label: string;
  options: readonly T[];
  selected: T | "";
  onSelect: (v: T) => void;
  colors: any;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={[ob.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((opt) => {
          const active = selected === opt;
          return (
            <TouchableOpacity
              key={opt}
              onPress={() => onSelect(opt)}
              activeOpacity={0.75}
              style={[
                ob.optBtn,
                {
                  backgroundColor: active ? colors.primary : colors.secondary,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[ob.optTxt, { color: active ? "#fff" : colors.mutedForeground }]}>
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, refreshProfile, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    router.replace("/auth/login");
  };

  const [name, setName] = useState("");
  const [classOption, setClassOption] = useState<ClassOption | "">("");
  const [targetYear, setTargetYear] = useState<YearOption | "">("");
  const [examType, setExamType] = useState<ExamOption | "">("");
  const [bio, setBio] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canSubmit =
    name.trim().length >= 2 &&
    classOption !== "" &&
    targetYear !== "" &&
    examType !== "" &&
    !submitting;

  const handleInit = async () => {
    if (!user?.id || !canSubmit) return;
    setSubmitting(true);
    setError("");

    const { error: upsertErr } = await supabase.from("profiles").upsert({
      id: user.id,
      name: name.trim(),
      stream: classOption,
      target_year: targetYear,
      exam_type: examType,
      bio: bio.trim() || "A fresh mind ready to solve.",
      aura_score: 0,
      aura_level: "Level 1",
      streak: 0,
    });

    if (upsertErr) {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
      return;
    }

    await refreshProfile();
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView
      style={[ob.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          ob.scroll,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo + heading */}
        <View style={ob.heroSection}>
          <Image
            source={require("../../assets/images/icon.png")}
            style={ob.logo}
            contentFit="contain"
          />
          <Text style={[ob.heroTitle, { color: colors.foreground }]}>
            Initialize Your{"\n"}Command Center
          </Text>
          <Text style={[ob.heroSub, { color: colors.mutedForeground }]}>
            Set up your profile to unlock your personalized study mission
          </Text>
        </View>

        {/* Progress indicator */}
        <View style={[ob.progressBar, { backgroundColor: colors.border }]}>
          <View style={[ob.progressFill, { backgroundColor: colors.primary, width: canSubmit ? "100%" : "40%" }]} />
        </View>

        {/* Form */}
        <View style={{ gap: 24 }}>
          {/* Name */}
          <View style={{ gap: 8 }}>
            <Text style={[ob.fieldLabel, { color: colors.mutedForeground }]}>Your Full Name *</Text>
            <View style={[ob.inputWrap, { borderColor: name.trim().length >= 2 ? colors.primary : colors.border, backgroundColor: colors.card }]}>
              <Feather name="user" size={16} color={colors.mutedForeground} />
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Aryan Sharma"
                placeholderTextColor={colors.mutedForeground}
                style={[ob.input, { color: colors.foreground }]}
                autoCapitalize="words"
                returnKeyType="next"
                maxLength={50}
              />
            </View>
          </View>

          {/* Class */}
          <OptionPicker
            label="Your Class / Status *"
            options={CLASS_OPTIONS}
            selected={classOption}
            onSelect={setClassOption}
            colors={colors}
          />

          {/* Exam */}
          <OptionPicker
            label="Target Exam *"
            options={EXAM_OPTIONS}
            selected={examType}
            onSelect={setExamType}
            colors={colors}
          />

          {/* Target Year */}
          <OptionPicker
            label="Target Year *"
            options={YEAR_OPTIONS}
            selected={targetYear}
            onSelect={setTargetYear}
            colors={colors}
          />

          {/* Bio */}
          <View style={{ gap: 8 }}>
            <Text style={[ob.fieldLabel, { color: colors.mutedForeground }]}>
              Bio <Text style={{ fontFamily: "Inter_400Regular" }}>(optional)</Text>
            </Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Tell the community about yourself…"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                ob.bioInput,
                { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card },
              ]}
              maxLength={200}
            />
          </View>

          {error ? (
            <View style={[ob.errorBox, { backgroundColor: colors.destructive + "22", borderColor: colors.destructive + "55" }]}>
              <Feather name="alert-circle" size={14} color={colors.destructive} />
              <Text style={[ob.errorTxt, { color: colors.destructive }]}>{error}</Text>
            </View>
          ) : null}

          {/* Submit */}
          <TouchableOpacity
            onPress={handleInit}
            disabled={!canSubmit}
            activeOpacity={0.85}
            style={[
              ob.submitBtn,
              { backgroundColor: canSubmit ? colors.primary : colors.secondary },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="zap" size={18} color={canSubmit ? "#fff" : colors.mutedForeground} />
                <Text style={[ob.submitTxt, { color: canSubmit ? "#fff" : colors.mutedForeground }]}>
                  Initialize Command Center
                </Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={[ob.footerNote, { color: colors.mutedForeground }]}>
            You can update these details later from your Profile settings
          </Text>

          <TouchableOpacity onPress={handleSignOut} activeOpacity={0.7} style={ob.signOutBtn}>
            <Feather name="log-out" size={14} color={colors.mutedForeground} />
            <Text style={[ob.signOutTxt, { color: colors.mutedForeground }]}>
              Sign out & use a different account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const ob = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 24, gap: 28 },
  heroSection: { alignItems: "center", gap: 14 },
  logo: { width: 72, height: 72, borderRadius: 16 },
  heroTitle: { fontSize: 28, fontFamily: "Inter_700Bold", textAlign: "center", lineHeight: 38 },
  heroSub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  progressBar: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 12, borderWidth: 1.5 },
  input: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  optBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5 },
  optTxt: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  bioInput: { paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_400Regular", borderRadius: 12, borderWidth: 1, minHeight: 90, textAlignVertical: "top", lineHeight: 22 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 10, borderWidth: 1 },
  errorTxt: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular" },
  submitBtn: { height: 56, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  submitTxt: { fontSize: 16, fontFamily: "Inter_700Bold" },
  footerNote: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 18 },
  signOutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 12 },
  signOutTxt: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
