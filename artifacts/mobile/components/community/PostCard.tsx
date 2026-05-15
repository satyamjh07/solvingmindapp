import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useColors } from "@/hooks/useColors";

export interface Post {
  id: string;
  user_id: string;
  content: string;
  tags: string[];
  likes: number;
  created_at: string;
  profiles?: { name: string; avatar_url?: string };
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

export function PostCard({ post, onLike }: PostCardProps) {
  const colors = useColors();
  const authorName = post.profiles?.name ?? "Anonymous";
  const initials = authorName.slice(0, 2).toUpperCase();

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: colors.primary + "44", borderRadius: 20 },
          ]}
        >
          <Text style={[styles.initials, { color: colors.primary }]}>
            {initials}
          </Text>
        </View>
        <View style={styles.authorInfo}>
          <Text style={[styles.authorName, { color: colors.foreground }]}>
            {authorName}
          </Text>
          <Text style={[styles.time, { color: colors.mutedForeground }]}>
            {timeAgo(post.created_at)}
          </Text>
        </View>
      </View>

      <Text style={[styles.content, { color: colors.foreground }]}>
        {post.content}
      </Text>

      {post.tags.length > 0 && (
        <View style={styles.tags}>
          {post.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} label={tag} variant="muted" />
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
          <Text style={[styles.actionText, { color: colors.mutedForeground }]}>
            {post.likes ?? 0}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="message-circle" size={14} color={colors.mutedForeground} />
          <Text style={[styles.actionText, { color: colors.mutedForeground }]}>
            Reply
          </Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  authorInfo: { flex: 1 },
  authorName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  time: { fontSize: 12, fontFamily: "Inter_400Regular" },
  content: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  footer: {
    flexDirection: "row",
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 5 },
  actionText: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
