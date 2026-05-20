import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { MathText } from "@/components/ui/MathText";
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
      <View style={{ flex: 1 }}>
        <MathText text={text} color={colors.foreground} fontSize={14} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.5,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    minWidth: 18,
  },
});
