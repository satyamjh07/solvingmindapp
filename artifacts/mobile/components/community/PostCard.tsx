import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useColors } from "@/hooks/useColors";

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
                  <Image
                    source={{ uri: url }}
                    style={{ flex: 1 }}
                    contentFit="cover"
                    transition={200}
                  />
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
        <TouchableOpacity
          style={styles.lightboxBg}
          activeOpacity={1}
          onPress={() => setLightbox(null)}
        >
          {lightbox && (
            <Image
              source={{ uri: lightbox }}
              style={{ width: "100%", height: "80%" }}
              contentFit="contain"
            />
          )}
          <TouchableOpacity onPress={() => setLightbox(null)} style={styles.closeLb}>
            <Feather name="x" size={22} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export function PostCard({ post, onLike }: PostCardProps) {
  const colors = useColors();
  const authorName = post.profiles?.name ?? "Anonymous";
  const initials = authorName.slice(0, 2).toUpperCase();
  const avatarUrl = post.profiles?.avatar_url;
  const images = parseImageUrls(post.image_urls ?? post.image_url);
  const likes = post.likes ?? post.score ?? 0;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={styles.avatar}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primary + "44" }]}>
            <Text style={[styles.initials, { color: colors.primary }]}>{initials}</Text>
          </View>
        )}
        <View style={styles.authorInfo}>
          <View style={styles.authorRow}>
            <Text style={[styles.authorName, { color: colors.foreground }]}>{authorName}</Text>
            {post.profiles?.role === "admin" && (
              <Badge label="Staff" variant="primary" />
            )}
          </View>
          <Text style={[styles.time, { color: colors.mutedForeground }]}>{timeAgo(post.created_at)}</Text>
        </View>
      </View>

      {post.title && (
        <Text style={[styles.title, { color: colors.foreground }]}>{post.title}</Text>
      )}

      <Text style={[styles.content, { color: colors.foreground }]}>{post.content}</Text>

      {images.length > 0 && <ImageGrid urls={images} />}

      {(post.tags?.length ?? 0) > 0 && (
        <View style={styles.tags}>
          {(post.tags ?? []).slice(0, 4).map((tag) => (
            <Badge key={tag} label={`#${tag}`} variant="muted" />
          ))}
        </View>
      )}

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={styles.action}
          onPress={() => onLike?.(post.id)}
          activeOpacity={0.7}
        >
          <Feather name="zap" size={14} color={colors.accent} />
          <Text style={[styles.actionText, { color: colors.mutedForeground }]}>{likes}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="message-circle" size={14} color={colors.mutedForeground} />
          <Text style={[styles.actionText, { color: colors.mutedForeground }]}>Reply</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="share-2" size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  authorInfo: { flex: 1 },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  authorName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  time: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  title: { fontSize: 15, fontFamily: "Inter_600SemiBold", lineHeight: 22 },
  content: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  footer: {
    flexDirection: "row",
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: "center",
  },
  action: { flexDirection: "row", alignItems: "center", gap: 5 },
  actionText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  extraOverlay: {
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  extraText: { color: "#fff", fontSize: 22, fontFamily: "Inter_700Bold" },
  lightboxBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeLb: {
    position: "absolute",
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
});
