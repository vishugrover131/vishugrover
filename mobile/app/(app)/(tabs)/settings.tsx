import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/TextField";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { DATING_INTENT_OPTIONS, FOOD_PREFERENCE_OPTIONS, INTEREST_OPTIONS } from "@/constants/options";
import { getMyProfile, signOut, updateProfileFields } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { DatingIntent } from "@/types/database";

/**
 * "My Profile" tab: account info (PII - shown ONLY here, only for the signed
 * in user themself), own verification status, a lightweight public-profile
 * editor, and logout.
 */
export default function SettingsScreen() {
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const userId = session?.user?.id;

  const [city, setCity] = useState(profile?.city ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [interests, setInterests] = useState<string[]>(profile?.interests ?? []);
  const [foodPreferences, setFoodPreferences] = useState<string[]>(profile?.food_preferences ?? []);
  const [datingIntent, setDatingIntent] = useState<DatingIntent | null>(profile?.dating_intent ?? null);
  const [saving, setSaving] = useState(false);

  const toggle = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const save = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await updateProfileFields(userId, {
        city: city.trim(),
        bio: bio.trim(),
        interests,
        food_preferences: foodPreferences,
        dating_intent: datingIntent ?? undefined,
      });
      const refreshed = await getMyProfile(userId);
      setProfile(refreshed);
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await signOut();
    router.replace("/(auth)/login");
  };

  if (!profile) return null;

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>My Profile</Text>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Account</Text>
        {/* PII - full_name/phone/email/date_of_birth - is only ever rendered on this
            screen, for the signed-in user viewing their own settings. */}
        <InfoRow label="Full name" value={profile.full_name ?? "-"} />
        <InfoRow label="Phone" value={profile.phone ?? "-"} />
        <InfoRow label="Email" value={profile.email ?? "-"} />
        <InfoRow label="Date of birth" value={profile.date_of_birth ?? "-"} />
        <View style={styles.verificationRow}>
          <Text style={styles.infoLabel}>Verification</Text>
          {profile.verification_status === "verified" ? (
            <VerifiedBadge size="sm" />
          ) : (
            <Text style={styles.statusPill}>{profile.verification_status}</Text>
          )}
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Edit public profile</Text>
        <Text style={styles.sectionHint}>
          Only first name, age, city, interests, and photos are ever shown to other users.
        </Text>

        <TextField label="City" value={city} onChangeText={setCity} />
        <TextField label="Bio" value={bio} onChangeText={setBio} multiline numberOfLines={4} style={styles.bio} />

        <Text style={styles.label}>Interests</Text>
        <View style={styles.chipWrap}>
          {INTEREST_OPTIONS.map((interest) => (
            <Chip
              key={interest}
              label={interest}
              selected={interests.includes(interest)}
              onPress={() => toggle(interests, setInterests, interest)}
            />
          ))}
        </View>

        <Text style={styles.label}>Food preferences</Text>
        <View style={styles.chipWrap}>
          {FOOD_PREFERENCE_OPTIONS.map((pref) => (
            <Chip
              key={pref}
              label={pref}
              selected={foodPreferences.includes(pref)}
              onPress={() => toggle(foodPreferences, setFoodPreferences, pref)}
            />
          ))}
        </View>

        <Text style={styles.label}>Dating intent</Text>
        <View style={styles.chipWrap}>
          {DATING_INTENT_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              selected={datingIntent === opt.value}
              onPress={() => setDatingIntent(opt.value)}
            />
          ))}
        </View>

        <Button label="Save changes" onPress={save} loading={saving} />
      </Card>

      <Button label="Log out" variant="danger" onPress={logout} />
    </ScreenContainer>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  card: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  sectionHint: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
  },
  verificationRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  infoLabel: {
    color: colors.textSecondary,
    fontSize: fontSizes.sm,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: fontSizes.sm,
    fontWeight: "600",
  },
  statusPill: {
    color: colors.textPrimary,
    fontSize: fontSizes.xs,
    fontWeight: "700",
    textTransform: "capitalize",
    backgroundColor: colors.background,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: spacing.md,
  },
  label: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  bio: {
    height: 90,
    textAlignVertical: "top",
  },
});
