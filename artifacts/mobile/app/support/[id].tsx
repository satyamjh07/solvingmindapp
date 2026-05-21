import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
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

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

interface Ticket {
  id: string;
  subject: string;
  status: "open" | "closed" | "in_progress";
  resolution_note?: string;
  user_id: string;
  profiles?: { name: string; avatar_url?: string };
}

interface Message {
  id: string;
  ticket_id: string;
  user_id: string;
  content: string;
  image_urls: string[];
  created_at: string;
  profiles?: { name: string; avatar_url?: string; role?: string };
}

async function uploadToCloudinary(uri: string): Promise<string> {
  const form = new FormData();
  form.append("file", { uri, type: "image/jpeg", name: "support.jpg" } as any);
  form.append("upload_preset", UPLOAD_PRESET);
  form.append("folder", "support_tickets");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST", body: form,
  });
  const json = await res.json();
  if (!json.secure_url) throw new Error("Upload failed");
  return json.secure_url;
}

function timeStr(date: string) {
  return new Date(date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default function TicketChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const isStaff = profile?.role === "admin" || profile?.role === "mod";

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [closingTicket, setClosingTicket] = useState(false);
  const [resolutionNote, setResolutionNote] = useState("");
  const [showCloseDialog, setShowCloseDialog] = useState(false);

  const listRef = useRef<FlatList>(null);

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured || !id) return;
    const [ticketRes, msgsRes] = await Promise.all([
      supabase.from("support_tickets").select("*, profiles(name, avatar_url)").eq("id", id).single(),
      supabase.from("support_messages").select("*, profiles(name, avatar_url, role)").eq("ticket_id", id).order("created_at", { ascending: true }),
    ]);
    if (ticketRes.data) setTicket(ticketRes.data as Ticket);
    if (msgsRes.data) setMessages(msgsRes.data as Message[]);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime subscription
  useEffect(() => {
    if (!isSupabaseConfigured || !id) return;
    const channel = supabase
      .channel(`ticket_chat_${id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "support_messages",
        filter: `ticket_id=eq.${id}`,
      }, async (payload) => {
        // Fetch with profile join
        const { data } = await supabase
          .from("support_messages")
          .select("*, profiles(name, avatar_url, role)")
          .eq("id", payload.new.id)
          .single();
        if (data) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.id)) return prev;
            return [...prev, data as Message];
          });
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });
    if (!result.canceled) setAttachedImage(result.assets[0].uri);
  };

  const handleSend = async () => {
    if ((!text.trim() && !attachedImage) || !user?.id || !isSupabaseConfigured) return;
    setSending(true);
    try {
      let imageUrls: string[] = [];
      if (attachedImage && CLOUD_NAME && UPLOAD_PRESET) {
        const url = await uploadToCloudinary(attachedImage);
        imageUrls = [url];
      }
      await supabase.from("support_messages").insert({
        ticket_id: id,
        user_id: user.id,
        content: text.trim(),
        image_urls: imageUrls,
      });
      // Update ticket's updated_at
      await supabase.from("support_tickets").update({ updated_at: new Date().toISOString() }).eq("id", id);
      setText("");
      setAttachedImage(null);
    } catch (e) {
      console.warn("Send error", e);
    }
    setSending(false);
  };

  const handleCloseTicket = async () => {
    if (!id || !user?.id) return;
    setClosingTicket(true);
    await supabase.from("support_tickets").update({
      status: "closed",
      resolution_note: resolutionNote.trim() || "Resolved by staff.",
      resolved_by: user.id,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    setTicket((t) => t ? { ...t, status: "closed", resolution_note: resolutionNote.trim() || "Resolved by staff." } : t);
    setClosingTicket(false);
    setShowCloseDialog(false);
  };

  const isClosed = ticket?.status === "closed";
  const canSend = (text.trim().length > 0 || !!attachedImage) && !sending && !isClosed;

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  if (loading) {
    return (
      <View style={[s.container, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[s.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 14, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
            {ticket?.subject ?? "Support"}
          </Text>
          <Text style={[s.headerSub, { color: isClosed ? colors.mutedForeground : colors.success }]}>
            {isClosed ? "Closed" : "Open"}
            {ticket?.profiles?.name ? ` · ${ticket.profiles.name}` : ""}
          </Text>
        </View>
        {isStaff && !isClosed && (
          <TouchableOpacity
            onPress={() => setShowCloseDialog(true)}
            style={[s.closeBtn, { backgroundColor: colors.success + "22" }]}
          >
            <Feather name="check-circle" size={14} color={colors.success} />
            <Text style={[s.closeBtnTxt, { color: colors.success }]}>Close</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const isMe = item.user_id === user?.id;
          const senderName = item.profiles?.name ?? "User";
          const isStaffMsg = item.profiles?.role === "admin" || item.profiles?.role === "mod";
          return (
            <View style={[s.msgRow, isMe && s.msgRowRight]}>
              {!isMe && (
                <View style={[s.msgAvatar, { backgroundColor: isStaffMsg ? colors.primary + "33" : colors.secondary }]}>
                  <Text style={[s.msgAvatarTxt, { color: isStaffMsg ? colors.primary : colors.mutedForeground }]}>
                    {senderName.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ maxWidth: "75%", gap: 4 }}>
                {!isMe && (
                  <View style={s.senderRow}>
                    <Text style={[s.senderName, { color: isStaffMsg ? colors.primary : colors.foreground }]}>
                      {senderName}
                    </Text>
                    {isStaffMsg && (
                      <View style={[s.staffBadge, { backgroundColor: colors.primary + "22" }]}>
                        <Text style={[s.staffBadgeTxt, { color: colors.primary }]}>Staff</Text>
                      </View>
                    )}
                  </View>
                )}
                <View style={[
                  s.bubble,
                  isMe
                    ? { backgroundColor: colors.primary, borderBottomRightRadius: 4 }
                    : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderBottomLeftRadius: 4 },
                ]}>
                  {item.content.length > 0 && (
                    <Text style={[s.bubbleTxt, { color: isMe ? "#fff" : colors.foreground }]}>
                      {item.content}
                    </Text>
                  )}
                  {item.image_urls?.length > 0 && item.image_urls.map((url: string, i: number) => (
                    <Image key={i} source={{ uri: url }} style={s.msgImg} contentFit="cover" />
                  ))}
                </View>
                <Text style={[s.msgTime, { color: colors.mutedForeground, textAlign: isMe ? "right" : "left" }]}>
                  {timeStr(item.created_at)}
                </Text>
              </View>
            </View>
          );
        }}
        ListFooterComponent={isClosed && ticket?.resolution_note ? (
          <View style={[s.closedBanner, { backgroundColor: colors.success + "11", borderColor: colors.success + "33" }]}>
            <Feather name="check-circle" size={14} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={[s.closedBannerTitle, { color: colors.success }]}>Transmission channel closed by Staff</Text>
              {ticket.resolution_note && (
                <Text style={[s.closedBannerNote, { color: colors.foreground }]}>
                  Resolution note: "{ticket.resolution_note}"
                </Text>
              )}
            </View>
          </View>
        ) : null}
      />

      {/* Input area */}
      {!isClosed && (
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[s.inputArea, { borderTopColor: colors.border, paddingBottom: insets.bottom + 8, backgroundColor: colors.card }]}>
            {attachedImage && (
              <View style={s.attachPreview}>
                <Image source={{ uri: attachedImage }} style={s.attachThumb} contentFit="cover" />
                <TouchableOpacity onPress={() => setAttachedImage(null)} style={s.attachRemove}>
                  <Feather name="x" size={12} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
            <View style={s.inputRow}>
              <TouchableOpacity onPress={pickImage} style={[s.attachBtn, { backgroundColor: colors.secondary }]}>
                <Feather name="image" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Type a message…"
                placeholderTextColor={colors.mutedForeground}
                style={[s.textInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                multiline
                maxLength={1000}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={!canSend}
                style={[s.sendBtn, { backgroundColor: canSend ? colors.primary : colors.secondary }]}
              >
                {sending ? (
                  <ActivityIndicator size={14} color="#fff" />
                ) : (
                  <Feather name="send" size={14} color={canSend ? "#fff" : colors.mutedForeground} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Close ticket dialog */}
      {showCloseDialog && (
        <View style={s.dialogOverlay}>
          <View style={[s.dialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[s.dialogTitle, { color: colors.foreground }]}>Close Ticket</Text>
            <Text style={[s.dialogSub, { color: colors.mutedForeground }]}>
              Add a resolution note for the user.
            </Text>
            <TextInput
              value={resolutionNote}
              onChangeText={setResolutionNote}
              placeholder="e.g. Issue resolved, feature explained…"
              placeholderTextColor={colors.mutedForeground}
              style={[s.dialogInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
              multiline
              maxLength={300}
            />
            <View style={s.dialogBtns}>
              <TouchableOpacity
                onPress={() => setShowCloseDialog(false)}
                style={[s.dialogCancelBtn, { borderColor: colors.border }]}
              >
                <Text style={[s.dialogCancelTxt, { color: colors.mutedForeground }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCloseTicket}
                disabled={closingTicket}
                style={[s.dialogConfirmBtn, { backgroundColor: colors.success }]}
              >
                {closingTicket ? (
                  <ActivityIndicator size={14} color="#fff" />
                ) : (
                  <Text style={s.dialogConfirmTxt}>Close Ticket</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  headerTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 1 },
  closeBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  closeBtnTxt: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  msgRowRight: { flexDirection: "row-reverse" },
  msgAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  msgAvatarTxt: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  senderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  senderName: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  staffBadge: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  staffBadgeTxt: { fontSize: 9, fontFamily: "Inter_700Bold" },
  bubble: { borderRadius: 16, padding: 10, gap: 6 },
  bubbleTxt: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 21 },
  msgImg: { width: 200, height: 150, borderRadius: 8 },
  msgTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
  closedBanner: { flexDirection: "row", gap: 10, padding: 14, margin: 8, borderRadius: 12, borderWidth: 1, alignItems: "flex-start" },
  closedBannerTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  closedBannerNote: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4, lineHeight: 20, fontStyle: "italic" },
  inputArea: { paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, gap: 8 },
  attachPreview: { position: "relative", alignSelf: "flex-start" },
  attachThumb: { width: 60, height: 60, borderRadius: 8 },
  attachRemove: { position: "absolute", top: -4, right: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: "rgba(0,0,0,0.8)", alignItems: "center", justifyContent: "center" },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  attachBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  textInput: { flex: 1, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", maxHeight: 120 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dialogOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 24 },
  dialog: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  dialogTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  dialogSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
  dialogInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 80, textAlignVertical: "top" },
  dialogBtns: { flexDirection: "row", gap: 10 },
  dialogCancelBtn: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dialogCancelTxt: { fontSize: 14, fontFamily: "Inter_500Medium" },
  dialogConfirmBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dialogConfirmTxt: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
