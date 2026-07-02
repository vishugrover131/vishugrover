import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LoadingView } from "@/components/LoadingView";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";

/**
 * Splash / routing gate. Decides where to send the user based on session +
 * profile + verification_status:
 *   no session              -> /(auth)/login
 *   no profile / incomplete -> /(onboarding)/profile-setup
 *   unverified               -> /(onboarding)/identity-verification
 *   pending / rejected      -> /(onboarding)/verification-pending
 *   verified                -> /(app)/(tabs)/lobby
 */
export default function Splash() {
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);

  useEffect(() => {
    if (isBootstrapping) return;

    if (!session) {
      router.replace("/(auth)/login");
      return;
    }

    if (!profile || !profile.onboarding_complete) {
      router.replace("/(onboarding)/profile-setup");
      return;
    }

    switch (profile.verification_status) {
      case "verified":
        router.replace("/(app)/(tabs)/lobby");
        break;
      case "pending":
      case "rejected":
        router.replace("/(onboarding)/verification-pending");
        break;
      case "unverified":
      default:
        router.replace("/(onboarding)/identity-verification");
        break;
    }
  }, [isBootstrapping, session, profile]);

  return (
    <View style={styles.wrap}>
      {isBootstrapping ? (
        <LoadingView />
      ) : (
        <>
          <Text style={styles.logo}>PlayMatch</Text>
          <Text style={styles.tagline}>Play first. Match with confidence.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  logo: {
    fontSize: fontSizes.xxl,
    fontWeight: "800",
    color: colors.primary,
  },
  tagline: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
});
