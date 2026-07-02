import React, { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { LoadingView } from "@/components/LoadingView";
import { PublicProfileCard } from "@/components/PublicProfileCard";
import { Button } from "@/components/Button";
import { getMatch, getPublicProfile } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { PublicProfile } from "@/types/database";

/**
 * "Full" profile - shown ONLY after mutual reveal (matches.status === 'matched').
 * NOTE: "full" here means the complete PUBLIC profile (public_profiles view) -
 * first name, age, city, all photos, interests, food prefs, dating intent,
 * bio. It intentionally still excludes phone/email/full legal name/ID docs;
 * a production app might add more optional public fields here, but PII stays
 * private per the product spec regardless of reveal status.
 */
export default function FullProfileScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const match = await getMatch(matchId);
      if (!match || match.status !== "matched") {
        if (mounted) setError("This profile isn't unlocked yet.");
        if (mounted) setLoading(false);
        return;
      }
      const opponentId = match.user_a === myProfileId ? match.user_b : match.user_a;
      const publicProfile = await getPublicProfile(opponentId);
      if (mounted) {
        setProfile(publicProfile);
        setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [matchId, myProfileId]);

  if (loading) return <LoadingView />;
  if (error || !profile) {
    return (
      <ScreenContainer>
        <Text style={styles.notFound}>{error ?? "Profile not found."}</Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>You matched! 🎉</Text>
      <PublicProfileCard profile={profile} variant="full" />
      <Button
        label="Start chatting"
        onPress={() => router.replace({ pathname: "/(app)/chat/[matchId]", params: { matchId } })}
        style={styles.cta}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.primary,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  cta: {
    marginTop: spacing.lg,
    marginBottom: spacing.xxl,
  },
  notFound: {
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xxl,
  },
});
