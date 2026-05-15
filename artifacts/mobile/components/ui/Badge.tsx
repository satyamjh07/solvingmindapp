import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

interface BadgeProps {
  label: string;
  variant?: "primary" | "accent" | "streak" | "muted" | "success";
}

export function Badge({ label, variant = "muted" }: BadgeProps) {
  const colors = useColors();

  const bg = {
    primary: colors.primary + "33",
    accent: colors.accent + "33",
    streak: (colors as any).streak + "33",
    muted: colors.muted,
    success: colors.success + "33",
  }[variant];

  const fg = {
    primary: colors.primary,
    accent: colors.accent,
    streak: (colors as any).streak,
    muted: colors.mutedForeground,
    success: (colors as any).success,
  }[variant];

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderRadius: 100 }]}>
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
