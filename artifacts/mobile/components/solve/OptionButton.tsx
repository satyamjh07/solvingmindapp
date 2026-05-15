import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

import { useColors } from "@/hooks/useColors";

interface OptionButtonProps {
  label: string;
  text: string;
  state: "idle" | "selected" | "correct" | "wrong";
  onPress: () => void;
  disabled?: boolean;
}

export function OptionButton({
  label,
  text,
  state,
  onPress,
  disabled,
}: OptionButtonProps) {
  const colors = useColors();

  const bgColor = {
    idle: colors.secondary,
    selected: colors.primary + "33",
    correct: colors.success + "33",
    wrong: colors.destructive + "22",
  }[state];

  const borderColor = {
    idle: colors.border,
    selected: colors.primary,
    correct: (colors as any).success,
    wrong: colors.destructive,
  }[state];

  const labelColor = {
    idle: colors.mutedForeground,
    selected: colors.primary,
    correct: (colors as any).success,
    wrong: colors.destructive,
  }[state];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      style={[
        styles.option,
        {
          backgroundColor: bgColor,
          borderColor,
          borderRadius: colors.radius,
        },
      ]}
    >
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
      <Text style={[styles.text, { color: colors.foreground }]}>{text}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderWidth: 1.5,
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    minWidth: 20,
  },
  text: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 22,
  },
});
