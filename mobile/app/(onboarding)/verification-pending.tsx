import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { getLatestVerificationRequest, getMyProfile } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { VerificationStatus } from "@/types/database";

const POLL_INTERVAL_MS = 5000;

export default function VerificationPendingScreen() {
  const session = useAuthStore((s) => s.session);
  const setProfile = useAuthStore((s) => s.setProfile);
  const userId = session?.user?.id;

  const [status, setStatus] = useState<VerificationStatus>("pending");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const profile = await getMyProfile(userId);
    if (!profile) return;
    setProfile(profile);
    setStatus(profile.verification_status);

    if (profile.verification_status === "rejected") {
      const request = await getLatestVerificationRequest(userId);
      setRejectionReason(request?.reviewer_notes ?? "No specific reason was provided.");
    }

    if (profile.verification_status === "verified") {
      router.replace("/(app)/(tabs)/lobby");
    }
  }, [userId, setProfile]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  if (status === "rejected") {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <Text style={styles.icon}>😕</Text>
          <Text style={styles.title}>Verification not approved</Text>
          <Card style={styles.reasonCard}>
            <Text style={styles.reasonLabel}>Reviewer notes</Text>
            <Text style={styles.reasonText}>{rejectionReason}</Text>
          </Card>
          <Text style={styles.subtitle}>
            You can fix the issue and resubmit your ID and selfie for another review.
          </Text>
          <Button label="Resubmit verification" onPress={() => router.replace("/(onboarding)/identity-verification")} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.center}>
        <Text style={styles.icon}>🔍</Text>
        <Text style={styles.title}>We&apos;re reviewing your profile</Text>
        <Text style={styles.subtitle}>
          An admin is manually checking your ID and selfie. This usually takes a short while - you don&apos;t need to
          do anything else. We&apos;ll unlock the game lobby automatically once you&apos;re verified.
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontSize: fontSizes.lg,
    fontWeight: "800",
    color: colors.textPrimary,
    textAlign: "center",
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  reasonCard: {
    alignSelf: "stretch",
  },
  reasonLabel: {
    fontSize: fontSizes.xs,
    fontWeight: "700",
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  reasonText: {
    fontSize: fontSizes.sm,
    color: colors.textPrimary,
  },
});
