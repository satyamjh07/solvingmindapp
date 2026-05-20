import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function Index() {
  const { user, profile, loading } = useAuth();
  const colors = useColors();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!user) return <Redirect href="/auth/login" />;

  // Enforce onboarding for new users or incomplete profiles
  if (!profile?.name || !profile?.stream || !profile?.target_year) {
    return <Redirect href="/auth/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}
