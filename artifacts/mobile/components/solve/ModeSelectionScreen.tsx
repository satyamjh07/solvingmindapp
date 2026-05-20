import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

interface Props {
  onSelectPYQ: () => void;
}

export function ModeSelectionScreen({ onSelectPYQ }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>SOLVER_PROTCOL</Text>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>Sharpen your problem-solving edge</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: bottomInset + 100, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
          SELECT YOUR TRAINING INTERFACE
        </Text>

        {/* PYQ SOLVER - Active */}
        <TouchableOpacity
          onPress={onSelectPYQ}
          activeOpacity={0.8}
          style={[styles.modeCard, { backgroundColor: colors.card, borderColor: colors.primary + "55" }]}
        >
          <View style={[styles.modeIconWrap, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
            <Feather name="zap" size={22} color={colors.primary} />
          </View>
          <Text style={[styles.modeTitle, { color: colors.foreground }]}>PYQ SOLVER</Text>
          <Text style={[styles.modeDesc, { color: colors.mutedForeground }]}>
            Full access to JEE Main & Advanced archive. Original Solving Minds solving layout.
          </Text>
          <TouchableOpacity onPress={onSelectPYQ} activeOpacity={0.8} style={styles.initiateBtn}>
            <Text style={[styles.initiateBtnText, { color: colors.primary }]}>INITIATE</Text>
            <Feather name="chevron-right" size={14} color={colors.primary} />
          </TouchableOpacity>
        </TouchableOpacity>

        {/* BOOKLETS - Locked */}
        <View style={[styles.modeCard, styles.lockedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.modeIconWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Feather name="book-open" size={22} color={colors.mutedForeground} />
          </View>
          <Text style={[styles.modeTitle, { color: colors.mutedForeground }]}>BOOKLETS</Text>
          <Text style={[styles.modeDesc, { color: colors.mutedForeground + "99" }]}>
            Topic-wise modules and study material. Integrations soon.
          </Text>
          <View style={styles.lockedRow}>
            <Feather name="lock" size={11} color={colors.mutedForeground} />
            <Text style={[styles.lockedText, { color: colors.mutedForeground }]}>PROTOCOL LOCKED</Text>
          </View>
        </View>

        {/* MOCK TESTS - Locked */}
        <View style={[styles.modeCard, styles.lockedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.modeIconWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Feather name="bar-chart-2" size={22} color={colors.mutedForeground} />
          </View>
          <Text style={[styles.modeTitle, { color: colors.mutedForeground }]}>MOCK TESTS</Text>
          <Text style={[styles.modeDesc, { color: colors.mutedForeground + "99" }]}>
            Full simulations with ranking systems. In calibration.
          </Text>
          <View style={styles.lockedRow}>
            <Feather name="lock" size={11} color={colors.mutedForeground} />
            <Text style={[styles.lockedText, { color: colors.mutedForeground }]}>PROTOCOL LOCKED</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 3, letterSpacing: 0.3 },
  sectionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 2, marginBottom: 4 },
  modeCard: { borderRadius: 14, borderWidth: 1, padding: 20, gap: 10 },
  lockedCard: { opacity: 0.65 },
  modeIconWrap: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  modeTitle: { fontSize: 20, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  modeDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  initiateBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  initiateBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  lockedText: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 1 },
});
