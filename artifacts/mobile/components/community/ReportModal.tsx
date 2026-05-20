import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const REASONS = [
  "Spam or self-promotion",
  "Inappropriate content",
  "Misinformation",
  "Harassment or bullying",
  "Off-topic / irrelevant",
  "Other",
];

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  postId?: string;
  commentId?: string;
}

export function ReportModal({ visible, onClose, postId, commentId }: ReportModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleClose = () => {
    setSelected(null);
    setDone(false);
    onClose();
  };

  const handleSubmit = async () => {
    if (!selected || !user?.id || !isSupabaseConfigured) return;
    setSubmitting(true);
    await supabase.from("reports").insert({
      reporter_id: user.id,
      post_id: postId ?? null,
      comment_id: commentId ?? null,
      reason: selected,
      status: "pending",
    });
    setSubmitting(false);
    setDone(true);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <Pressable style={s.backdrop} onPress={handleClose} />
      <View style={[s.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
        <View style={[s.handle, { backgroundColor: colors.border }]} />

        {done ? (
          <View style={s.doneBox}>
            <View style={[s.doneIcon, { backgroundColor: colors.success + "22" }]}>
              <Feather name="check-circle" size={28} color={colors.success} />
            </View>
            <Text style={[s.doneTitle, { color: colors.foreground }]}>Report Submitted</Text>
            <Text style={[s.doneSub, { color: colors.mutedForeground }]}>
              Our moderators will review this {commentId ? "comment" : "post"} shortly.
            </Text>
            <TouchableOpacity
              onPress={handleClose}
              activeOpacity={0.8}
              style={[s.doneBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={s.doneBtnTxt}>Done</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={s.header}>
              <View style={[s.flagBadge, { backgroundColor: colors.destructive + "22" }]}>
                <Feather name="flag" size={16} color={colors.destructive} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.title, { color: colors.foreground }]}>
                  Report {commentId ? "Comment" : "Post"}
                </Text>
                <Text style={[s.sub, { color: colors.mutedForeground }]}>
                  Why are you reporting this?
                </Text>
              </View>
              <TouchableOpacity onPress={handleClose} hitSlop={8}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <View style={s.reasons}>
              {REASONS.map((r) => {
                const active = selected === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setSelected(r)}
                    activeOpacity={0.7}
                    style={[
                      s.reasonRow,
                      {
                        borderColor: active ? colors.destructive + "88" : colors.border,
                        backgroundColor: active ? colors.destructive + "11" : "transparent",
                      },
                    ]}
                  >
                    <View
                      style={[
                        s.radio,
                        {
                          borderColor: active ? colors.destructive : colors.mutedForeground,
                          backgroundColor: active ? colors.destructive : "transparent",
                        },
                      ]}
                    >
                      {active && <View style={s.radioDot} />}
                    </View>
                    <Text style={[s.reasonTxt, { color: active ? colors.foreground : colors.mutedForeground }]}>
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={s.footer}>
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={!selected || submitting}
                activeOpacity={0.85}
                style={[
                  s.submitBtn,
                  { backgroundColor: selected && !submitting ? colors.destructive : colors.secondary },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size={16} color="#fff" />
                ) : (
                  <>
                    <Feather name="flag" size={14} color={selected ? "#fff" : colors.mutedForeground} />
                    <Text style={[s.submitTxt, { color: selected ? "#fff" : colors.mutedForeground }]}>
                      Submit Report
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, marginBottom: 16 },
  flagBadge: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 16, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  reasons: { paddingHorizontal: 16, gap: 8 },
  reasonRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, borderWidth: 1 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" },
  reasonTxt: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  footer: { paddingHorizontal: 16, marginTop: 16 },
  submitBtn: { height: 50, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  submitTxt: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  doneBox: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 8, gap: 12 },
  doneIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  doneSub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 21 },
  doneBtn: { marginTop: 4, paddingHorizontal: 32, paddingVertical: 12, borderRadius: 14 },
  doneBtnTxt: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
