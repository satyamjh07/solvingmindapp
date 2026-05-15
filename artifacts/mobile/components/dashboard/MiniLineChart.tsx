import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Line, Circle as SvgCircle, Text as SvgText } from "react-native-svg";

interface Series {
  label: string;
  values: (number | null)[];
  color: string;
}

interface Props {
  dates: string[];
  series: Series[];
  width: number;
  height?: number;
  textColor?: string;
  gridColor?: string;
}

export function MiniLineChart({
  dates,
  series,
  width,
  height = 140,
  textColor = "#666",
  gridColor = "#222",
}: Props) {
  const PAD = { top: 12, bottom: 28, left: 8, right: 8 };
  const chartW = width - PAD.left - PAD.right;
  const chartH = height - PAD.top - PAD.bottom;

  const n = dates.length;
  if (n === 0) return null;

  const xOf = (i: number) => PAD.left + (i / (n - 1 || 1)) * chartW;
  const yOf = (v: number) => PAD.top + chartH - (v / 100) * chartH;

  const shortDate = (d: string) => {
    const parts = d.split("-");
    return parts[2] ? `${parseInt(parts[1])}/${parseInt(parts[2])}` : d;
  };

  const xLabelsEvery = Math.ceil(n / 4);

  return (
    <View>
      <Svg width={width} height={height}>
        {[0, 25, 50, 75, 100].map((v) => (
          <Line
            key={v}
            x1={PAD.left}
            y1={yOf(v)}
            x2={width - PAD.right}
            y2={yOf(v)}
            stroke={gridColor}
            strokeWidth={0.5}
            strokeDasharray="3 3"
          />
        ))}

        {dates.map((d, i) => {
          if (i % xLabelsEvery !== 0 && i !== n - 1) return null;
          return (
            <SvgText
              key={d}
              x={xOf(i)}
              y={height - 6}
              fontSize={9}
              fill={textColor}
              textAnchor="middle"
            >
              {shortDate(d)}
            </SvgText>
          );
        })}

        {series.map((s) =>
          s.values.map((val, i) => {
            if (val === null) return null;
            const next = s.values.slice(i + 1).find((v) => v !== null);
            const nextIdx = s.values.indexOf(next as number, i + 1);
            if (next !== null && next !== undefined && nextIdx !== -1) {
              return (
                <Line
                  key={`${s.label}-${i}`}
                  x1={xOf(i)}
                  y1={yOf(val)}
                  x2={xOf(nextIdx)}
                  y2={yOf(next as number)}
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              );
            }
            return null;
          })
        )}

        {series.map((s) =>
          s.values.map((val, i) => {
            if (val === null) return null;
            return (
              <SvgCircle
                key={`dot-${s.label}-${i}`}
                cx={xOf(i)}
                cy={yOf(val)}
                r={3}
                fill={s.color}
              />
            );
          })
        )}
      </Svg>

      <View style={styles.legend}>
        {series.map((s) => (
          <View key={s.label} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={[styles.legendLabel, { color: textColor }]}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", gap: 12, justifyContent: "center", marginTop: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
