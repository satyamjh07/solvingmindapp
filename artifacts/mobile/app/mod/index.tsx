import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const MOD_TABS = ["Reports", "Posts", "Tickets"] as const;
type ModTab = (typeof MOD_TABS)[number];

function timeStr(date: string) {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// ── Reports Tab ───────────────────────────────────────────────────────────────

interface Report {
  id: string; reporter_id: string; post_id?: string; comment_id?: string;
  reason: string; status: string; created_at: string;
  reporter?: { name: string };
  post?: { id: string; content: string; title?: string; profiles?: { name: string } };
  comment?: { id: string; content: string; profiles?: { name: string } };
}

function ReportsTab() {
  const colors = useColors();
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionModal, setActionModal] = useState<{ report: Report; type: "dismiss" | "delete" } | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetch = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase
      .from("reports")
      .select("*, reporter:profiles!reporter_id(name), post:posts(id,content,title,profiles(name)), comment:comments(id,content,profiles(name))")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    setReports((data ?? []) as Report[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const handleAction = async () => {
    if (!actionModal || !user?.id || !note.trim()) return;
    const { report, type } = actionModal;
    setSubmitting(true);
    if (type === "delete") {
      if (report.post_id) await supabase.from("posts").delete().eq("id", report.post_id);
      if (report.comment_id) await supabase.from("comments").delete().eq("id", report.comment_id);
    }
    await supabase.from("reports").update({
      status: type === "dismiss" ? "dismissed" : "resolved",
      resolved_by: user.id,
      admin_note: note.trim(),
    }).eq("id", report.id);
    setReports((prev) => prev.filter((r) => r.id !== report.id));
    setActionModal(null);
    setNote("");
    setSubmitting(false);
  };

  if (loading) return <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />;

  return (
    <>
      {reports.length === 0 ? (
        <View style={m.emptyBox}>
          <Feather name="flag" size={32} color={colors.mutedForeground} />
          <Text style={[m.emptyTxt, { color: colors.mutedForeground }]}>No pending reports</Text>
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 14, gap: 12 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const content = item.post?.content ?? item.comment?.content;
            const author = item.post?.profiles?.name ?? item.comment?.profiles?.name ?? "Unknown";
            return (
              <View style={[m.reportCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={m.reportHeader}>
                  <View style={[m.iconBox, { backgroundColor: colors.destructive + "22" }]}>
                    <Feather name="flag" size={13} color={colors.destructive} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[m.boldTxt, { color: colors.foreground }]}>Reported by {item.reporter?.name ?? "Unknown"}</Text>
                    <Text style={[m.subtleTxt, { color: colors.destructive }]}>Reason: {item.reason}</Text>
                  </View>
                </View>
                <Text style={[m.subtleTxt, { color: colors.mutedForeground }]}>{timeStr(item.created_at)}</Text>
                {content && (
                  <View style={[m.contentBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[m.subtleTxt, { color: colors.mutedForeground, marginBottom: 2 }]}>
                      {item.post ? `Post by ${author}` : `Comment by ${author}`}
                    </Text>
                    <Text style={[m.bodyTxt, { color: colors.foreground }]} numberOfLines={4}>{content}</Text>
                  </View>
                )}
                <View style={m.actionRow}>
                  <TouchableOpacity onPress={() => { setNote(""); setActionModal({ report: item, type: "dismiss" }); }}
                    style={[m.actionBtn, { borderColor: colors.border, backgroundColor: colors.secondary }]}>
                    <Feather name="x" size={13} color={colors.mutedForeground} />
                    <Text style={[m.actionBtnTxt, { color: colors.mutedForeground }]}>Dismiss</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { setNote(""); setActionModal({ report: item, type: "delete" }); }}
                    style={[m.actionBtn, { borderColor: colors.destructive + "55", backgroundColor: colors.destructive + "11" }]}>
                    <Feather name="trash-2" size={13} color={colors.destructive} />
                    <Text style={[m.actionBtnTxt, { color: colors.destructive }]}>Delete Content</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {actionModal && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setActionModal(null)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setActionModal(null)} />
          <View style={[m.actionModal, { backgroundColor: colors.card }]}>
            <View style={[{ width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 }, { backgroundColor: colors.border }]} />
            <View style={m.reportHeader}>
              <View style={[m.iconBox, { backgroundColor: actionModal.type === "dismiss" ? colors.secondary : colors.destructive + "22" }]}>
                <Feather name={actionModal.type === "dismiss" ? "x" : "trash-2"} size={14}
                  color={actionModal.type === "dismiss" ? colors.mutedForeground : colors.destructive} />
              </View>
              <View>
                <Text style={[m.boldTxt, { color: colors.foreground }]}>
                  {actionModal.type === "dismiss" ? "Dismiss Report" : "Delete Content"}
                </Text>
                <Text style={[m.subtleTxt, { color: colors.mutedForeground }]}>
                  {actionModal.type === "dismiss" ? "Mark as invalid / no action needed" : "Remove reported content permanently"}
                </Text>
              </View>
            </View>
            <Text style={[m.fieldLabel, { color: colors.mutedForeground, marginTop: 8 }]}>Moderator Note *</Text>
            <TextInput value={note} onChangeText={setNote}
              placeholder={actionModal.type === "dismiss" ? "e.g. Content reviewed and approved…" : "e.g. Content violates community rules…"}
              placeholderTextColor={colors.mutedForeground} multiline
              style={[m.noteInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]} />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <TouchableOpacity onPress={() => setActionModal(null)} style={[m.halfBtn, { borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={[m.subtleTxt, { color: colors.mutedForeground }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAction} disabled={!note.trim() || submitting}
                style={[m.halfBtn, { backgroundColor: !note.trim() || submitting ? colors.secondary : colors.primary }]}>
                {submitting ? <ActivityIndicator size={14} color="#fff" /> : (
                  <Text style={[m.actionBtnTxt, { color: !note.trim() ? colors.mutedForeground : "#fff" }]}>Confirm Action</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

// ── Posts Tab ─────────────────────────────────────────────────────────────────

interface PostItem {
  id: string; content: string; title?: string; created_at: string;
  profiles?: { name: string; avatar_url?: string };
}

function PostsTab() {
  const colors = useColors();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase
      .from("posts")
      .select("id, content, title, created_at, profiles(name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(80);
    setPosts((data ?? []) as unknown as PostItem[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const deletePost = (id: string) => {
    if (Platform.OS === "web") {
      (async () => {
        await supabase.from("posts").delete().eq("id", id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
      })();
      return;
    }
    Alert.alert("Delete Post", "Remove this post permanently?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        await supabase.from("posts").delete().eq("id", id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
      }},
    ]);
  };

  if (loading) return <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />;

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 14, gap: 10 }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <View style={[m.postRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[m.iconBox, { backgroundColor: colors.primary + "33", width: 38, height: 38, borderRadius: 19 }]}>
            {item.profiles?.avatar_url ? (
              <Image source={{ uri: item.profiles.avatar_url }} style={{ width: 38, height: 38 }} contentFit="cover" />
            ) : (
              <Text style={[m.boldTxt, { color: colors.primary, fontSize: 12 }]}>
                {(item.profiles?.name ?? "?").slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[m.boldTxt, { color: colors.foreground }]}>{item.profiles?.name ?? "Unknown"}</Text>
            <Text style={[m.subtleTxt, { color: colors.mutedForeground, marginBottom: 2 }]}>{timeStr(item.created_at)}</Text>
            {item.title && <Text style={[m.postTitle, { color: colors.foreground }]} numberOfLines={1}>{item.title}</Text>}
            <Text style={[m.bodyTxt, { color: colors.mutedForeground }]} numberOfLines={2}>{item.content}</Text>
          </View>
          <TouchableOpacity onPress={() => deletePost(item.id)}
            style={[m.delBtn, { backgroundColor: colors.destructive + "18" }]}>
            <Feather name="trash-2" size={14} color={colors.destructive} />
            <Text style={[{ fontSize: 10, fontFamily: "Inter_600SemiBold" }, { color: colors.destructive }]}>DEL</Text>
          </TouchableOpacity>
        </View>
      )}
    />
  );
}

// ── Tickets Tab ───────────────────────────────────────────────────────────────

interface Ticket { id: string; subject: string; status: string; created_at: string; profiles?: { name: string } }

function TicketsTab() {
  const colors = useColors();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase
      .from("support_tickets")
      .select("id, subject, status, created_at, profiles(name)")
      .order("created_at", { ascending: false });
    setTickets((data ?? []) as unknown as Ticket[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const statusColor = (s: string) => s === "open" ? colors.success : s === "in_progress" ? colors.accent : colors.mutedForeground;

  if (loading) return <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />;

  return (
    <FlatList
      data={tickets}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 14, gap: 10 }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <TouchableOpacity onPress={() => router.push(`/support/${item.id}`)} activeOpacity={0.8}
          style={[m.postRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[m.iconBox, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="message-square" size={16} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[m.boldTxt, { color: colors.foreground }]} numberOfLines={1}>{item.subject}</Text>
            <Text style={[m.subtleTxt, { color: colors.mutedForeground }]}>
              {item.profiles?.name ?? "Unknown"} · {timeStr(item.created_at)}
            </Text>
          </View>
          <View style={[m.roleBadge, { backgroundColor: statusColor(item.status) + "22" }]}>
            <Text style={[m.roleBadgeTxt, { color: statusColor(item.status) }]}>
              {item.status.replace("_", " ").toUpperCase()}
            </Text>
          </View>
          <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
      )}
    />
  );
}

// ── Main Mod Panel ────────────────────────────────────────────────────────────

export default function ModPanel() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<ModTab>("Reports");

  const [reportCount, setReportCount] = useState(0);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "pending")
      .then(({ count }) => setReportCount(count ?? 0));
  }, []);

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[{ flex: 1 }, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[m.panelHeader, { paddingTop: topInset + 14, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={[m.shieldBox, { backgroundColor: colors.accent + "22" }]}>
          <Feather name="shield" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[m.panelTitle, { color: colors.foreground }]}>Moderation</Text>
          <Text style={[m.panelSub, { color: colors.mutedForeground }]}>Reviewing user transmission reports</Text>
        </View>
        <View style={[m.roleBadge, { backgroundColor: colors.accent + "22" }]}>
          <Text style={[m.roleBadgeTxt, { color: colors.accent }]}>AUTHORIZED AS MOD</Text>
        </View>
      </View>

      {/* Pending banner */}
      {reportCount > 0 && (
        <View style={[m.pendingBanner, { backgroundColor: colors.destructive + "11", borderBottomColor: colors.destructive + "33" }]}>
          <Feather name="alert-circle" size={13} color={colors.destructive} />
          <Text style={[m.pendingTxt, { color: colors.destructive }]}>
            {reportCount} PENDING REPORT{reportCount !== 1 ? "S" : ""}
          </Text>
        </View>
      )}

      {/* Tab bar */}
      <View style={[m.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {MOD_TABS.map((tab) => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)}
            style={[m.tabBtn, activeTab === tab && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}>
            <Text style={[m.tabBtnTxt, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>
              {tab.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        {activeTab === "Reports" && <ReportsTab />}
        {activeTab === "Posts" && <PostsTab />}
        {activeTab === "Tickets" && <TicketsTab />}
      </View>
    </View>
  );
}

const m = StyleSheet.create({
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  panelTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  panelSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  shieldBox: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  pendingBanner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1 },
  pendingTxt: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  tabBar: { flexDirection: "row", borderBottomWidth: 1 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: "center" },
  tabBtnTxt: { fontSize: 12, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyTxt: { fontSize: 14, fontFamily: "Inter_400Regular" },
  reportCard: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 8 },
  reportHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  iconBox: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  boldTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  subtleTxt: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bodyTxt: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19 },
  contentBox: { borderRadius: 10, borderWidth: 1, padding: 10 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  actionBtnTxt: { fontSize: 13, fontFamily: "Inter_500Medium" },
  actionModal: { position: "absolute", bottom: 0, left: 0, right: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 10 },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8 },
  noteInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 80, textAlignVertical: "top" },
  halfBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  postRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12 },
  postTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  delBtn: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  roleBadgeTxt: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
});
