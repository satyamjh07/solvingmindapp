import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ReportModal } from "@/components/community/ReportModal";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const RATE_LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;

interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: { name: string; avatar_url?: string; role?: string };
}

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatCooldown(ms: number) {
  const secs = Math.ceil(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

interface CommentsModalProps {
  postId: string;
  visible: boolean;
  onClose: () => void;
  onCommentCountChange?: (count: number) => void;
}

export function CommentsModal({ postId, visible, onClose, onCommentCountChange }: CommentsModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();

  const isStaff = profile?.role === "admin" || profile?.role === "mod";

  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef = useRef<TextInput>(null);

  const fetchComments = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    const { data } = await supabase
      .from("comments")
      .select("*, profiles(name, avatar_url, role)")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    const list = data ?? [];
    setComments(list);
    onCommentCountChange?.(list.length);
    setLoading(false);
  }, [postId, onCommentCountChange]);

  const checkRateLimit = useCallback(async (): Promise<{ allowed: boolean; cooldownMs: number }> => {
    if (!user?.id || !isSupabaseConfigured) return { allowed: true, cooldownMs: 0 };
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { data } = await supabase
      .from("comments")
      .select("created_at")
      .eq("user_id", user.id)
      .gte("created_at", since)
      .order("created_at", { ascending: true });
    if (!data || data.length < RATE_LIMIT) return { allowed: true, cooldownMs: 0 };
    const oldest = new Date(data[0].created_at).getTime();
    const expiresAt = oldest + WINDOW_MS;
    const remaining = expiresAt - Date.now();
    return { allowed: false, cooldownMs: Math.max(remaining, 0) };
  }, [user]);

  const startCooldownTimer = (ms: number) => {
    setCooldown(ms);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1000) { clearInterval(cooldownRef.current!); return 0; }
        return prev - 1000;
      });
    }, 1000);
  };

  useEffect(() => {
    if (visible) {
      setLoading(true);
      fetchComments();
      checkRateLimit().then(({ allowed, cooldownMs }) => {
        if (!allowed) startCooldownTimer(cooldownMs);
      });
    }
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
  }, [visible, fetchComments, checkRateLimit]);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || !user?.id || !isSupabaseConfigured) return;
    const { allowed, cooldownMs } = await checkRateLimit();
    if (!allowed) { startCooldownTimer(cooldownMs); return; }
    setSubmitting(true);
    const { data, error } = await supabase
      .from("comments")
      .insert({ post_id: postId, user_id: user.id, content: trimmed })
      .select("*, profiles(name, avatar_url, role)")
      .single();
    if (!error && data) {
      const updated = [...comments, data as Comment];
      setComments(updated);
      onCommentCountChange?.(updated.length);
      setText("");
      const { allowed: stillOk, cooldownMs: newCd } = await checkRateLimit();
      if (!stillOk) startCooldownTimer(newCd);
    }
    setSubmitting(false);
  };

  const handleDeleteComment = (commentId: string, commentUserId: string) => {
    if (!isSupabaseConfigured) return;
    const isOwn = user?.id === commentUserId;
    if (Platform.OS === "web") {
      (async () => {
        await supabase.from("comments").delete().eq("id", commentId);
        const updated = comments.filter((c) => c.id !== commentId);
        setComments(updated);
        onCommentCountChange?.(updated.length);
      })();
      return;
    }
    Alert.alert(
      "Delete Comment",
      isStaff && !isOwn ? "Remove this comment as a moderator?" : "Delete your comment?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await supabase.from("comments").delete().eq("id", commentId);
            const updated = comments.filter((c) => c.id !== commentId);
            setComments(updated);
            onCommentCountChange?.(updated.length);
          },
        },
      ]
    );
  };

  const isRateLimited = cooldown > 0;
  const canSend = text.trim().length > 0 && !submitting && !isRateLimited && !!user?.id;

  return (
    <>
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <View style={[cm.container, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[cm.header, { borderBottomColor: colors.border, paddingTop: Platform.OS === "android" ? insets.top + 12 : 18 }]}>
            <Text style={[cm.title, { color: colors.foreground }]}>
              Comments {comments.length > 0 && <Text style={{ color: colors.mutedForeground }}>({comments.length})</Text>}
            </Text>
            <TouchableOpacity onPress={onClose} style={cm.closeBtn}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {/* Comments list */}
          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : comments.length === 0 ? (
            <View style={cm.empty}>
              <Feather name="message-circle" size={36} color={colors.mutedForeground} />
              <Text style={[cm.emptyTxt, { color: colors.mutedForeground }]}>No comments yet. Be the first!</Text>
            </View>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(c) => c.id}
              contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const authorName = item.profiles?.name ?? "Anonymous";
                const initials = authorName.slice(0, 2).toUpperCase();
                const isOwn = user?.id === item.user_id;
                const canDeleteComment = isOwn || isStaff;
                const canReportComment = !!user?.id && !isOwn;

                return (
                  <View style={cm.commentRow}>
                    <View style={[cm.avatar, { backgroundColor: colors.primary + "33" }]}>
                      {item.profiles?.avatar_url ? (
                        <Image source={{ uri: item.profiles.avatar_url }} style={cm.avatarImg} contentFit="cover" />
                      ) : (
                        <Text style={[cm.initials, { color: colors.primary }]}>{initials}</Text>
                      )}
                    </View>
                    <View style={[cm.bubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <View style={cm.bubbleHeader}>
                        <Text style={[cm.authorName, { color: colors.foreground }]}>{authorName}</Text>
                        {(item.profiles?.role === "admin" || item.profiles?.role === "mod") && (
                          <View style={[cm.staffBadge, { backgroundColor: colors.primary + "33" }]}>
                            <Text style={[cm.staffTxt, { color: colors.primary }]}>
                              {item.profiles?.role === "admin" ? "Admin" : "Mod"}
                            </Text>
                          </View>
                        )}
                        <Text style={[cm.time, { color: colors.mutedForeground }]}>{timeAgo(item.created_at)}</Text>

                        {/* Comment action buttons */}
                        <View style={cm.commentActions}>
                          {canReportComment && (
                            <TouchableOpacity
                              onPress={() => setReportCommentId(item.id)}
                              hitSlop={8}
                              style={[cm.commentActionBtn, { backgroundColor: colors.secondary }]}
                            >
                              <Feather name="flag" size={11} color={colors.mutedForeground} />
                            </TouchableOpacity>
                          )}
                          {canDeleteComment && (
                            <TouchableOpacity
                              onPress={() => handleDeleteComment(item.id, item.user_id)}
                              hitSlop={8}
                              style={[cm.commentActionBtn, { backgroundColor: colors.destructive + "18" }]}
                            >
                              <Feather name="trash-2" size={11} color={colors.destructive} />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                      <Text style={[cm.content, { color: colors.foreground }]}>{item.content}</Text>
                    </View>
                  </View>
                );
              }}
            />
          )}

          {/* Input area */}
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={[cm.inputArea, { borderTopColor: colors.border, paddingBottom: insets.bottom + 8, backgroundColor: colors.card }]}>
              {isRateLimited ? (
                <View style={[cm.rateLimitBanner, { backgroundColor: colors.destructive + "22", borderColor: colors.destructive + "44" }]}>
                  <Feather name="shield" size={14} color={colors.destructive} />
                  <Text style={[cm.rateLimitTxt, { color: colors.destructive }]}>
                    Spam protection: Wait {formatCooldown(cooldown)}…
                  </Text>
                </View>
              ) : user ? (
                <View style={cm.inputRow}>
                  <View style={[cm.inputAvatar, { backgroundColor: colors.primary + "33" }]}>
                    {profile?.avatar_url ? (
                      <Image source={{ uri: profile.avatar_url }} style={{ width: 32, height: 32 }} contentFit="cover" />
                    ) : (
                      <Text style={[cm.initials, { color: colors.primary, fontSize: 11 }]}>
                        {(profile?.name ?? "?").slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <TextInput
                    ref={inputRef}
                    value={text}
                    onChangeText={setText}
                    placeholder="Add a comment…"
                    placeholderTextColor={colors.mutedForeground}
                    style={[cm.textInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                    multiline
                    maxLength={500}
                    returnKeyType="send"
                    onSubmitEditing={canSend ? handleSubmit : undefined}
                  />
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={!canSend}
                    style={[cm.sendBtn, { backgroundColor: canSend ? colors.primary : colors.secondary }]}
                  >
                    {submitting ? (
                      <ActivityIndicator size={14} color="#fff" />
                    ) : (
                      <Feather name="send" size={14} color={canSend ? "#fff" : colors.mutedForeground} />
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={[cm.signInNote, { color: colors.mutedForeground }]}>Sign in to comment</Text>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Report modal for comments — rendered outside the page-sheet modal */}
      <ReportModal
        visible={!!reportCommentId}
        onClose={() => setReportCommentId(null)}
        commentId={reportCommentId ?? undefined}
        postId={postId}
      />
    </>
  );
}

const cm = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  closeBtn: { padding: 4 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyTxt: { fontSize: 14, fontFamily: "Inter_400Regular" },
  commentRow: { flexDirection: "row", gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: 34, height: 34 },
  initials: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  bubble: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 10, gap: 4 },
  bubbleHeader: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  authorName: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  time: { fontSize: 11, fontFamily: "Inter_400Regular" },
  commentActions: { flexDirection: "row", gap: 5, marginLeft: "auto" },
  commentActionBtn: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  content: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 21 },
  staffBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  staffTxt: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  inputArea: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, gap: 8 },
  rateLimitBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, borderWidth: 1 },
  rateLimitTxt: { fontSize: 13, fontFamily: "Inter_500Medium" },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  inputAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 4 },
  textInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", maxHeight: 100 },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  signInNote: { textAlign: "center", fontSize: 13, fontFamily: "Inter_400Regular", paddingVertical: 8 },
});
