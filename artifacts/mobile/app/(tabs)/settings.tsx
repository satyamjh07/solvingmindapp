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

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { type ThemePreference, useTheme } from "@/contexts/ThemeContext";
import { useColors } from "@/hooks/useColors";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

const CLASS_OPTIONS = ["CLASS 11", "CLASS 12", "DROPPER"] as const;
const YEAR_OPTIONS = ["2025", "2026", "2027", "2028", "2029"] as const;
const EXAM_OPTIONS = ["JEE", "NEET"] as const;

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

// ─── Option Picker Sheet ──────────────────────────────────────────────────────

function OptionPickerSheet<T extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: readonly T[];
  selected: string;
  onSelect: (v: T) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={ps.backdrop} onPress={onClose} />
      <View style={[ps.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
        <View style={[ps.handle, { backgroundColor: colors.border }]} />
        <View style={ps.sheetHeader}>
          <Text style={[ps.sheetTitle, { color: colors.foreground }]}>{title}</Text>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
        {options.map((opt) => {
          const active = opt === selected;
          return (
            <TouchableOpacity
              key={opt}
              onPress={() => { onSelect(opt); onClose(); }}
              activeOpacity={0.7}
              style={[ps.option, { borderBottomColor: colors.border }]}
            >
              <Text style={[ps.optionTxt, { color: active ? colors.primary : colors.foreground }]}>{opt}</Text>
              {active && <Feather name="check" size={16} color={colors.primary} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </Modal>
  );
}

const ps = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 8 },
  sheetTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth },
  optionTxt: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

// ─── Picker Row (for enum fields) ────────────────────────────────────────────

function PickerRow({
  label,
  icon,
  value,
  placeholder,
  onPress,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  value: string;
  placeholder?: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[ie.row, { borderBottomColor: colors.border }]}
    >
      <View style={[ie.iconBox, { backgroundColor: colors.primary + "22" }]}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[ie.label, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[ie.value, { color: value ? colors.foreground : colors.mutedForeground }]}>
          {value || (placeholder ?? "Not set")}
        </Text>
      </View>
      <Feather name="chevron-down" size={15} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

// ─── Inline Text Edit ─────────────────────────────────────────────────────────

function InlineEdit({
  label,
  icon,
  value,
  onSave,
  multiline,
  keyboardType,
  placeholder,
  editable = true,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  value: string;
  onSave?: (v: string) => Promise<void>;
  multiline?: boolean;
  keyboardType?: "default" | "numeric" | "email-address";
  placeholder?: string;
  editable?: boolean;
}) {
  const colors = useColors();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setText(value); }, [value]);

  const handleSave = async () => {
    if (!onSave) return;
    setSaving(true);
    await onSave(text.trim());
    setSaving(false);
    setEditing(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <View style={[ie.row, { borderBottomColor: colors.border }]}>
      <View style={[ie.iconBox, { backgroundColor: editable ? colors.primary + "22" : colors.secondary }]}>
        <Feather name={icon} size={15} color={editable ? colors.primary : colors.mutedForeground} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[ie.label, { color: colors.mutedForeground }]}>{label}</Text>
        {editing ? (
          <TextInput
            value={text}
            onChangeText={setText}
            style={[ie.input, { color: colors.foreground, borderColor: colors.primary }]}
            multiline={multiline}
            keyboardType={keyboardType ?? "default"}
            placeholder={placeholder}
            placeholderTextColor={colors.mutedForeground}
            autoFocus
            autoCapitalize="sentences"
          />
        ) : (
          <Text
            style={[ie.value, { color: text ? colors.foreground : colors.mutedForeground }]}
            numberOfLines={multiline ? 3 : 1}
          >
            {text || (placeholder ?? "Not set")}
          </Text>
        )}
      </View>
      {editable && (
        editing ? (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity onPress={() => { setText(value); setEditing(false); }} style={ie.cancelBtn}>
              <Feather name="x" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} disabled={saving} style={[ie.saveBtn, { backgroundColor: colors.primary }]}>
              {saving ? <ActivityIndicator size={13} color="#fff" /> : <Feather name="check" size={15} color="#fff" />}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={() => setEditing(true)} style={ie.editBtn}>
            <Feather name="edit-2" size={14} color={colors.mutedForeground} />
          </TouchableOpacity>
        )
      )}
    </View>
  );
}

const ie = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 13, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  iconBox: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 10, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.6 },
  value: { fontSize: 14, fontFamily: "Inter_400Regular" },
  input: { fontSize: 14, fontFamily: "Inter_400Regular", paddingHorizontal: 8, paddingVertical: 5, borderWidth: 1, borderRadius: 7, marginTop: 2 },
  saveBtn: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cancelBtn: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  editBtn: { padding: 6 },
});

// ─── Main Settings Screen ─────────────────────────────────────────────────────

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, user, signOut, updateProfile } = useAuth();
  const { preference: themePref, setPreference: setThemePref, resolvedTheme } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarScale = useRef(new Animated.Value(1)).current;

  const [showClassPicker, setShowClassPicker] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [showExamPicker, setShowExamPicker] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const initials = (profile?.name ?? "??").slice(0, 2).toUpperCase();
  const email = user?.email ?? "—";

  const save = async (field: string, value: string) => {
    const { error } = await updateProfile({ [field]: value } as any);
    if (error) Alert.alert("Save failed", "Could not save. Try again.");
    else await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow photo access to update your profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;

    Animated.sequence([
      Animated.timing(avatarScale, { toValue: 0.9, duration: 80, useNativeDriver: true }),
      Animated.timing(avatarScale, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();

    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      Alert.alert("Not configured", "Cloudinary is not set up. Add EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME.");
      return;
    }
    try {
      setUploadingAvatar(true);
      const url = await uploadToCloudinary(result.assets[0].uri);
      await updateProfile({ avatar_url: url });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Upload failed", e?.message ?? "Try again.");
    } finally {
      setUploadingAvatar(false);
    }
  };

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
          gap: 22,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.pageTitle, { color: colors.foreground }]}>Profile</Text>

        {/* Avatar + identity card */}
        <Card padding={20} style={{ gap: 16 }}>
          <View style={styles.avatarRow}>
            <Animated.View style={{ transform: [{ scale: avatarScale }] }}>
              <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.8} style={styles.avatarWrap}>
                {profile?.avatar_url ? (
                  <Image
                    source={{ uri: profile.avatar_url }}
                    style={[styles.avatar, { borderColor: colors.primary + "66" }]}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primary + "33", borderColor: colors.primary + "55" }]}>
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
                <View style={[styles.cameraBadge, { backgroundColor: colors.primary }]}>
                  <Feather name="camera" size={11} color="#fff" />
                </View>
              </TouchableOpacity>
            </Animated.View>

            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[styles.profileName, { color: colors.foreground }]} numberOfLines={1}>
                {profile?.name ?? "Aspirant"}
              </Text>
              <Text style={[styles.profileEmail, { color: colors.mutedForeground }]} numberOfLines={1}>
                {email}
              </Text>
              <View style={styles.badgeRow}>
                {profile?.exam_type && <Badge label={profile.exam_type} variant="primary" />}
                {profile?.stream && <Badge label={profile.stream} variant="muted" />}
                {profile?.target_year && <Badge label={String(profile.target_year)} variant="muted" />}
              </View>
              {profile?.bio ? (
                <Text style={[styles.bioText, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {profile.bio}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Stats row */}
          <View style={[styles.statsDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statsRow}>
            {[
              { icon: "zap" as const, label: "Aura", value: (profile?.aura_score ?? 0).toLocaleString(), color: colors.accent },
              { icon: "trending-up" as const, label: "Streak", value: `${profile?.streak ?? 0}d`, color: "#F59E0B" },
              { icon: "award" as const, label: "Level", value: profile?.aura_level ?? "Level 1", color: colors.primary },
            ].map((s) => (
              <View key={s.label} style={styles.statItem}>
                <Feather name={s.icon} size={14} color={s.color} />
                <Text style={[styles.statValue, { color: colors.foreground }]}>{s.value}</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Editable fields */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Edit Profile</Text>
          <Card padding={16} style={{ gap: 0 }}>
            <InlineEdit
              label="Display Name"
              icon="user"
              value={profile?.name ?? ""}
              onSave={(v) => save("name", v)}
              placeholder="Your full name"
            />
            <InlineEdit
              label="Bio"
              icon="file-text"
              value={profile?.bio ?? ""}
              onSave={(v) => save("bio", v)}
              multiline
              placeholder="Tell the community about yourself…"
            />

            {/* Class — enum picker */}
            <PickerRow
              label="Class / Status"
              icon="layers"
              value={profile?.stream ?? ""}
              placeholder="Select your class"
              onPress={() => setShowClassPicker(true)}
            />

            {/* Target Year — enum picker */}
            <PickerRow
              label="Target Year"
              icon="calendar"
              value={profile?.target_year ? String(profile.target_year) : ""}
              placeholder="Select target year"
              onPress={() => setShowYearPicker(true)}
            />

            {/* Exam type — enum picker */}
            <PickerRow
              label="Target Exam"
              icon="target"
              value={profile?.exam_type ?? ""}
              placeholder="JEE or NEET?"
              onPress={() => setShowExamPicker(true)}
            />

            {/* Email — read only */}
            <InlineEdit
              label="Email"
              icon="mail"
              value={email}
              editable={false}
              placeholder="—"
            />
          </Card>
        </View>

        {/* Appearance */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Appearance</Text>
          <Card padding={16} style={{ gap: 10 }}>
            <View style={th.row}>
              <View style={[th.iconBox, { backgroundColor: colors.primary + "22" }]}>
                <Feather name="sun" size={15} color={colors.primary} />
              </View>
              <Text style={[th.label, { color: colors.foreground }]}>Theme</Text>
            </View>
            <View style={[th.segmented, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              {(["system", "dark", "light"] as ThemePreference[]).map((opt) => {
                const active = themePref === opt;
                const icons: Record<ThemePreference, keyof typeof Feather.glyphMap> = {
                  system: "monitor",
                  dark: "moon",
                  light: "sun",
                };
                return (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => setThemePref(opt)}
                    activeOpacity={0.7}
                    style={[
                      th.seg,
                      active && { backgroundColor: colors.primary, borderRadius: 9 },
                    ]}
                  >
                    <Feather
                      name={icons[opt]}
                      size={13}
                      color={active ? "#fff" : colors.mutedForeground}
                    />
                    <Text style={[th.segTxt, { color: active ? "#fff" : colors.mutedForeground }]}>
                      {opt.charAt(0).toUpperCase() + opt.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[th.hint, { color: colors.mutedForeground }]}>
              Active: {resolvedTheme === "dark" ? "🌙 Dark" : "☀️ Light"} mode
            </Text>
          </Card>
        </View>

        {/* Staff Tools — admin / mod only */}
        {(profile?.role === "admin" || profile?.role === "mod") && (
          <View>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Staff Tools</Text>
            <Card padding={0} style={styles.listCard}>
              {profile?.role === "admin" && (
                <TouchableOpacity
                  onPress={() => router.push("/admin")}
                  activeOpacity={0.7}
                  style={[styles.listRow, { borderBottomColor: colors.border, borderBottomWidth: profile?.role === "admin" ? StyleSheet.hairlineWidth : 0 }]}
                >
                  <View style={[styles.listIcon, { backgroundColor: colors.primary + "22" }]}>
                    <Feather name="shield" size={15} color={colors.primary} />
                  </View>
                  <Text style={[styles.listLabel, { color: colors.foreground }]}>Admin Panel</Text>
                  <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => router.push("/mod")}
                activeOpacity={0.7}
                style={[styles.listRow, { borderBottomWidth: 0 }]}
              >
                <View style={[styles.listIcon, { backgroundColor: colors.accent + "22" }]}>
                  <Feather name="eye" size={15} color={colors.accent} />
                </View>
                <Text style={[styles.listLabel, { color: colors.foreground }]}>Mod Panel</Text>
                <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
              </TouchableOpacity>
            </Card>
          </View>
        )}

        {/* Support */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Support</Text>
          <Card padding={0} style={styles.listCard}>
            <TouchableOpacity
              onPress={() => router.push("/support")}
              activeOpacity={0.7}
              style={[styles.listRow, { borderBottomWidth: 0 }]}
            >
              <View style={[styles.listIcon, { backgroundColor: colors.success + "22" }]}>
                <Feather name="message-square" size={15} color={colors.success} />
              </View>
              <Text style={[styles.listLabel, { color: colors.foreground }]}>Support Tickets</Text>
              <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>
          </Card>
        </View>

        {/* App info */}
        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>App</Text>
          <Card padding={0} style={styles.listCard}>
            {[
              { icon: "shield" as const, label: "Version", value: "1.0.0" },
              { icon: "cpu" as const, label: "Platform", value: Platform.OS.charAt(0).toUpperCase() + Platform.OS.slice(1) },
            ].map((item, idx, arr) => (
              <View
                key={item.label}
                style={[styles.listRow, { borderBottomColor: colors.border, borderBottomWidth: idx < arr.length - 1 ? StyleSheet.hairlineWidth : 0 }]}
              >
                <View style={[styles.listIcon, { backgroundColor: colors.secondary }]}>
                  <Feather name={item.icon} size={15} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.listLabel, { color: colors.foreground }]}>{item.label}</Text>
                <View style={{ flex: 1 }} />
                <Text style={[styles.listValue, { color: colors.mutedForeground }]}>{item.value}</Text>
              </View>
            ))}
          </Card>
        </View>

        {/* Sign out */}
        <Card padding={0} style={styles.listCard}>
          <TouchableOpacity
            onPress={signingOut ? undefined : handleSignOut}
            activeOpacity={0.7}
            disabled={signingOut}
            style={[styles.listRow, { borderBottomWidth: 0 }]}
          >
            <View style={[styles.listIcon, { backgroundColor: colors.destructive + "22" }]}>
              <Feather name="log-out" size={15} color={colors.destructive} />
            </View>
            <Text style={[styles.listLabel, { color: colors.destructive }]}>
              {signingOut ? "Signing out…" : "Sign Out"}
            </Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>

      {/* Picker Sheets */}
      <OptionPickerSheet
        visible={showClassPicker}
        title="Class / Status"
        options={CLASS_OPTIONS}
        selected={profile?.stream ?? ""}
        onSelect={(v) => save("stream", v)}
        onClose={() => setShowClassPicker(false)}
      />
      <OptionPickerSheet
        visible={showYearPicker}
        title="Target Year"
        options={YEAR_OPTIONS}
        selected={profile?.target_year ? String(profile.target_year) : ""}
        onSelect={(v) => save("target_year", v)}
        onClose={() => setShowYearPicker(false)}
      />
      <OptionPickerSheet
        visible={showExamPicker}
        title="Target Exam"
        options={EXAM_OPTIONS}
        selected={profile?.exam_type ?? ""}
        onSelect={(v) => save("exam_type", v)}
        onClose={() => setShowExamPicker(false)}
      />
    </KeyboardAvoidingView>
  );
}

const th = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 14, fontFamily: "Inter_500Medium" },
  segmented: { flexDirection: "row", borderRadius: 11, borderWidth: StyleSheet.hairlineWidth, padding: 3, gap: 2 },
  seg: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8 },
  segTxt: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  hint: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
});

const styles = StyleSheet.create({
  pageTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  avatarRow: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  avatarWrap: { position: "relative" },
  avatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 2 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 28, fontFamily: "Inter_700Bold" },
  avatarOverlay: { borderRadius: 38, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  cameraBadge: { position: "absolute", bottom: 1, right: 1, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  profileName: { fontSize: 18, fontFamily: "Inter_700Bold" },
  profileEmail: { fontSize: 13, fontFamily: "Inter_400Regular" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  bioText: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  statsDivider: { height: StyleSheet.hairlineWidth },
  statsRow: { flexDirection: "row", justifyContent: "space-around" },
  statItem: { alignItems: "center", gap: 3 },
  statValue: { fontSize: 15, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 8, marginLeft: 4 },
  listCard: { overflow: "hidden" },
  listRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  listIcon: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  listLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  listValue: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
