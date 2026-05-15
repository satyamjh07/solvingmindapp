import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

async function uploadToCloudinary(uri: string): Promise<string> {
  const form = new FormData();
  form.append("file", { uri, type: "image/jpeg", name: "avatar.jpg" } as any);
  form.append("upload_preset", UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = await res.json();
  if (!json.secure_url) throw new Error(json.error?.message ?? "Upload failed");
  return json.secure_url;
}

function EditableField({
  label,
  icon,
  value,
  onSave,
  multiline,
  keyboardType,
  placeholder,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  value: string;
  onSave: (v: string) => Promise<void>;
  multiline?: boolean;
  keyboardType?: "default" | "numeric";
  placeholder?: string;
}) {
  const colors = useColors();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setText(value); }, [value]);

  const handleSave = async () => {
    setSaving(true);
    await onSave(text);
    setSaving(false);
    setEditing(false);
  };

  const handleCancel = () => {
    setText(value);
    setEditing(false);
  };

  return (
    <View style={[ef.row, { borderBottomColor: colors.border }]}>
      <View style={[ef.iconWrap, { backgroundColor: colors.primary + "22" }]}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[ef.label, { color: colors.mutedForeground }]}>{label}</Text>
        {editing ? (
          <TextInput
            style={[ef.input, { color: colors.foreground, borderColor: colors.primary }]}
            value={text}
            onChangeText={setText}
            multiline={multiline}
            autoFocus
            keyboardType={keyboardType ?? "default"}
            placeholder={placeholder}
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="sentences"
          />
        ) : (
          <Text style={[ef.value, { color: text ? colors.foreground : colors.mutedForeground }]} numberOfLines={multiline ? 3 : 1}>
            {text || (placeholder ?? "Tap to add")}
          </Text>
        )}
      </View>
      {editing ? (
        <View style={ef.btnGroup}>
          <TouchableOpacity onPress={handleCancel} style={ef.cancelBtn}>
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} disabled={saving} style={[ef.saveBtn, { backgroundColor: colors.primary }]}>
            {saving ? <ActivityIndicator size={12} color="#fff" /> : <Feather name="check" size={16} color="#fff" />}
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity onPress={() => setEditing(true)} style={ef.editBtn}>
          <Feather name="edit-2" size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const ef = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 10, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  value: { fontSize: 14, fontFamily: "Inter_400Regular" },
  input: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 6,
    marginTop: 2,
  },
  btnGroup: { flexDirection: "row", gap: 8 },
  saveBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  cancelBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  editBtn: { padding: 4 },
});

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, signOut, updateProfile } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarScale = useRef(new Animated.Value(1)).current;

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const initials = (profile?.name ?? "??").slice(0, 2).toUpperCase();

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

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow access to your photo library to update your profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    Animated.sequence([
      Animated.timing(avatarScale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.timing(avatarScale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();

    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      Alert.alert("Not configured", "Cloudinary is not set up yet.");
      return;
    }

    try {
      setUploadingAvatar(true);
      const url = await uploadToCloudinary(result.assets[0].uri);
      const { error } = await updateProfile({ avatar_url: url });
      if (error) throw error;
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Upload failed", e?.message ?? "Please try again.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saveField = async (field: string, value: string) => {
    const updates: any = { [field]: field === "target_year" ? parseInt(value) || undefined : value };
    const { error } = await updateProfile(updates);
    if (error) Alert.alert("Save failed", "Could not save changes.");
    else await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: topInset + 16,
          paddingBottom: bottomInset + 100,
          paddingHorizontal: 16,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.pageTitle, { color: colors.foreground }]}>Profile</Text>

        {/* Avatar Card */}
        <Card padding={20}>
          <View style={styles.avatarSection}>
            <Animated.View style={{ transform: [{ scale: avatarScale }] }}>
              <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.8} style={styles.avatarWrap}>
                {profile?.avatar_url ? (
                  <Image
                    source={{ uri: profile.avatar_url }}
                    style={[styles.avatar, { borderColor: colors.primary + "66" }]}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      styles.avatarFallback,
                      { backgroundColor: colors.primary + "33", borderColor: colors.primary + "55" },
                    ]}
                  >
                    {uploadingAvatar ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Text style={[styles.avatarText, { color: colors.primary }]}>{initials}</Text>
                    )}
                  </View>
                )}
                {uploadingAvatar && (
                  <View style={[StyleSheet.absoluteFill, styles.avatarOverlay]}>
                    <ActivityIndicator color="#fff" />
                  </View>
                )}
                <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
                  <Feather name="camera" size={12} color="#fff" />
                </View>
              </TouchableOpacity>
            </Animated.View>

            <View style={styles.profileText}>
              <Text style={[styles.profileName, { color: colors.foreground }]}>{profile?.name ?? "Aspirant"}</Text>
              <View style={styles.badgeRow}>
                {profile?.exam_type && <Badge label={profile.exam_type} variant="primary" />}
                {profile?.target_year && <Badge label={`JEE ${profile.target_year}`} variant="muted" />}
                {profile?.stream && <Badge label={profile.stream} variant="muted" />}
              </View>
              {profile?.bio && (
                <Text style={[styles.bioPreview, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {profile.bio}
                </Text>
              )}
            </View>
          </View>
        </Card>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          {[
            { icon: "zap" as const, label: "Aura Score", value: (profile?.aura_score ?? 0).toLocaleString(), color: colors.accent },
            { icon: "zap" as const, label: "Streak", value: String(profile?.streak ?? 0), color: "#F59E0B" },
          ].map((s) => (
            <Card key={s.label} padding={14} style={styles.statBox}>
              <Feather name={s.icon} size={18} color={s.color} />
              <Text style={[styles.statValue, { color: colors.foreground }]}>{s.value}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
            </Card>
          ))}
        </View>

        {/* Editable Profile */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>About</Text>
          <Card padding={16} style={{ gap: 0 }}>
            <EditableField
              label="Bio"
              icon="file-text"
              value={profile?.bio ?? ""}
              onSave={(v) => saveField("bio", v)}
              multiline
              placeholder="Tell aspirants about yourself…"
            />
            <EditableField
              label="Target Year"
              icon="calendar"
              value={profile?.target_year ? String(profile.target_year) : ""}
              onSave={(v) => saveField("target_year", v)}
              keyboardType="numeric"
              placeholder="e.g. 2026"
            />
          </Card>
        </View>

        {/* Account Info (read-only) */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Account</Text>
          <Card padding={0} style={styles.settingsCard}>
            {[
              { icon: "user" as const, label: "Name", value: profile?.name ?? "—" },
              { icon: "book-open" as const, label: "Target Exam", value: profile?.exam_type ?? "—" },
              ...(profile?.stream ? [{ icon: "layers" as const, label: "Stream", value: profile.stream }] : []),
            ].map((item) => (
              <View key={item.label} style={[styles.settingRow, { borderBottomColor: colors.border }]}>
                <View style={[styles.settingIcon, { backgroundColor: colors.primary + "22" }]}>
                  <Feather name={item.icon} size={15} color={colors.primary} />
                </View>
                <Text style={[styles.settingLabel, { color: colors.foreground }]}>{item.label}</Text>
                <View style={{ flex: 1 }} />
                <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>{item.value}</Text>
              </View>
            ))}
          </Card>
        </View>

        {/* App info */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>App</Text>
          <Card padding={0} style={styles.settingsCard}>
            <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
              <View style={[styles.settingIcon, { backgroundColor: colors.primary + "22" }]}>
                <Feather name="info" size={15} color={colors.primary} />
              </View>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Version</Text>
              <View style={{ flex: 1 }} />
              <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>1.0.0</Text>
            </View>
            <View style={[styles.settingRow, { borderBottomColor: "transparent" }]}>
              <View style={[styles.settingIcon, { backgroundColor: colors.primary + "22" }]}>
                <Feather name="globe" size={15} color={colors.primary} />
              </View>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Platform</Text>
              <View style={{ flex: 1 }} />
              <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>
                {Platform.OS.charAt(0).toUpperCase() + Platform.OS.slice(1)}
              </Text>
            </View>
          </Card>
        </View>

        {/* Sign Out */}
        <Card padding={0} style={styles.settingsCard}>
          <TouchableOpacity
            onPress={signingOut ? undefined : handleSignOut}
            activeOpacity={0.7}
            style={[styles.settingRow, { borderBottomColor: "transparent" }]}
            disabled={signingOut}
          >
            <View style={[styles.settingIcon, { backgroundColor: colors.destructive + "22" }]}>
              <Feather name="log-out" size={15} color={colors.destructive} />
            </View>
            <Text style={[styles.settingLabel, { color: colors.destructive }]}>
              {signingOut ? "Signing out…" : "Sign Out"}
            </Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  avatarSection: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  avatarWrap: { position: "relative" },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 2 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 26, fontFamily: "Inter_700Bold" },
  avatarOverlay: {
    borderRadius: 36,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  profileText: { flex: 1, gap: 6 },
  profileName: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  bioPreview: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },

  statsRow: { flexDirection: "row", gap: 12 },
  statBox: { flex: 1, alignItems: "center", gap: 4 },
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
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  settingLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  settingValue: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
