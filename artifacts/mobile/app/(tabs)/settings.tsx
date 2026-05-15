import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

interface SettingItemProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}

function SettingItem({ icon, label, value, onPress, danger }: SettingItemProps) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.settingItem, { borderBottomColor: colors.border }]}
      disabled={!onPress}
    >
      <View
        style={[
          styles.settingIcon,
          {
            backgroundColor: danger ? colors.destructive + "22" : colors.primary + "22",
          },
        ]}
      >
        <Feather
          name={icon}
          size={16}
          color={danger ? colors.destructive : colors.primary}
        />
      </View>
      <Text
        style={[
          styles.settingLabel,
          { color: danger ? colors.destructive : colors.foreground },
        ]}
      >
        {label}
      </Text>
      <View style={{ flex: 1 }} />
      {value && (
        <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>
          {value}
        </Text>
      )}
      {onPress && (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = () => {
    if (Platform.OS === "web") {
      setSigningOut(true);
      signOut().then(() => router.replace("/auth/login"));
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setSigningOut(true);
          await signOut();
          router.replace("/auth/login");
        },
      },
    ]);
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const initials = profile?.name?.slice(0, 2).toUpperCase() ?? "??";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topInset + 16,
        paddingBottom: bottomInset + 100,
        paddingHorizontal: 16,
        gap: 24,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: colors.foreground }]}>
        Profile
      </Text>

      {/* Avatar Card */}
      <Card padding={20} style={styles.profileCard}>
        <View style={[styles.avatar, { backgroundColor: colors.primary + "33", borderColor: colors.primary + "55" }]}>
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {initials}
          </Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.foreground }]}>
            {profile?.name ?? "—"}
          </Text>
          <View style={styles.profileMeta}>
            {profile?.exam_type && (
              <Badge label={profile.exam_type} variant="primary" />
            )}
            {profile?.target_year && (
              <Badge label={String(profile.target_year)} variant="muted" />
            )}
          </View>
        </View>
      </Card>

      {/* Stats */}
      <View style={styles.statsRow}>
        <Card padding={14} style={styles.statBox}>
          <Feather name="zap" size={18} color={colors.accent} />
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {(profile?.aura_score ?? 0).toLocaleString()}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Aura
          </Text>
        </Card>
        <Card padding={14} style={styles.statBox}>
          <Feather name="flame" size={18} color={(colors as any).streak} />
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {profile?.streak ?? 0}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Streak
          </Text>
        </Card>
      </View>

      {/* Account Settings */}
      <View>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
          Account
        </Text>
        <Card padding={0} style={styles.settingsCard}>
          <SettingItem
            icon="user"
            label="Name"
            value={profile?.name ?? "—"}
          />
          <SettingItem
            icon="book-open"
            label="Target Exam"
            value={profile?.exam_type ?? "—"}
          />
          {profile?.target_year && (
            <SettingItem
              icon="calendar"
              label="Target Year"
              value={String(profile.target_year)}
            />
          )}
          {profile?.stream && (
            <SettingItem
              icon="layers"
              label="Stream"
              value={profile.stream}
            />
          )}
        </Card>
      </View>

      {/* App Info */}
      <View>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
          App
        </Text>
        <Card padding={0} style={styles.settingsCard}>
          <SettingItem icon="info" label="Version" value="1.0.0" />
          <SettingItem
            icon="globe"
            label="Platform"
            value={Platform.OS.charAt(0).toUpperCase() + Platform.OS.slice(1)}
          />
        </Card>
      </View>

      {/* Sign Out */}
      <Card padding={0} style={styles.settingsCard}>
        <SettingItem
          icon="log-out"
          label={signingOut ? "Signing out…" : "Sign Out"}
          onPress={signingOut ? undefined : handleSignOut}
          danger
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontFamily: "Inter_700Bold" },
  profileInfo: { flex: 1, gap: 8 },
  profileName: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  profileMeta: { flexDirection: "row", gap: 6 },
  statsRow: { flexDirection: "row", gap: 12 },
  statBox: { flex: 1, alignItems: "center", gap: 6 },
  statValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 4,
  },
  settingsCard: { overflow: "hidden" },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  settingLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  settingValue: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
