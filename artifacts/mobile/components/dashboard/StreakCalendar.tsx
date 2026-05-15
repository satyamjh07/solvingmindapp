import React from "react";
import { View, Text, StyleSheet } from "react-native";

interface Props {
  activityMap: Record<string, number>;
  days?: number;
  activeColor?: string;
  inactiveColor?: string;
  textColor?: string;
  todayColor?: string;
}

function isoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

export function StreakCalendar({
  activityMap,
  days = 14,
  activeColor = "#7C3AED",
  inactiveColor = "#1C1C2E",
  textColor = "#666",
  todayColor = "#F59E0B",
}: Props) {
  const today = new Date();
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(isoDate(d));
  }

  const todayStr = isoDate(today);
  const dayLabels = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const rows: string[][] = [];
  for (let i = 0; i < dates.length; i += 7) {
    rows.push(dates.slice(i, i + 7));
  }

  const shortDay = (d: string) => {
    const dt = new Date(d + "T00:00:00");
    return String(dt.getDate());
  };

  const dotColor = (d: string) => {
    if (d === todayStr && activityMap[d]) return todayColor;
    if (d === todayStr) return todayColor + "44";
    if (activityMap[d]) return activeColor;
    return inactiveColor;
  };

  const intensity = (d: string): number => {
    const count = activityMap[d] ?? 0;
    if (!count) return 0;
    if (count < 5) return 0.5;
    if (count < 15) return 0.75;
    return 1;
  };

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        {dayLabels.map((l) => (
          <Text key={l} style={[styles.dayLabel, { color: textColor }]}>
            {l}
          </Text>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((d) => {
            const alpha = intensity(d);
            const bg = d === todayStr
              ? todayColor + (activityMap[d] ? "EE" : "33")
              : activityMap[d]
              ? activeColor + Math.round(alpha * 255).toString(16).padStart(2, "0")
              : inactiveColor;
            return (
              <View key={d} style={[styles.cell, { backgroundColor: bg }]}>
                <Text
                  style={[
                    styles.cellText,
                    {
                      color:
                        d === todayStr || activityMap[d] ? "#fff" : textColor,
                      fontFamily:
                        d === todayStr ? "Inter_700Bold" : "Inter_400Regular",
                    },
                  ]}
                >
                  {shortDay(d)}
                </Text>
              </View>
            );
          })}
          {row.length < 7 &&
            Array.from({ length: 7 - row.length }).map((_, i) => (
              <View key={`pad-${i}`} style={styles.cell} />
            ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 4 },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
    paddingHorizontal: 1,
  },
  dayLabel: {
    width: 36,
    textAlign: "center",
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  row: { flexDirection: "row", gap: 4 },
  cell: {
    flex: 1,
    height: 36,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cellText: { fontSize: 11 },
});
