import { router } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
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

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    if (!email) { setError("Enter your email."); return; }
    setLoading(true);
    const { error: err } = await resetPassword(email.trim());
    setLoading(false);
    if (err) { setError(err.message); } else { setSent(true); }
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top + 20 },
      ]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, paddingHorizontal: 24 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>
            ← Back
          </Text>
        </TouchableOpacity>

        <Text style={[styles.title, { color: colors.foreground }]}>
          Reset Password
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          We'll send a reset link to your email.
        </Text>

        {sent ? (
          <View
            style={[
              styles.successBanner,
              { backgroundColor: (colors as any).success + "22", borderColor: (colors as any).success + "44" },
            ]}
          >
            <Text style={[styles.successText, { color: (colors as any).success }]}>
              Check your email for a reset link!
            </Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={error}
            />
            <Button title="Send Reset Link" onPress={handleReset} loading={loading} />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { marginBottom: 32 },
  backText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 8 },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 32 },
  successBanner: { padding: 16, borderRadius: 12, borderWidth: 1 },
  successText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
