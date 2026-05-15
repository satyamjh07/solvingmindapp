import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PostCard, Post } from "@/components/community/PostCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const PRESET_TAGS = [
  "doubts", "physics", "chemistry", "maths", "help",
  "jee", "neet", "organic", "physical", "strategy", "storytime",
];

export default function CommunityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTag, setActiveTag] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);

  const fetchPosts = useCallback(async () => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    let q = supabase
      .from("posts")
      .select("*, profiles(name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(30);

    if (activeTag !== "all") {
      q = q.contains("tags", [activeTag]);
    }

    const { data } = await q;
    setPosts(data ?? []);
    setLoading(false);
  }, [activeTag]);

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

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const submitPost = async () => {
    if (!newContent.trim() || !profile?.user_id) return;
    setPosting(true);
    const { data } = await supabase
      .from("posts")
      .insert({
        user_id: profile.user_id,
        content: newContent.trim(),
        tags: selectedTags,
        likes: 0,
      })
      .select("*, profiles(name, avatar_url)")
      .single();
    if (data) setPosts((prev) => [data, ...prev]);
    setPosting(false);
    setNewContent("");
    setSelectedTags([]);
    setShowCreate(false);
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset + 12,
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Community
          </Text>
          {profile && (
            <TouchableOpacity
              onPress={() => setShowCreate(true)}
              style={[styles.newPostBtn, { backgroundColor: colors.primary, borderRadius: 100 }]}
              activeOpacity={0.8}
            >
              <Feather name="edit-2" size={14} color={colors.primaryForeground} />
              <Text style={[styles.newPostText, { color: colors.primaryForeground }]}>
                Post
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Tag filter */}
        <FlatList
          data={["all", ...PRESET_TAGS]}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
          keyExtractor={(i) => i}
          scrollEnabled
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setActiveTag(item)}
              activeOpacity={0.7}
              style={[
                styles.tagChip,
                {
                  backgroundColor:
                    activeTag === item ? colors.primary : colors.secondary,
                  borderColor:
                    activeTag === item ? colors.primary : colors.border,
                  borderRadius: 100,
                },
              ]}
            >
              <Text
                style={[
                  styles.tagChipText,
                  {
                    color:
                      activeTag === item
                        ? colors.primaryForeground
                        : colors.mutedForeground,
                  },
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : posts.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="users" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            {isSupabaseConfigured ? "No posts yet" : "Connect Supabase"}
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            {isSupabaseConfigured
              ? "Be the first to share something!"
              : "Set EXPO_PUBLIC_SUPABASE_URL to load posts"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: bottomInset + 100,
            gap: 12,
          }}
          showsVerticalScrollIndicator={false}
          onRefresh={onRefresh}
          refreshing={refreshing}
          renderItem={({ item }) => (
            <PostCard post={item} onLike={handleLike} />
          )}
        />
      )}

      {/* Create Post Modal */}
      <Modal
        visible={showCreate}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowCreate(false)}
      >
        <View
          style={[styles.modal, { backgroundColor: colors.background }]}
        >
          <View
            style={[
              styles.modalHeader,
              { borderBottomColor: colors.border },
            ]}
          >
            <TouchableOpacity onPress={() => setShowCreate(false)}>
              <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              New Post
            </Text>
            <Button
              title="Share"
              onPress={submitPost}
              loading={posting}
              disabled={!newContent.trim()}
              style={{ height: 36, paddingHorizontal: 16 }}
            />
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <TextInput
              value={newContent}
              onChangeText={setNewContent}
              placeholder="Share a doubt, insight, or story..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                styles.postInput,
                { color: colors.foreground },
              ]}
              autoFocus
            />

            <View style={styles.tagSection}>
              <Text style={[styles.tagLabel, { color: colors.mutedForeground }]}>
                Add tags
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.tagRow}>
                  {PRESET_TAGS.map((t) => (
                    <TouchableOpacity
                      key={t}
                      onPress={() => toggleTag(t)}
                      activeOpacity={0.7}
                      style={[
                        styles.tagChip,
                        {
                          backgroundColor: selectedTags.includes(t)
                            ? colors.primary + "33"
                            : colors.secondary,
                          borderColor: selectedTags.includes(t)
                            ? colors.primary
                            : colors.border,
                          borderRadius: 100,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagChipText,
                          {
                            color: selectedTags.includes(t)
                              ? colors.primary
                              : colors.mutedForeground,
                          },
                        ]}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  newPostBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
  },
  newPostText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  tagChipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 40 },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: 1,
  },
  cancelText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  modalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  postInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 26,
    textAlignVertical: "top",
  },
  tagSection: { padding: 16, gap: 10 },
  tagLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  tagRow: { flexDirection: "row", gap: 8 },
});
