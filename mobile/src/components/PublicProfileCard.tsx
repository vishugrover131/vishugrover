import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Card } from "./Card";
import { VerifiedBadge } from "./VerifiedBadge";
import { colors, fontSizes, radii, spacing } from "@/theme";
import type { PublicProfile } from "@/types/database";

interface PublicProfileCardProps {
  profile: PublicProfile;
  /** "compact" is used for the in-game opponent hint card; "full" for the profile screens. */
  variant?: "compact" | "full";
}

/**
 * Renders ONLY fields from the `public_profiles` view - first name, age,
 * city, interests, food prefs, dating intent, bio, verified state, photos.
 * Never render phone/email/full_name/dob here; that data isn't even fetched
 * for anyone but the signed-in user themself.
 */
export function PublicProfileCard({ profile, variant = "full" }: PublicProfileCardProps) {
  const primaryPhoto = profile.photo_urls?.[0];

  return (
    <Card style={styles.card}>
      {primaryPhoto ? (
        <Image source={{ uri: primaryPhoto }} style={[styles.photo, variant === "compact" && styles.photoCompact]} />
      ) : (
        <View style={[styles.photo, styles.photoPlaceholder, variant === "compact" && styles.photoCompact]}>
          <Text style={styles.photoPlaceholderText}>No photo yet</Text>
        </View>
      )}

      <View style={styles.header}>
        <Text style={styles.name}>
          {profile.first_name ?? "PlayMatch user"}
          {profile.age ? `, ${profile.age}` : ""}
        </Text>
        {profile.is_verified && <VerifiedBadge size="sm" />}
      </View>

      {profile.city ? <Text style={styles.meta}>📍 {profile.city}</Text> : null}

      {variant === "full" && (
        <>
          {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

          {profile.photo_urls?.length > 1 && (
            <View style={styles.gallery}>
              {profile.photo_urls.slice(1).map((url) => (
                <Image key={url} source={{ uri: url }} style={styles.thumb} />
              ))}
            </View>
          )}

          {profile.interests?.length ? (
            <View style={styles.tagRow}>
              {profile.interests.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {profile.food_preferences?.length ? (
            <Text style={styles.metaSmall}>Food: {profile.food_preferences.join(", ")}</Text>
          ) : null}

          {profile.dating_intent ? (
            <Text style={styles.metaSmall}>Looking for: {formatIntent(profile.dating_intent)}</Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

function formatIntent(intent: string) {
  return intent.replace("_", "-").replace(/\b\w/g, (c) => c.toUpperCase());
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  photo: {
    width: "100%",
    height: 260,
    borderRadius: radii.md,
    backgroundColor: colors.border,
  },
  photoCompact: {
    height: 140,
  },
  photoPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  photoPlaceholderText: {
    color: colors.textSecondary,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  name: {
    fontSize: fontSizes.lg,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  meta: {
    color: colors.textSecondary,
    fontSize: fontSizes.sm,
  },
  metaSmall: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
  },
  bio: {
    color: colors.textPrimary,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
  gallery: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radii.sm,
    backgroundColor: colors.border,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  tag: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  tagText: {
    fontSize: fontSizes.xs,
    color: colors.textPrimary,
  },
});
