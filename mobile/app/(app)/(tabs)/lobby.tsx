import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { cancelMatchQueue, findMatch } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import { colors, fontSizes, spacing } from "@/theme";

const POLL_INTERVAL_MS = 3000;

export default function LobbyScreen() {
  const profile = useAuthStore((s) => s.profile);
  const session = useAuthStore((s) => s.session);
  const setActiveGame = useGameStore((s) => s.setActiveGame);

  const [searching, setSearching] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const stopSearching = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
    setSearching(false);
  };

  const attemptMatch = async () => {
    try {
      const result = await findMatch();
      if ("error" in result) {
        stopSearching();
        Alert.alert("Couldn't find a match", result.error);
        return;
      }
      if (result.status === "matched") {
        stopSearching();
        setActiveGame(result.sessionId, result.opponentProfileId);
        router.push({
          pathname: "/(app)/match-found",
          params: { sessionId: result.sessionId, opponentProfileId: result.opponentProfileId },
        });
      }
      // status === "waiting" -> keep polling.
    } catch (e) {
      stopSearching();
      Alert.alert("Couldn't find a match", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const startSearching = async () => {
    setSearching(true);
    await attemptMatch();
    pollRef.current = setInterval(attemptMatch, POLL_INTERVAL_MS);
  };

  const cancelSearching = async () => {
    stopSearching();
    if (session?.user?.id) {
      await cancelMatchQueue(session.user.id).catch(() => undefined);
    }
  };

  return (
    <ScreenContainer scroll>
      <View style={styles.header}>
        <Text style={styles.greeting}>Hi {profile?.first_name ?? "there"} 👋</Text>
        {profile?.verification_status === "verified" && <VerifiedBadge />}
      </View>

      <Card style={styles.ctaCard}>
        {searching ? (
          <View style={styles.searchingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.searchingText}>Finding a match...</Text>
            <Button label="Cancel" variant="ghost" onPress={cancelSearching} />
          </View>
        ) : (
          <>
            <Text style={styles.ctaTitle}>Ready to play?</Text>
            <Text style={styles.ctaSubtitle}>
              We'll pair you with someone nearby for a quick Snake &amp; Ladders race. Chat only unlocks after you
              both choose to reveal.
            </Text>
            <Button label="Find a Match" onPress={startSearching} />
          </>
        )}
      </Card>

      <Card style={styles.explainerCard}>
        <Text style={styles.explainerTitle}>How PlayMatch works</Text>
        <ExplainerStep number={1} text="Play a short game with a real, verified match." />
        <ExplainerStep number={2} text="Answer a couple of fun prompts along the way." />
        <ExplainerStep number={3} text="After the game, both of you choose to reveal, play again, or pass." />
        <ExplainerStep number={4} text="If you both reveal, chat unlocks - safely and privately." />
      </Card>

      <Button label="Read safety tips" variant="outline" onPress={() => router.push("/(app)/(tabs)/safety-tips")} />
    </ScreenContainer>
  );
}

function ExplainerStep({ number, text }: { number: number; text: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{number}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  greeting: {
    fontSize: fontSizes.lg,
    fontWeight: "800",
    color: colors.textPrimary,
  },
  ctaCard: {
    alignItems: "center",
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  ctaTitle: {
    fontSize: fontSizes.lg,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  ctaSubtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  searchingWrap: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  searchingText: {
    color: colors.textPrimary,
    fontWeight: "600",
  },
  explainerCard: {
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  explainerTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadgeText: {
    color: colors.white,
    fontSize: fontSizes.xs,
    fontWeight: "700",
  },
  stepText: {
    flex: 1,
    fontSize: fontSizes.sm,
    color: colors.textPrimary,
  },
});
