import React from "react";
import { Redirect, Stack } from "expo-router";
import { LoadingView } from "@/components/LoadingView";
import { useAuthStore } from "@/store/authStore";

/**
 * Gate for the entire authenticated app: only `verified` users may reach any
 * screen under (app) - lobby, game, chat, etc. Unverified/pending/rejected
 * users are bounced back to the onboarding verification flow.
 */
export default function AppLayout() {
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);

  if (isBootstrapping) return <LoadingView />;
  if (!session) return <Redirect href="/(auth)/login" />;
  if (!profile || !profile.onboarding_complete) return <Redirect href="/(onboarding)/profile-setup" />;
  if (profile.verification_status !== "verified") {
    return <Redirect href="/(onboarding)/verification-pending" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
