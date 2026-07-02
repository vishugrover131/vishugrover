import React, { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { LoadingView } from "@/components/LoadingView";
import { PublicProfileCard } from "@/components/PublicProfileCard";
import { getPublicProfile } from "@/services/api";
import { colors, fontSizes, spacing } from "@/theme";
import type { PublicProfile } from "@/types/database";

/**
 * Limited profile view - used during/after a game, BEFORE mutual reveal.
 * Reads exclusively from `public_profiles`, so it can never leak PII even by
 * accident: there is no full_name/phone/email/dob field on this shape at all.
 */
export default function LimitedProfileScreen() {
  const { profileId } = useLocalSearchParams<{ profileId: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getPublicProfile(profileId)
      .then((p) => mounted && setProfile(p))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [profileId]);

  if (loading) return <LoadingView />;
  if (!profile) {
    return (
      <ScreenContainer>
        <Text style={styles.notFound}>Profile not found.</Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <Text style={styles.hint}>
        This is a limited preview. Their full details unlock only if you both choose to reveal after the game.
      </Text>
      <PublicProfileCard profile={profile} variant="full" />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hint: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textAlign: "center",
  },
  notFound: {
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xxl,
  },
});
