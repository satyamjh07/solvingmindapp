import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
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

import { MathText } from "@/components/ui/MathText";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

const ADMIN_TABS = ["Reports", "Users", "Posts", "Questions", "Tickets"] as const;
type AdminTab = (typeof ADMIN_TABS)[number];

const ROLE_OPTIONS = ["user", "mod", "admin"] as const;
const SUBJECTS = ["physics", "chemistry", "mathematics", "biology"] as const;
const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const EXAM_TYPES = ["pyq", "jee", "neet"] as const;
const Q_TYPES = ["mcq", "integer"] as const;
const SHIFTS = ["1 Jan Shift 1","1 Jan Shift 2","22 Jan Shift 1","22 Jan Shift 2","23 Jan Shift 1","23 Jan Shift 2","24 Jan Shift 1","24 Jan Shift 2","28 Jan Shift 1","28 Jan Shift 2","29 Jan Shift 1","29 Jan Shift 2","3 Apr Shift 1","3 Apr Shift 2","4 Apr Shift 1","4 Apr Shift 2","5 Apr Shift 1","5 Apr Shift 2","7 Apr Shift 1","7 Apr Shift 2","Other"];

async function uploadCloudinary(uri: string, folder = "questions"): Promise<string> {
  const form = new FormData();
  form.append("file", { uri, type: "image/jpeg", name: "img.jpg" } as any);
  form.append("upload_preset", UPLOAD_PRESET);
  form.append("folder", folder);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const json = await res.json();
  if (!json.secure_url) throw new Error("Upload failed");
  return json.secure_url;
}

function timeStr(date: string) {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// ── Shared components ────────────────────────────────────────────────────────

function SectionLabel({ label }: { label: string }) {
  const colors = useColors();
  return <Text style={[ad.sectionLabel, { color: colors.mutedForeground }]}>{label}</Text>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[ad.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
    </View>
  );
}

function TInput({
  value, onChangeText, placeholder, multiline, style,
}: {
  value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; style?: any;
}) {
  const colors = useColors();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.mutedForeground}
      multiline={multiline}
      style={[ad.tInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background, ...(multiline ? { minHeight: 90, textAlignVertical: "top" } : {}), ...style }]}
    />
  );
}

function DropdownPicker<T extends string>({
  label, options, value, onSelect,
}: {
  label: string; options: readonly T[]; value: string; onSelect: (v: T) => void;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
        style={[ad.dropBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
      >
        <Text style={[ad.dropTxt, { color: value ? colors.foreground : colors.mutedForeground }]}>
          {value || label}
        </Text>
        <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={() => setOpen(false)} />
        <View style={[ad.dropSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 12 }]}>
          <View style={[{ width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 }, { backgroundColor: colors.border }]} />
          <Text style={[ad.dropSheetTitle, { color: colors.foreground }]}>{label}</Text>
          {options.map((o) => (
            <TouchableOpacity key={o} onPress={() => { onSelect(o); setOpen(false); }}
              style={[ad.dropOption, { borderBottomColor: colors.border, backgroundColor: value === o ? colors.primary + "11" : "transparent" }]}>
              <Text style={[ad.dropOptionTxt, { color: value === o ? colors.primary : colors.foreground }]}>{o}</Text>
              {value === o && <Feather name="check" size={16} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
    </>
  );
}

function ImagePickerField({
  label, uri, cloudUrl, onUriChange, onUrlChange,
}: {
  label: string; uri: string; cloudUrl: string; onUriChange: (v: string) => void; onUrlChange: (v: string) => void;
}) {
  const colors = useColors();
  const [tab, setTab] = useState<"file" | "url">("file");

  const pick = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });
    if (!result.canceled) onUriChange(result.assets[0].uri);
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={[ad.imgTabRow, { backgroundColor: colors.secondary, borderRadius: 8 }]}>
        {(["file", "url"] as const).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)}
            style={[ad.imgTab, t === tab && { backgroundColor: colors.primary, borderRadius: 6 }]}>
            <Text style={[ad.imgTabTxt, { color: t === tab ? "#fff" : colors.mutedForeground }]}>{t === "file" ? "FILE" : "URL"}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {tab === "file" ? (
        <View style={ad.imgPickRow}>
          <TouchableOpacity onPress={pick} style={[ad.imgPickBtn, { borderColor: colors.border, backgroundColor: colors.secondary }]}>
            <Feather name="upload" size={13} color={colors.mutedForeground} />
            <Text style={[{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }]}>
              {uri ? "Change File" : "Choose File"}
            </Text>
          </TouchableOpacity>
          <Text style={[{ fontSize: 12, color: colors.mutedForeground, flex: 1 }]} numberOfLines={1}>
            {uri ? uri.split("/").pop() : "No file chosen"}
          </Text>
        </View>
      ) : (
        <TInput value={cloudUrl} onChangeText={onUrlChange} placeholder="https://…" />
      )}
      {(uri || cloudUrl) && (
        <Image source={{ uri: uri || cloudUrl }} style={{ width: "100%", height: 120, borderRadius: 8 }} contentFit="cover" />
      )}
    </View>
  );
}

// ── Reports Tab ───────────────────────────────────────────────────────────────

interface Report {
  id: string;
  reporter_id: string;
  post_id?: string;
  comment_id?: string;
  reason: string;
  status: string;
  created_at: string;
  admin_note?: string;
  reporter?: { name: string };
  post?: { id: string; content: string; title?: string; profiles?: { name: string } };
  comment?: { id: string; content: string; profiles?: { name: string } };
}

function ReportsTab({ isAdmin }: { isAdmin: boolean }) {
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
        <View style={ad.emptyBox}>
          <Feather name="flag" size={32} color={colors.mutedForeground} />
          <Text style={[ad.emptyTxt, { color: colors.mutedForeground }]}>No pending reports</Text>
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
              <View style={[ad.reportCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={ad.reportHeader}>
                  <View style={[ad.flagDot, { backgroundColor: colors.destructive + "22" }]}>
                    <Feather name="flag" size={13} color={colors.destructive} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[ad.reporterName, { color: colors.foreground }]}>
                      Reported by {item.reporter?.name ?? "Unknown"}
                    </Text>
                    <Text style={[ad.reportReason, { color: colors.destructive }]}>Reason: {item.reason}</Text>
                  </View>
                </View>
                <Text style={[ad.reportDate, { color: colors.mutedForeground }]}>{timeStr(item.created_at)}</Text>
                {content && (
                  <View style={[ad.reportContent, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    {item.post && <Text style={[{ fontSize: 11, fontFamily: "Inter_600SemiBold", marginBottom: 3 }, { color: colors.mutedForeground }]}>Post by {author}</Text>}
                    {item.comment && <Text style={[{ fontSize: 11, fontFamily: "Inter_600SemiBold", marginBottom: 3 }, { color: colors.mutedForeground }]}>Comment by {author}</Text>}
                    <Text style={[ad.reportBody, { color: colors.foreground }]} numberOfLines={4}>{content}</Text>
                  </View>
                )}
                <View style={ad.reportActions}>
                  <TouchableOpacity onPress={() => { setNote(""); setActionModal({ report: item, type: "dismiss" }); }}
                    style={[ad.reportActionBtn, { borderColor: colors.border, backgroundColor: colors.secondary }]}>
                    <Feather name="x" size={13} color={colors.mutedForeground} />
                    <Text style={[ad.reportActionTxt, { color: colors.mutedForeground }]}>Dismiss</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { setNote(""); setActionModal({ report: item, type: "delete" }); }}
                    style={[ad.reportActionBtn, { borderColor: colors.destructive + "55", backgroundColor: colors.destructive + "11" }]}>
                    <Feather name="trash-2" size={13} color={colors.destructive} />
                    <Text style={[ad.reportActionTxt, { color: colors.destructive }]}>Delete Content</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Action modal */}
      {actionModal && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setActionModal(null)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setActionModal(null)} />
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, gap: 14 }}>
            <View style={[{ width: 40, height: 4, borderRadius: 2, alignSelf: "center" }, { backgroundColor: colors.border }]} />
            <View style={ad.actionModalHeader}>
              <View style={[ad.flagDot, { backgroundColor: actionModal.type === "dismiss" ? colors.secondary : colors.destructive + "22" }]}>
                <Feather name={actionModal.type === "dismiss" ? "x" : "trash-2"} size={14}
                  color={actionModal.type === "dismiss" ? colors.mutedForeground : colors.destructive} />
              </View>
              <View>
                <Text style={[ad.actionModalTitle, { color: colors.foreground }]}>
                  {actionModal.type === "dismiss" ? "Dismiss Report" : "Delete Content"}
                </Text>
                <Text style={[ad.actionModalSub, { color: colors.mutedForeground }]}>
                  {actionModal.type === "dismiss" ? "Mark report as invalid / no action needed" : "Remove reported content permanently"}
                </Text>
              </View>
            </View>
            <Field label="Moderator Note *">
              <TInput value={note} onChangeText={setNote}
                placeholder={actionModal.type === "dismiss" ? "e.g. Content reviewed and approved…" : "e.g. Content violates community rules…"}
                multiline />
            </Field>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity onPress={() => setActionModal(null)} style={[ad.cancelBtn, { borderColor: colors.border }]}>
                <Text style={[ad.cancelTxt, { color: colors.mutedForeground }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAction} disabled={!note.trim() || submitting}
                style={[ad.confirmBtn, { backgroundColor: !note.trim() || submitting ? colors.secondary : colors.primary }]}>
                {submitting ? <ActivityIndicator size={14} color="#fff" /> : (
                  <Text style={[ad.confirmTxt, { color: !note.trim() ? colors.mutedForeground : "#fff" }]}>
                    Confirm Action
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

// ── Users Tab ─────────────────────────────────────────────────────────────────

interface UserProfile {
  id: string;
  user_id?: string;
  name: string;
  avatar_url?: string;
  role?: string;
  stream?: string;
  created_at?: string;
  exam_type?: string;
}

function UsersTab() {
  const colors = useColors();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [roleModal, setRoleModal] = useState<{ user: UserProfile } | null>(null);

  const fetch = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase
      .from("profiles")
      .select("id, user_id, name, avatar_url, role, stream, created_at, exam_type")
      .order("created_at", { ascending: false });
    setUsers((data ?? []) as UserProfile[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const updateRole = async (userId: string, role: string) => {
    setUpdatingId(userId);
    await supabase.from("profiles").update({ role }).eq("id", userId);
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, role } : u));
    setUpdatingId(null);
    setRoleModal(null);
  };

  const roleColor = (role?: string) => {
    if (role === "admin") return colors.destructive;
    if (role === "mod") return colors.accent;
    return colors.mutedForeground;
  };

  if (loading) return <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />;

  return (
    <>
      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={[ad.statsRow, { marginBottom: 10 }]}>
            <View style={[ad.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="users" size={18} color={colors.primary} />
              <Text style={[ad.statNum, { color: colors.foreground }]}>{users.length}</Text>
              <Text style={[ad.statLbl, { color: colors.mutedForeground }]}>Total Users</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => setRoleModal({ user: item })} activeOpacity={0.75}
            style={[ad.userCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[ad.userAvatar, { backgroundColor: colors.primary + "33" }]}>
              {item.avatar_url ? (
                <Image source={{ uri: item.avatar_url }} style={ad.userAvatarImg} contentFit="cover" />
              ) : (
                <Text style={[ad.userAvatarTxt, { color: colors.primary }]}>
                  {(item.name || "?").slice(0, 2).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[ad.userName, { color: colors.foreground }]}>{item.name}</Text>
              <Text style={[ad.userSub, { color: colors.mutedForeground }]}>
                {item.exam_type ? `${item.exam_type} · ` : ""}{item.stream ?? "—"}
                {item.created_at ? ` · ${new Date(item.created_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}` : ""}
              </Text>
            </View>
            <View style={[ad.roleBadge, { backgroundColor: roleColor(item.role) + "22" }]}>
              <Text style={[ad.roleBadgeTxt, { color: roleColor(item.role) }]}>
                {item.role === "admin" ? "Admin" : item.role === "mod" ? "Mod" : "Member"}
              </Text>
            </View>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      />

      {roleModal && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setRoleModal(null)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setRoleModal(null)} />
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 12 }}>
            <View style={[{ width: 40, height: 4, borderRadius: 2, alignSelf: "center" }, { backgroundColor: colors.border }]} />
            <Text style={[ad.actionModalTitle, { color: colors.foreground }]}>Change Role — {roleModal.user.name}</Text>
            {ROLE_OPTIONS.map((r) => (
              <TouchableOpacity key={r} onPress={() => updateRole(roleModal.user.id, r)}
                disabled={updatingId === roleModal.user.id}
                style={[ad.dropOption, { backgroundColor: roleModal.user.role === r ? colors.primary + "11" : "transparent", borderBottomColor: colors.border }]}>
                {updatingId === roleModal.user.id ? (
                  <ActivityIndicator size={14} color={colors.primary} />
                ) : (
                  <Text style={[ad.dropOptionTxt, { color: roleModal.user.role === r ? colors.primary : colors.foreground }]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                )}
                {roleModal.user.role === r && <Feather name="check" size={16} color={colors.primary} />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setRoleModal(null)} style={[ad.cancelBtn, { borderColor: colors.border }]}>
              <Text style={[ad.cancelTxt, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      )}
    </>
  );
}

// ── Posts Tab ─────────────────────────────────────────────────────────────────

interface PostItem {
  id: string;
  content: string;
  title?: string;
  created_at: string;
  user_id: string;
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
      .select("id, content, title, created_at, user_id, profiles(name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(100);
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
    Alert.alert("Delete Post", "Permanently remove this post?", [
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
        <View style={[ad.postRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[ad.userAvatar, { backgroundColor: colors.primary + "33", width: 36, height: 36, borderRadius: 18 }]}>
            {item.profiles?.avatar_url ? (
              <Image source={{ uri: item.profiles.avatar_url }} style={{ width: 36, height: 36 }} contentFit="cover" />
            ) : (
              <Text style={[ad.userAvatarTxt, { color: colors.primary }]}>
                {(item.profiles?.name ?? "?").slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[ad.userName, { color: colors.foreground }]}>{item.profiles?.name ?? "Unknown"}</Text>
            <Text style={[ad.reportDate, { color: colors.mutedForeground }]}>{timeStr(item.created_at)}</Text>
            {item.title && <Text style={[ad.postTitle, { color: colors.foreground }]} numberOfLines={1}>{item.title}</Text>}
            <Text style={[ad.postContent, { color: colors.mutedForeground }]} numberOfLines={2}>{item.content}</Text>
          </View>
          <TouchableOpacity onPress={() => deletePost(item.id)} style={[ad.deleteBtn, { backgroundColor: colors.destructive + "18" }]}>
            <Feather name="trash-2" size={14} color={colors.destructive} />
            <Text style={[{ fontSize: 11, fontFamily: "Inter_500Medium" }, { color: colors.destructive }]}>DELETE</Text>
          </TouchableOpacity>
        </View>
      )}
    />
  );
}

// ── Questions Tab ─────────────────────────────────────────────────────────────

type OptMode = "file" | "url";

interface Option {
  text: string;
  imageUri: string;
  imageUrl: string;
  imgMode: OptMode;
}

const defaultOptions = (): Option[] =>
  ["A", "B", "C", "D"].map(() => ({ text: "", imageUri: "", imageUrl: "", imgMode: "file" }));

function QuestionsTab() {
  const colors = useColors();
  const { user } = useAuth();

  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [qType, setQType] = useState<"mcq" | "integer">("mcq");
  const [difficulty, setDifficulty] = useState("");
  const [year, setYear] = useState("");
  const [shift, setShift] = useState("");
  const [examType, setExamType] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [questionImgUri, setQuestionImgUri] = useState("");
  const [questionImgUrl, setQuestionImgUrl] = useState("");
  const [questionImgMode, setQuestionImgMode] = useState<OptMode>("file");
  const [options, setOptions] = useState<Option[]>(defaultOptions());
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [explanationImgUri, setExplanationImgUri] = useState("");
  const [explanationImgUrl, setExplanationImgUrl] = useState("");
  const [explanationImgMode, setExplanationImgMode] = useState<OptMode>("file");
  const [tags, setTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);

  const updateOption = (idx: number, field: keyof Option, val: string) => {
    setOptions((prev) => prev.map((o, i) => i === idx ? { ...o, [field]: val } : o));
  };

  const pickOptionImage = async (idx: number) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });
    if (!result.canceled) updateOption(idx, "imageUri", result.assets[0].uri);
  };

  const pickQImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });
    if (!result.canceled) setQuestionImgUri(result.assets[0].uri);
  };

  const pickExpImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });
    if (!result.canceled) setExplanationImgUri(result.assets[0].uri);
  };

  const handleUpload = async () => {
    if (!questionText.trim() || !subject || !difficulty || !examType || !correctAnswer.trim() || !user?.id) return;
    setUploading(true);
    try {
      // Upload images
      let qImgFinal = questionImgUrl;
      if (questionImgMode === "file" && questionImgUri && CLOUD_NAME) {
        qImgFinal = await uploadCloudinary(questionImgUri);
      }
      let expImgFinal = explanationImgUrl;
      if (explanationImgMode === "file" && explanationImgUri && CLOUD_NAME) {
        expImgFinal = await uploadCloudinary(explanationImgUri);
      }

      const optionsData = qType === "mcq"
        ? await Promise.all(options.map(async (o, i) => {
          let imgUrl = o.imgMode === "url" ? o.imageUrl : "";
          if (o.imgMode === "file" && o.imageUri && CLOUD_NAME) {
            imgUrl = await uploadCloudinary(o.imageUri);
          }
          return { text: o.text, ...(imgUrl ? { image_url: imgUrl } : {}) };
        }))
        : null;

      const payload: any = {
        subject,
        chapter: chapter.trim() || null,
        topic: topic.trim() || null,
        year: year ? parseInt(year) : null,
        shift: shift || null,
        exam_type: examType,
        difficulty,
        type: qType,
        question_text: questionText.trim(),
        question_image_url: qImgFinal || null,
        options: optionsData,
        correct_answer: correctAnswer.trim(),
        explanation: explanation.trim() || null,
        explanation_image_url: expImgFinal || null,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        created_by: user.id,
      };

      const { error } = await supabase.from("questions").insert(payload);
      if (!error) {
        setUploadDone(true);
        setSubject(""); setChapter(""); setTopic(""); setQType("mcq");
        setDifficulty(""); setYear(""); setShift(""); setExamType("");
        setQuestionText(""); setQuestionImgUri(""); setQuestionImgUrl("");
        setOptions(defaultOptions()); setCorrectAnswer(""); setExplanation("");
        setExplanationImgUri(""); setExplanationImgUrl(""); setTags("");
        setTimeout(() => setUploadDone(false), 3000);
      } else {
        Alert.alert("Error", error.message);
      }
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Upload failed");
    }
    setUploading(false);
  };

  const canUpload = questionText.trim() && subject && difficulty && examType && correctAnswer.trim() && !uploading;

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, gap: 18 }}>
      {/* 1. Classification */}
      <View style={[ad.qSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[ad.qSectionTitle, { color: colors.primary }]}>1. Classification</Text>
        <Field label="Subject *">
          <DropdownPicker label="Select subject" options={SUBJECTS} value={subject} onSelect={setSubject} />
        </Field>
        <Field label="Chapter"><TInput value={chapter} onChangeText={setChapter} placeholder="e.g. Kinematics" /></Field>
        <Field label="Topic"><TInput value={topic} onChangeText={setTopic} placeholder="e.g. Projectile Motion" /></Field>
        <Field label="Question Type">
          <View style={{ flexDirection: "row", gap: 8 }}>
            {Q_TYPES.map((t) => (
              <TouchableOpacity key={t} onPress={() => setQType(t as any)}
                style={[ad.typeBtn, { borderColor: qType === t ? colors.primary : colors.border, backgroundColor: qType === t ? colors.primary + "22" : colors.background }]}>
                <Text style={[ad.typeBtnTxt, { color: qType === t ? colors.primary : colors.mutedForeground }]}>
                  {t === "mcq" ? "Multiple Choice (MCQ)" : "Integer Type"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Difficulty">
              <DropdownPicker label="Any" options={DIFFICULTIES} value={difficulty} onSelect={setDifficulty} />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Year">
              <TInput value={year} onChangeText={setYear} placeholder="e.g. 2024" />
            </Field>
          </View>
        </View>
        <Field label="Shift">
          <DropdownPicker label="e.g. 27 Jan Shift 1" options={SHIFTS} value={shift} onSelect={setShift} />
        </Field>
        <Field label="Exam Type *">
          <DropdownPicker label="Select exam type" options={EXAM_TYPES} value={examType} onSelect={setExamType} />
        </Field>
        <Field label="Tags (comma separated)">
          <TInput value={tags} onChangeText={setTags} placeholder="e.g. RMS Current, Integration" />
        </Field>
      </View>

      {/* 2. Problem Statement */}
      <View style={[ad.qSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[ad.qSectionTitle, { color: colors.primary }]}>2. Problem Statement</Text>
        <Field label="Question Text *">
          <TInput value={questionText} onChangeText={setQuestionText}
            placeholder={"Type question here. Supports LaTeX:\n$E=mc^2$ or $$\\frac{a}{b}$$"} multiline />
        </Field>
        <Field label="Diagram / Image (optional)">
          <ImagePickerField label="Question image" uri={questionImgUri} cloudUrl={questionImgUrl}
            onUriChange={setQuestionImgUri} onUrlChange={setQuestionImgUrl} />
        </Field>

        {qType === "mcq" && (
          <>
            <Text style={[ad.fieldLabel, { color: colors.mutedForeground }]}>Options (MCQ) — LaTeX supported</Text>
            {options.map((opt, i) => (
              <View key={i} style={[ad.optionBlock, { borderColor: colors.border }]}>
                <Text style={[ad.optionLabel, { color: colors.primary }]}>{String.fromCharCode(65 + i)}</Text>
                <View style={{ gap: 8 }}>
                  <TInput value={opt.text} onChangeText={(v) => updateOption(i, "text", v)}
                    placeholder={`Option ${i + 1} text (LaTeX OK, blank = ignore)`} />
                  <View style={[ad.imgTabRow, { backgroundColor: colors.secondary, borderRadius: 8, alignSelf: "flex-start" }]}>
                    {(["file", "url"] as const).map((t) => (
                      <TouchableOpacity key={t} onPress={() => updateOption(i, "imgMode", t)}
                        style={[ad.imgTab, opt.imgMode === t && { backgroundColor: colors.primary, borderRadius: 6 }]}>
                        <Text style={[ad.imgTabTxt, { color: opt.imgMode === t ? "#fff" : colors.mutedForeground }]}>{t.toUpperCase()}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {opt.imgMode === "file" ? (
                    <TouchableOpacity onPress={() => pickOptionImage(i)}
                      style={[ad.imgPickBtn, { borderColor: colors.border, backgroundColor: colors.secondary }]}>
                      <Feather name="upload" size={12} color={colors.mutedForeground} />
                      <Text style={[{ fontSize: 11, color: colors.mutedForeground }]}>
                        {opt.imageUri ? "Change File" : "Choose File"}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TInput value={opt.imageUrl} onChangeText={(v) => updateOption(i, "imageUrl", v)} placeholder="https://…" />
                  )}
                  {(opt.imageUri || opt.imageUrl) && (
                    <Image source={{ uri: opt.imageUri || opt.imageUrl }} style={{ width: "100%", height: 80, borderRadius: 6 }} contentFit="cover" />
                  )}
                </View>
              </View>
            ))}
          </>
        )}

        <Field label="Correct Answer *">
          <TInput value={correctAnswer} onChangeText={setCorrectAnswer}
            placeholder={qType === "mcq" ? "Enter 1 for Option A, 2 for Option B, etc." : "Enter integer answer"} />
        </Field>
      </View>

      {/* 3. Explanation */}
      <View style={[ad.qSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[ad.qSectionTitle, { color: colors.primary }]}>3. Explanation</Text>
        <Field label="Solution Text">
          <TInput value={explanation} onChangeText={setExplanation}
            placeholder={"Solution text. Supports LaTeX:\n$\\vec{F}=m\\vec{a}$"} multiline />
        </Field>
        <Field label="Explanation Image">
          <ImagePickerField label="Explanation image" uri={explanationImgUri} cloudUrl={explanationImgUrl}
            onUriChange={setExplanationImgUri} onUrlChange={setExplanationImgUrl} />
        </Field>
      </View>

      {/* Upload button */}
      <TouchableOpacity onPress={handleUpload} disabled={!canUpload} activeOpacity={0.85}
        style={[ad.uploadBtn, { backgroundColor: canUpload ? colors.primary : colors.secondary }]}>
        {uploading ? <ActivityIndicator color="#fff" /> : (
          <Text style={[ad.uploadBtnTxt, { color: canUpload ? "#fff" : colors.mutedForeground }]}>
            {uploadDone ? "✓ Question Uploaded!" : "Upload Question"}
          </Text>
        )}
      </TouchableOpacity>

      {/* Live preview */}
      <View style={[ad.qSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success }]} />
          <Text style={[ad.qSectionTitle, { color: colors.mutedForeground }]}>Live Preview</Text>
          <Text style={[{ fontSize: 10, color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Auto-updates as you type · LaTeX rendered</Text>
        </View>
        {!questionText ? (
          <View style={{ alignItems: "center", paddingVertical: 24, gap: 8 }}>
            <Feather name="eye" size={28} color={colors.mutedForeground} />
            <Text style={[{ fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", textAlign: "center" }]}>
              Start typing in the form above to see the rendered preview here
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <MathText text={questionText} />
            {(questionImgUri || questionImgUrl) && (
              <Image source={{ uri: questionImgUri || questionImgUrl }} style={{ width: "100%", height: 160, borderRadius: 8 }} contentFit="contain" />
            )}
            {qType === "mcq" && options.filter((o) => o.text).map((o, i) => (
              <View key={i} style={[ad.previewOption, {
                borderColor: correctAnswer === String(i + 1) ? colors.success : colors.border,
                backgroundColor: correctAnswer === String(i + 1) ? colors.success + "11" : colors.background,
              }]}>
                <Text style={[ad.previewOptionLabel, { color: correctAnswer === String(i + 1) ? colors.success : colors.mutedForeground }]}>
                  {String.fromCharCode(65 + i)}
                </Text>
                <View style={{ flex: 1 }}>
                  <MathText text={o.text} />
                </View>
              </View>
            ))}
            {explanation ? (
              <View style={[ad.previewExp, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <Text style={[ad.previewExpLabel, { color: colors.mutedForeground }]}>Explanation:</Text>
                <MathText text={explanation} />
              </View>
            ) : null}
          </View>
        )}
      </View>
    </ScrollView>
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
          style={[ad.ticketRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[ad.ticketIcon, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="message-square" size={16} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[ad.userName, { color: colors.foreground }]} numberOfLines={1}>{item.subject}</Text>
            <Text style={[ad.userSub, { color: colors.mutedForeground }]}>
              {item.profiles?.name ?? "Unknown User"} · {timeStr(item.created_at)}
            </Text>
          </View>
          <View style={[ad.roleBadge, { backgroundColor: statusColor(item.status) + "22" }]}>
            <Text style={[ad.roleBadgeTxt, { color: statusColor(item.status) }]}>
              {item.status.replace("_", " ").toUpperCase()}
            </Text>
          </View>
          <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
      )}
    />
  );
}

// ── Main Admin Panel ──────────────────────────────────────────────────────────

export default function AdminPanel() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("Reports");

  const [stats, setStats] = useState({ users: 0, posts: 0, reports: 0 });
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("posts").select("id", { count: "exact", head: true }),
      supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]).then(([u, p, r]) => {
      setStats({ users: u.count ?? 0, posts: p.count ?? 0, reports: r.count ?? 0 });
    });
  }, []);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const isAdmin = profile?.role === "admin";

  return (
    <View style={[{ flex: 1 }, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[ad.panelHeader, { paddingTop: topInset + 14, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Feather name="shield" size={18} color={colors.primary} />
            <Text style={[ad.panelTitle, { color: colors.foreground }]}>Admin Panel</Text>
          </View>
          <Text style={[ad.panelSub, { color: colors.mutedForeground }]}>Manage users, posts, and reports</Text>
        </View>
      </View>

      {/* Stats row */}
      <View style={[ad.statsBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {[
          { icon: "users" as const, label: "Total Users", value: stats.users, color: colors.primary },
          { icon: "file-text" as const, label: "Total Posts", value: stats.posts, color: colors.accent },
          { icon: "flag" as const, label: "Pending Reports", value: stats.reports, color: colors.destructive },
        ].map((s) => (
          <View key={s.label} style={ad.statItem}>
            <Feather name={s.icon} size={14} color={s.color} />
            <Text style={[ad.statItemNum, { color: colors.foreground }]}>{s.value}</Text>
            <Text style={[ad.statItemLbl, { color: colors.mutedForeground }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Tab bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={[{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }]}
        contentContainerStyle={{ paddingHorizontal: 12, gap: 4, flexDirection: "row" }}>
        {ADMIN_TABS.map((tab) => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)}
            style={[ad.tabBtn, activeTab === tab && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}>
            <Text style={[ad.tabBtnTxt, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>
              {tab === "Questions" ? "Q. Upload" : tab}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Tab content */}
      <View style={{ flex: 1 }}>
        {activeTab === "Reports" && <ReportsTab isAdmin={isAdmin} />}
        {activeTab === "Users" && <UsersTab />}
        {activeTab === "Posts" && <PostsTab />}
        {activeTab === "Questions" && <QuestionsTab />}
        {activeTab === "Tickets" && <TicketsTab />}
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const ad = StyleSheet.create({
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  panelTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  panelSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  statsBar: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1 },
  statItem: { alignItems: "center", gap: 2 },
  statItemNum: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statItemLbl: { fontSize: 10, fontFamily: "Inter_500Medium", textAlign: "center" },
  statsRow: { flexDirection: "row", gap: 10 },
  statBox: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12, alignItems: "center", gap: 4 },
  statNum: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLbl: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 12 },
  tabBtnTxt: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8 },
  tInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular" },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyTxt: { fontSize: 14, fontFamily: "Inter_400Regular" },
  reportCard: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 8 },
  reportHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  flagDot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  reporterName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  reportReason: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 1 },
  reportDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  reportContent: { borderRadius: 10, borderWidth: 1, padding: 10, gap: 2 },
  reportBody: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  reportActions: { flexDirection: "row", gap: 8, marginTop: 4 },
  reportActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  reportActionTxt: { fontSize: 13, fontFamily: "Inter_500Medium" },
  actionModalHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  actionModalTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  actionModalSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  cancelTxt: { fontSize: 14, fontFamily: "Inter_500Medium" },
  confirmBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  confirmTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  userCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: 1, padding: 12 },
  userAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  userAvatarImg: { width: 40, height: 40 },
  userAvatarTxt: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  userName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  userSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  roleBadgeTxt: { fontSize: 10, fontFamily: "Inter_700Bold" },
  dropBtn: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11 },
  dropTxt: { fontSize: 14, fontFamily: "Inter_400Regular", flex: 1 },
  dropSheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 12, paddingHorizontal: 16 },
  dropSheetTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 12 },
  dropOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  dropOptionTxt: { fontSize: 15, fontFamily: "Inter_500Medium" },
  postRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12 },
  postTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  postContent: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18, marginTop: 2 },
  deleteBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8 },
  qSection: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 12 },
  qSectionTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  typeBtn: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, alignItems: "center" },
  typeBtnTxt: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
  imgTabRow: { flexDirection: "row", padding: 3 },
  imgTab: { paddingHorizontal: 10, paddingVertical: 5 },
  imgTabTxt: { fontSize: 11, fontFamily: "Inter_700Bold" },
  imgPickRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  imgPickBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1 },
  optionBlock: { flexDirection: "row", gap: 10, borderLeftWidth: 3, paddingLeft: 10 },
  optionLabel: { fontSize: 14, fontFamily: "Inter_700Bold", width: 18, paddingTop: 10 },
  uploadBtn: { height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  uploadBtnTxt: { fontSize: 16, fontFamily: "Inter_700Bold" },
  previewOption: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 10, borderRadius: 10, borderWidth: 1 },
  previewOptionLabel: { fontSize: 14, fontFamily: "Inter_700Bold", width: 20, paddingTop: 2 },
  previewExp: { borderRadius: 10, borderWidth: 1, padding: 12, gap: 4 },
  previewExpLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase" },
  ticketRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: 1, padding: 14 },
  ticketIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
