import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function SignupScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [examType, setExamType] = useState<"JEE" | "NEET">("JEE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignup = async () => {
    if (!name || !email || !password) {
      setError("Please fill in all fields.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError("");
    setLoading(true);
    const { error: err } = await signUp(email.trim(), password, name.trim(), examType);
    setLoading(false);
    if (err) {
      setError(err.message ?? "Sign up failed.");
    } else {
      router.replace("/(tabs)");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.accent + "22", "transparent"]}
        style={styles.glow}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Text style={[styles.backText, { color: colors.mutedForeground }]}>
              ← Back
            </Text>
          </TouchableOpacity>

          <Text style={[styles.title, { color: colors.foreground }]}>
            Join the Protocol
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Begin your JEE / NEET preparation journey
          </Text>

          <View style={styles.form}>
            <Input
              label="Full Name"
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              autoCapitalize="words"
            />
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Min 6 characters"
              secureTextEntry
              error={error}
            />

            <View style={styles.examSection}>
              <Text style={[styles.examLabel, { color: colors.mutedForeground }]}>
                Target Exam
              </Text>
              <View style={styles.examRow}>
                {(["JEE", "NEET"] as const).map((e) => (
                  <TouchableOpacity
                    key={e}
                    onPress={() => setExamType(e)}
                    activeOpacity={0.7}
                    style={[
                      styles.examOption,
                      {
                        backgroundColor:
                          examType === e ? colors.primary + "33" : colors.secondary,
                        borderColor:
                          examType === e ? colors.primary : colors.border,
                        borderRadius: colors.radius,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.examOptionText,
                        {
                          color: examType === e ? colors.primary : colors.mutedForeground,
                        },
                      ]}
                    >
                      {e}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Button title="Create Account" onPress={handleSignup} loading={loading} />

            <View style={styles.loginRow}>
              <Text style={[styles.loginText, { color: colors.mutedForeground }]}>
                Already have an account?{" "}
              </Text>
              <TouchableOpacity onPress={() => router.back()}>
                <Text style={[styles.loginLink, { color: colors.primary }]}>
                  Sign in
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  glow: {
    position: "absolute",
    top: -50,
    right: -100,
    width: 350,
    height: 350,
    borderRadius: 175,
  },
  content: { paddingHorizontal: 24 },
  backBtn: { marginBottom: 24 },
  backText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 8 },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 32 },
  form: { gap: 16 },
  examSection: { gap: 8 },
  examLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  examRow: { flexDirection: "row", gap: 12 },
  examOption: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  examOptionText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  loginRow: { flexDirection: "row", justifyContent: "center", marginTop: 4 },
  loginText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  loginLink: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
