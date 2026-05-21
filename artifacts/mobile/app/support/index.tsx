import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface Ticket {
  id: string;
  subject: string;
  status: "open" | "closed" | "in_progress";
  created_at: string;
  updated_at: string;
  profiles?: { name: string };
}

function timeAgo(date: string) {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
    ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function StatusBadge({ status }: { status: Ticket["status"] }) {
  const colors = useColors();
  const cfg = {
    open: { bg: colors.success + "22", fg: colors.success, label: "Open" },
    in_progress: { bg: colors.accent + "22", fg: colors.accent, label: "In Progress" },
    closed: { bg: colors.secondary, fg: colors.mutedForeground, label: "Closed" },
  }[status] ?? { bg: colors.secondary, fg: colors.mutedForeground, label: status };
  return (
    <View style={[s.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[s.badgeTxt, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}

export default function SupportScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [subject, setSubject] = useState("");
  const [creating, setCreating] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);

  const fetchTickets = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) { setLoading(false); return; }
    const { data } = await supabase
      .from("support_tickets")
      .select("*, profiles(name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setTickets((data ?? []) as Ticket[]);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const checkRateLimit = async (): Promise<boolean> => {
    if (!user?.id || !isSupabaseConfigured) return false;
    if (profile?.role === "admin" || profile?.role === "mod") return false;
    const since = new Date(Date.now() - 86400000).toISOString();
    const { count } = await supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", since);
    return (count ?? 0) >= 2;
  };

  const handleOpenCreate = async () => {
    const limited = await checkRateLimit();
    if (limited) {
      setRateLimited(true);
      setShowCreate(true);
    } else {
      setRateLimited(false);
      setShowCreate(true);
    }
  };

  const handleCreate = async () => {
    if (!subject.trim() || !user?.id || !isSupabaseConfigured) return;
    setCreating(true);
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({ user_id: user.id, subject: subject.trim(), status: "open" })
      .select("*, profiles(name)")
      .single();
    setCreating(false);
    if (!error && data) {
      setTickets((prev) => [data as Ticket, ...prev]);
      setSubject("");
      setShowCreate(false);
      router.push(`/support/${data.id}`);
    }
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[s.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 14, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.foreground }]}>Support</Text>
          <Text style={[s.headerSub, { color: colors.mutedForeground }]}>Your support tickets</Text>
        </View>
        <TouchableOpacity
          onPress={handleOpenCreate}
          style={[s.createBtn, { backgroundColor: colors.primary }]}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text style={s.createBtnTxt}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Tickets list */}
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />
      ) : tickets.length === 0 ? (
        <View style={s.empty}>
          <View style={[s.emptyIcon, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="message-square" size={34} color={colors.primary} />
          </View>
          <Text style={[s.emptyTitle, { color: colors.foreground }]}>No tickets yet</Text>
          <Text style={[s.emptySub, { color: colors.mutedForeground }]}>
            Create a support ticket and a moderator will help you shortly.
          </Text>
          <TouchableOpacity
            onPress={handleOpenCreate}
            style={[s.createBtn, { backgroundColor: colors.primary, marginTop: 8 }]}
            activeOpacity={0.85}
          >
            <Feather name="plus" size={16} color="#fff" />
            <Text style={s.createBtnTxt}>Create Ticket</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 80 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => router.push(`/support/${item.id}`)}
              activeOpacity={0.8}
            >
              <Card style={s.ticketCard} padding={14}>
                <View style={s.ticketTop}>
                  <View style={[s.ticketIcon, { backgroundColor: colors.primary + "22" }]}>
                    <Feather name="message-square" size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.ticketSubject, { color: colors.foreground }]} numberOfLines={1}>
                      {item.subject}
                    </Text>
                    <Text style={[s.ticketDate, { color: colors.mutedForeground }]}>
                      {timeAgo(item.created_at)}
                    </Text>
                  </View>
                  <StatusBadge status={item.status} />
                  <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Create ticket modal */}
      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <Pressable style={s.backdrop} onPress={() => setShowCreate(false)} />
        <View style={[s.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
          <View style={[s.sheetHandle, { backgroundColor: colors.border }]} />
          <View style={s.sheetHeader}>
            <Text style={[s.sheetTitle, { color: colors.foreground }]}>New Support Ticket</Text>
            <TouchableOpacity onPress={() => setShowCreate(false)} hitSlop={8}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {rateLimited ? (
            <View style={[s.rateLimitBox, { backgroundColor: colors.destructive + "11", borderColor: colors.destructive + "33" }]}>
              <Feather name="clock" size={20} color={colors.destructive} />
              <Text style={[s.rateLimitTxt, { color: colors.destructive }]}>
                You can only create 2 tickets per 24 hours. Please wait before creating another.
              </Text>
            </View>
          ) : (
            <View style={s.sheetBody}>
              <Text style={[s.inputLabel, { color: colors.mutedForeground }]}>Subject *</Text>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Briefly describe your issue…"
                placeholderTextColor={colors.mutedForeground}
                style={[s.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                maxLength={120}
              />
              <Text style={[s.inputHint, { color: colors.mutedForeground }]}>
                {profile?.role === "admin" ? "Admins can create unlimited tickets." : "2 tickets allowed per 24 hours."}
              </Text>
              <TouchableOpacity
                onPress={handleCreate}
                disabled={!subject.trim() || creating}
                activeOpacity={0.85}
                style={[s.submitBtn, { backgroundColor: subject.trim() && !creating ? colors.primary : colors.secondary }]}
              >
                {creating ? (
                  <ActivityIndicator size={16} color="#fff" />
                ) : (
                  <Text style={[s.submitTxt, { color: subject.trim() ? "#fff" : colors.mutedForeground }]}>
                    Create Ticket
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  createBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  createBtnTxt: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 40 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  ticketCard: { gap: 0 },
  ticketTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  ticketIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  ticketSubject: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  ticketDate: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeTxt: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 12 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginBottom: 16 },
  sheetTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  sheetBody: { paddingHorizontal: 16, gap: 10 },
  inputLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular" },
  inputHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  submitBtn: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  submitTxt: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  rateLimitBox: { margin: 16, padding: 16, borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 12, alignItems: "flex-start" },
  rateLimitTxt: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 22 },
});
