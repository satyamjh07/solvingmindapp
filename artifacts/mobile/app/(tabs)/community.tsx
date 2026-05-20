import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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

import { PostCard, Post } from "@/components/community/PostCard";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

const PRESET_TAGS = [
  "doubts", "physics", "chemistry", "maths", "biology",
  "help", "jee", "neet", "organic", "physical", "strategy", "storytime",
];

async function uploadImageToCloudinary(uri: string): Promise<string> {
  const form = new FormData();
  form.append("file", { uri, type: "image/jpeg", name: "post.jpg" } as any);
  form.append("upload_preset", UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = await res.json();
  if (!json.secure_url) throw new Error("Upload failed");
  return json.secure_url;
}

interface Filters {
  tag: string;
  sort: "recent" | "popular";
  exam: "all" | "JEE" | "NEET";
}

function TagChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        tc.chip,
        {
          backgroundColor: active ? colors.primary : colors.secondary,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text style={[tc.text, { color: active ? "#fff" : colors.mutedForeground }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}
const tc = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 100, borderWidth: 1 },
  text: { fontSize: 13, fontFamily: "Inter_500Medium" },
});

function FilterModal({
  visible,
  filters,
  onApply,
  onClose,
}: {
  visible: boolean;
  filters: Filters;
  onApply: (f: Filters) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const [local, setLocal] = useState<Filters>(filters);
  const insets = useSafeAreaInsets();

  useEffect(() => { if (visible) setLocal(filters); }, [visible, filters]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={fm.backdrop} onPress={onClose} />
      <View style={[fm.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
        <View style={[fm.handle, { backgroundColor: colors.border }]} />

        <View style={fm.sheetHeader}>
          <Text style={[fm.sheetTitle, { color: colors.foreground }]}>Filters</Text>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 20, paddingHorizontal: 16 }}>
          {/* Sort */}
          <View style={{ gap: 10 }}>
            <Text style={[fm.label, { color: colors.mutedForeground }]}>Sort By</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {([["recent", "Most Recent"], ["popular", "Most Voted"]] as const).map(([val, lbl]) => (
                <TouchableOpacity
                  key={val}
                  onPress={() => setLocal((p) => ({ ...p, sort: val }))}
                  style={[
                    fm.optBtn,
                    {
                      backgroundColor: local.sort === val ? colors.primary + "22" : colors.secondary,
                      borderColor: local.sort === val ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Feather
                    name={val === "recent" ? "clock" : "trending-up"}
                    size={14}
                    color={local.sort === val ? colors.primary : colors.mutedForeground}
                  />
                  <Text style={[fm.optText, { color: local.sort === val ? colors.primary : colors.mutedForeground }]}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Exam */}
          <View style={{ gap: 10 }}>
            <Text style={[fm.label, { color: colors.mutedForeground }]}>Exam</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {(["all", "JEE", "NEET"] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  onPress={() => setLocal((p) => ({ ...p, exam: v }))}
                  style={[
                    fm.optBtn,
                    {
                      backgroundColor: local.exam === v ? colors.primary + "22" : colors.secondary,
                      borderColor: local.exam === v ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[fm.optText, { color: local.exam === v ? colors.primary : colors.mutedForeground }]}>
                    {v === "all" ? "All Exams" : v}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Tag */}
          <View style={{ gap: 10 }}>
            <Text style={[fm.label, { color: colors.mutedForeground }]}>Topic / Tag</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {["all", ...PRESET_TAGS].map((t) => (
                <TagChip
                  key={t}
                  label={t === "all" ? "All Topics" : `#${t}`}
                  active={local.tag === t}
                  onPress={() => setLocal((p) => ({ ...p, tag: t }))}
                />
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={{ paddingHorizontal: 16, marginTop: 16, gap: 10 }}>
          <TouchableOpacity
            onPress={() => { onApply(local); onClose(); }}
            style={[fm.applyBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.85}
          >
            <Text style={fm.applyText}>Apply Filters</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              const reset: Filters = { tag: "all", sort: "recent", exam: "all" };
              setLocal(reset);
              onApply(reset);
              onClose();
            }}
            activeOpacity={0.7}
          >
            <Text style={[fm.resetText, { color: colors.mutedForeground }]}>Reset to defaults</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const fm = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 12, maxHeight: "85%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1 },
  optBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  optText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  applyBtn: { height: 50, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  applyText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  resetText: { textAlign: "center", fontSize: 13, fontFamily: "Inter_400Regular", paddingVertical: 4 },
});

function CreatePostModal({
  visible,
  onClose,
  onPosted,
}: {
  visible: boolean;
  onClose: () => void;
  onPosted: (post: Post) => void;
}) {
  const colors = useColors();
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);

  const reset = () => {
    setTitle("");
    setContent("");
    setSelectedTags([]);
    setImages([]);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: 5 - images.length,
    });
    if (!result.canceled) {
      const newUris = result.assets.map((a) => a.uri);
      setImages((prev) => [...prev, ...newUris].slice(0, 5));
    }
  };

  const removeImage = (uri: string) => {
    setImages((prev) => prev.filter((u) => u !== uri));
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePost = async () => {
    if (!content.trim() || !profile?.id) return;
    setPosting(true);
    try {
      let imageUrls: string[] = [];
      if (images.length > 0 && CLOUD_NAME && UPLOAD_PRESET) {
        imageUrls = await Promise.all(images.map(uploadImageToCloudinary));
      }

      const { data, error } = await supabase
        .from("posts")
        .insert({
          user_id: profile.id,
          title: title.trim() || null,
          content: content.trim(),
          image_urls: imageUrls,
          tags: selectedTags,
        })
        .select("*, profiles(name, avatar_url, role)")
        .single();

      if (!error && data) {
        onPosted(data as Post);
        reset();
        onClose();
      }
    } catch (e) {
      console.warn("Post error", e);
    } finally {
      setPosting(false);
    }
  };

  const canPost = content.trim().length > 0 && !posting;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={[cp.container, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={[cp.header, { borderBottomColor: colors.border, paddingTop: Platform.OS === "android" ? insets.top + 12 : 20 }]}>
          <TouchableOpacity onPress={handleClose} style={cp.headerBtn}>
            <Text style={[cp.cancelTxt, { color: colors.mutedForeground }]}>Cancel</Text>
          </TouchableOpacity>
          <Text style={[cp.headerTitle, { color: colors.foreground }]}>Create Post</Text>
          <TouchableOpacity
            onPress={handlePost}
            disabled={!canPost}
            style={[cp.shareBtn, { backgroundColor: canPost ? colors.primary : colors.secondary }]}
          >
            {posting ? (
              <ActivityIndicator size={14} color="#fff" />
            ) : (
              <Text style={[cp.shareTxt, { color: canPost ? "#fff" : colors.mutedForeground }]}>Share</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Author row */}
          <View style={[cp.authorRow, { borderBottomColor: colors.border }]}>
            <View style={[cp.avatar, { backgroundColor: colors.primary + "33" }]}>
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={cp.avatarImg} contentFit="cover" />
              ) : (
                <Text style={[cp.avatarTxt, { color: colors.primary }]}>
                  {(profile?.name ?? "?").slice(0, 2).toUpperCase()}
                </Text>
              )}
            </View>
            <View>
              <Text style={[cp.authorName, { color: colors.foreground }]}>{profile?.name ?? "You"}</Text>
              <Text style={[cp.authorSub, { color: colors.mutedForeground }]}>Posting to Community</Text>
            </View>
          </View>

          {/* Title */}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title (optional)"
            placeholderTextColor={colors.mutedForeground}
            style={[cp.titleInput, { color: colors.foreground, borderBottomColor: colors.border }]}
            maxLength={120}
          />

          {/* Content */}
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="Share a doubt, insight, or achievement… LaTeX supported ($$\frac{a}{b}$$)"
            placeholderTextColor={colors.mutedForeground}
            multiline
            style={[cp.contentInput, { color: colors.foreground }]}
            textAlignVertical="top"
          />

          {/* Images section */}
          <View style={[cp.section, { borderTopColor: colors.border }]}>
            <View style={cp.sectionHeader}>
              <Feather name="image" size={15} color={colors.mutedForeground} />
              <Text style={[cp.sectionLabel, { color: colors.mutedForeground }]}>
                Photos ({images.length}/5)
              </Text>
              {images.length < 5 && (
                <TouchableOpacity onPress={pickImages} style={[cp.addImgBtn, { borderColor: colors.border }]}>
                  <Feather name="plus" size={14} color={colors.primary} />
                  <Text style={[cp.addImgTxt, { color: colors.primary }]}>Add Photo</Text>
                </TouchableOpacity>
              )}
            </View>

            {images.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {images.map((uri) => (
                  <View key={uri} style={cp.imgThumbWrap}>
                    <Image source={{ uri }} style={cp.imgThumb} contentFit="cover" />
                    <TouchableOpacity onPress={() => removeImage(uri)} style={cp.imgRemoveBtn}>
                      <Feather name="x" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Tags */}
          <View style={[cp.section, { borderTopColor: colors.border }]}>
            <View style={cp.sectionHeader}>
              <Feather name="tag" size={15} color={colors.mutedForeground} />
              <Text style={[cp.sectionLabel, { color: colors.mutedForeground }]}>Tags</Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PRESET_TAGS.map((t) => {
                const active = selectedTags.includes(t);
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => toggleTag(t)}
                    activeOpacity={0.7}
                    style={[
                      cp.tagChip,
                      {
                        backgroundColor: active ? colors.primary + "22" : colors.secondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[cp.tagTxt, { color: active ? colors.primary : colors.mutedForeground }]}>
                      #{t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const cp = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
  headerBtn: { minWidth: 64 },
  headerTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  cancelTxt: { fontSize: 15, fontFamily: "Inter_500Medium" },
  shareBtn: { minWidth: 64, height: 34, borderRadius: 100, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  shareTxt: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: 40, height: 40 },
  avatarTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  authorName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  authorSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  titleInput: { paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, fontFamily: "Inter_600SemiBold", borderBottomWidth: StyleSheet.hairlineWidth },
  contentInput: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 26, minHeight: 140 },
  section: { paddingHorizontal: 16, paddingVertical: 14, gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionLabel: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  addImgBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  addImgTxt: { fontSize: 12, fontFamily: "Inter_500Medium" },
  imgThumbWrap: { position: "relative" },
  imgThumb: { width: 90, height: 90, borderRadius: 8 },
  imgRemoveBtn: { position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" },
  tagChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100, borderWidth: 1 },
  tagTxt: { fontSize: 12, fontFamily: "Inter_500Medium" },
});

export default function CommunityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filters, setFilters] = useState<Filters>({ tag: "all", sort: "recent", exam: "all" });
  const [showFilter, setShowFilter] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const fabAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(fabAnim, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
  }, []);

  const fetchPosts = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    let q = supabase
      .from("posts")
      .select("*, profiles(name, avatar_url, role)")
      .limit(40);

    if (filters.tag !== "all") q = q.contains("tags", [filters.tag]);
    if (filters.sort === "popular") q = q.order("score", { ascending: false });
    else q = q.order("created_at", { ascending: false });

    const { data } = await q;
    setPosts(data ?? []);
    setLoading(false);
  }, [filters]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPosts();
    setRefreshing(false);
  };

  const handleLike = async (id: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, likes: (p.likes ?? 0) + 1 } : p))
    );
    if (isSupabaseConfigured) {
      await supabase.rpc("increment_post_likes", { post_id: id });
    }
  };

  const handlePosted = (post: Post) => {
    setPosts((prev) => [post, ...prev]);
  };

  const handleDeletePost = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const hasActiveFilters = filters.tag !== "all" || filters.sort !== "recent" || filters.exam !== "all";

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topInset + 14, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Community</Text>
          <View style={styles.headerActions}>
            {/* Filter button */}
            <TouchableOpacity
              onPress={() => setShowFilter(true)}
              activeOpacity={0.75}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: hasActiveFilters ? colors.primary + "22" : colors.secondary,
                  borderColor: hasActiveFilters ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather name="sliders" size={16} color={hasActiveFilters ? colors.primary : colors.mutedForeground} />
              {hasActiveFilters && <View style={[styles.filterDot, { backgroundColor: colors.primary }]} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Active filter pills */}
        {hasActiveFilters && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
            {filters.tag !== "all" && (
              <View style={[styles.activePill, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
                <Text style={[styles.activePillTxt, { color: colors.primary }]}>#{filters.tag}</Text>
                <TouchableOpacity onPress={() => setFilters((f) => ({ ...f, tag: "all" }))}>
                  <Feather name="x" size={11} color={colors.primary} />
                </TouchableOpacity>
              </View>
            )}
            {filters.sort !== "recent" && (
              <View style={[styles.activePill, { backgroundColor: colors.accent + "22", borderColor: colors.accent + "44" }]}>
                <Text style={[styles.activePillTxt, { color: colors.accent }]}>Most Voted</Text>
                <TouchableOpacity onPress={() => setFilters((f) => ({ ...f, sort: "recent" }))}>
                  <Feather name="x" size={11} color={colors.accent} />
                </TouchableOpacity>
              </View>
            )}
            {filters.exam !== "all" && (
              <View style={[styles.activePill, { backgroundColor: "#10B98122", borderColor: "#10B98144" }]}>
                <Text style={[styles.activePillTxt, { color: "#10B981" }]}>{filters.exam}</Text>
                <TouchableOpacity onPress={() => setFilters((f) => ({ ...f, exam: "all" }))}>
                  <Feather name="x" size={11} color="#10B981" />
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        )}
      </View>

      {/* Posts list */}
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />
      ) : posts.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="users" size={44} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            {isSupabaseConfigured ? "No posts yet" : "Connect Supabase"}
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            {isSupabaseConfigured ? "Be the first to share something!" : "Set EXPO_PUBLIC_SUPABASE_URL to load posts"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 100, gap: 12 }}
          showsVerticalScrollIndicator={false}
          onRefresh={onRefresh}
          refreshing={refreshing}
          renderItem={({ item }) => <PostCard post={item} onLike={handleLike} onDelete={handleDeletePost} />}
        />
      )}

      {/* FAB */}
      {profile && (
        <Animated.View
          style={[
            styles.fab,
            { bottom: bottomInset + 90 },
            { transform: [{ scale: fabAnim }], opacity: fabAnim },
          ]}
        >
          <TouchableOpacity
            onPress={() => setShowCreate(true)}
            activeOpacity={0.85}
            style={[styles.fabBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="edit-3" size={20} color="#fff" />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Filter Modal */}
      <FilterModal
        visible={showFilter}
        filters={filters}
        onApply={setFilters}
        onClose={() => setShowFilter(false)}
      />

      {/* Create Post Modal */}
      <CreatePostModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onPosted={handlePosted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, gap: 10 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  headerActions: { flexDirection: "row", gap: 10 },
  iconBtn: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  filterDot: { position: "absolute", top: 6, right: 6, width: 7, height: 7, borderRadius: 4 },
  activePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100, borderWidth: 1 },
  activePillTxt: { fontSize: 12, fontFamily: "Inter_500Medium" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  fab: { position: "absolute", right: 20 },
  fabBtn: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 },
});
