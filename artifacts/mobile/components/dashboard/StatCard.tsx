import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { useColors } from "@/hooks/useColors";

interface StatCardProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string | number;
  iconColor?: string;
  subLabel?: string;
}

export function StatCard({
  icon,
  label,
  value,
  iconColor,
  subLabel,
}: StatCardProps) {
  const colors = useColors();
  return (
    <Card style={styles.card} padding={14}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: (iconColor ?? colors.primary) + "22" },
        ]}
      >
        <Feather
          name={icon}
          size={18}
          color={iconColor ?? colors.primary}
        />
      </View>
      <Text style={[styles.value, { color: colors.foreground }]}>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>
        {label}
      </Text>
      {subLabel && (
        <Text style={[styles.sub, { color: colors.accent }]}>{subLabel}</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: 6 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  value: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  sub: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
});
