import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { CommentsModal } from "@/components/community/CommentsModal";
import { ReportModal } from "@/components/community/ReportModal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface Post {
  id: string;
  user_id: string;
  content: string;
  title?: string;
  tags: string[];
  likes?: number;
  score?: number;
  image_url?: string;
  image_urls?: string[] | string | null;
  created_at: string;
  profiles?: {
    name: string;
    avatar_url?: string;
    class?: string;
    role?: string;
  };
}

interface PostCardProps {
  post: Post;
  onLike?: (id: string) => void;
  onDelete?: (id: string) => void;
}

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function parseImageUrls(raw: string[] | string | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
    return [raw];
  } catch {
    return raw.length > 0 ? [raw] : [];
  }
}

function ImageGrid({ urls }: { urls: string[] }) {
  const { width } = useWindowDimensions();
  const [lightbox, setLightbox] = useState<string | null>(null);
  const colors = useColors();
  if (urls.length === 0) return null;
  const imgWidth = width - 64;
  const layoutStyle = () => {
    if (urls.length === 1) return { rows: [[0]] };
    if (urls.length === 2) return { rows: [[0, 1]] };
    if (urls.length === 3) return { rows: [[0], [1, 2]] };
    return { rows: [[0, 1], [2, 3]] };
  };
  const { rows } = layoutStyle();
  return (
    <>
      <View style={{ gap: 4 }}>
        {rows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: "row", gap: 4 }}>
            {row.map((idx) => {
              const url = urls[idx];
              const h = urls.length === 1 ? Math.min(imgWidth * 0.6, 240) : 120;
              const isExtra = urls.length > 4 && ri === rows.length - 1 && idx === row[row.length - 1];
              const extraCount = urls.length - 4;
              return (
                <TouchableOpacity
                  key={idx}
                  onPress={() => setLightbox(url)}
                  activeOpacity={0.88}
                  style={{ flex: 1, height: h, borderRadius: 8, overflow: "hidden", backgroundColor: colors.border }}
                >
                  <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="cover" transition={200} />
                  {isExtra && extraCount > 0 && (
                    <View style={[StyleSheet.absoluteFill, styles.extraOverlay]}>
                      <Text style={styles.extraText}>+{extraCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
      <Modal visible={!!lightbox} transparent animationType="fade" onRequestClose={() => setLightbox(null)}>
        <TouchableOpacity style={styles.lightboxBg} activeOpacity={1} onPress={() => setLightbox(null)}>
          {lightbox && (
            <Image source={{ uri: lightbox }} style={{ width: "100%", height: "80%" }} contentFit="contain" />
          )}
          <TouchableOpacity onPress={() => setLightbox(null)} style={styles.closeLb}>
            <Feather name="x" size={22} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export function PostCard({ post, onDelete }: PostCardProps) {
  const colors = useColors();
  const { user, profile } = useAuth();

  const isOwn = user?.id === post.user_id;
  const isStaff = profile?.role === "admin" || profile?.role === "mod";
  const canDelete = isOwn || isStaff;
  const canReport = !!user?.id && !isOwn;

  const authorName = post.profiles?.name ?? "Anonymous";
  const initials = authorName.slice(0, 2).toUpperCase();
  const avatarUrl = post.profiles?.avatar_url;
  const images = parseImageUrls(post.image_urls ?? post.image_url);

  const [voteScore, setVoteScore] = useState<number>(post.score ?? post.likes ?? 0);
  const [userVote, setUserVote] = useState<1 | -1 | 0>(0);
  const [commentCount, setCommentCount] = useState<number | null>(null);
  const [showComments, setShowComments] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const upAnim = useRef(new Animated.Value(1)).current;
  const downAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    // Fetch true vote sum from votes table (fixes stale score column)
    supabase
      .from("votes")
      .select("value")
      .eq("post_id", post.id)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const sum = data.reduce((acc: number, v: any) => acc + (v.value ?? 0), 0);
          setVoteScore(sum);
        }
      });
    supabase
      .from("comments")
      .select("id", { count: "exact", head: true })
      .eq("post_id", post.id)
      .then(({ count }) => setCommentCount(count ?? 0));
    if (!user?.id) return;
    supabase
      .from("votes")
      .select("value")
      .eq("post_id", post.id)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setUserVote(data.value as 1 | -1);
      });
  }, [post.id, user?.id]);

  const animateBounce = (anim: Animated.Value) => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 1.4, duration: 80, useNativeDriver: true }),
      Animated.spring(anim, { toValue: 1, friction: 4, tension: 100, useNativeDriver: true }),
    ]).start();
  };

  const handleVote = async (value: 1 | -1) => {
    if (!user?.id || !isSupabaseConfigured) return;
    const anim = value === 1 ? upAnim : downAnim;
    if (userVote === value) {
      setUserVote(0);
      setVoteScore((s) => s - value);
      await supabase.from("votes").delete().eq("post_id", post.id).eq("user_id", user.id);
    } else {
      const delta = value - userVote;
      animateBounce(anim);
      setUserVote(value);
      setVoteScore((s) => s + delta);
      await supabase
        .from("votes")
        .upsert({ post_id: post.id, user_id: user.id, value }, { onConflict: "post_id,user_id" });
    }
  };

  const handleDelete = () => {
    if (!isSupabaseConfigured) return;
    if (Platform.OS === "web") {
      (async () => {
        setDeleting(true);
        await supabase.from("posts").delete().eq("id", post.id);
        setDeleting(false);
        onDelete?.(post.id);
      })();
      return;
    }
    Alert.alert(
      isStaff && !isOwn ? "Delete Post" : "Delete Post",
      isStaff && !isOwn
        ? "Remove this post as a moderator?"
        : "Permanently delete your post?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            await supabase.from("posts").delete().eq("id", post.id);
            setDeleting(false);
            onDelete?.(post.id);
          },
        },
      ]
    );
  };

  return (
    <>
      <Card style={styles.card}>
        {/* Author row */}
        <View style={styles.header}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primary + "44" }]}>
              <Text style={[styles.initials, { color: colors.primary }]}>{initials}</Text>
            </View>
          )}
          <View style={styles.authorInfo}>
            <View style={styles.authorRow}>
              <Text style={[styles.authorName, { color: colors.foreground }]}>{authorName}</Text>
              {post.profiles?.role === "admin" && <Badge label="Admin" variant="primary" />}
              {post.profiles?.role === "mod" && <Badge label="Mod" variant="accent" />}
            </View>
            <Text style={[styles.time, { color: colors.mutedForeground }]}>{timeAgo(post.created_at)}</Text>
          </View>

          {/* Per-post action buttons in header (delete) */}
          {canDelete && (
            <TouchableOpacity
              onPress={handleDelete}
              disabled={deleting}
              hitSlop={8}
              style={[styles.headerAction, { backgroundColor: colors.destructive + "18" }]}
            >
              <Feather name="trash-2" size={13} color={colors.destructive} />
            </TouchableOpacity>
          )}
        </View>

        {post.title && (
          <Text style={[styles.title, { color: colors.foreground }]}>{post.title}</Text>
        )}
        <Text style={[styles.content, { color: colors.foreground }]}>{post.content}</Text>

        {images.length > 0 && <ImageGrid urls={images} />}

        {(post.tags?.length ?? 0) > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {(post.tags ?? []).slice(0, 5).map((tag) => (
              <Badge key={tag} label={`#${tag}`} variant="muted" />
            ))}
          </ScrollView>
        )}

        {/* Actions: vote + comments + report */}
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          {/* Upvote */}
          <Animated.View style={{ transform: [{ scale: upAnim }] }}>
            <TouchableOpacity style={styles.voteBtn} onPress={() => handleVote(1)} activeOpacity={0.7}>
              <Feather name="chevron-up" size={18} color={userVote === 1 ? colors.primary : colors.mutedForeground} />
            </TouchableOpacity>
          </Animated.View>

          {/* Score */}
          <Text style={[styles.scoreText, {
            color: voteScore > 0 ? colors.primary : voteScore < 0 ? colors.destructive : colors.mutedForeground,
          }]}>
            {voteScore}
          </Text>

          {/* Downvote */}
          <Animated.View style={{ transform: [{ scale: downAnim }] }}>
            <TouchableOpacity style={styles.voteBtn} onPress={() => handleVote(-1)} activeOpacity={0.7}>
              <Feather name="chevron-down" size={18} color={userVote === -1 ? colors.destructive : colors.mutedForeground} />
            </TouchableOpacity>
          </Animated.View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Comments */}
          <TouchableOpacity style={styles.action} onPress={() => setShowComments(true)} activeOpacity={0.7}>
            <Feather name="message-circle" size={14} color={colors.mutedForeground} />
            <Text style={[styles.actionText, { color: colors.mutedForeground }]}>
              {commentCount !== null ? commentCount : "Reply"}
            </Text>
          </TouchableOpacity>

          {/* Report (only for other people's posts) */}
          {canReport && (
            <TouchableOpacity style={styles.action} onPress={() => setShowReport(true)} activeOpacity={0.7}>
              <Feather name="flag" size={14} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </Card>

      <CommentsModal
        postId={post.id}
        visible={showComments}
        onClose={() => setShowComments(false)}
        onCommentCountChange={setCommentCount}
      />

      <ReportModal
        visible={showReport}
        onClose={() => setShowReport(false)}
        postId={post.id}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  authorInfo: { flex: 1 },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  authorName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  time: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  headerAction: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontFamily: "Inter_600SemiBold", lineHeight: 22 },
  content: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  footer: { flexDirection: "row", gap: 8, paddingTop: 10, borderTopWidth: 1, alignItems: "center" },
  voteBtn: { padding: 4 },
  scoreText: { fontSize: 14, fontFamily: "Inter_700Bold", minWidth: 24, textAlign: "center" },
  divider: { width: 1, height: 16, marginHorizontal: 4 },
  action: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 4 },
  actionText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  extraOverlay: { backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  extraText: { color: "#fff", fontSize: 22, fontFamily: "Inter_700Bold" },
  lightboxBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
  closeLb: { position: "absolute", top: 56, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
});
