import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { LoadingView } from "@/components/LoadingView";
import { PublicProfileCard } from "@/components/PublicProfileCard";
import { getPublicProfile } from "@/services/api";
import { useGameStore } from "@/store/gameStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { PublicProfile } from "@/types/database";

/** Brief "Match found!" transition screen shown right before the game starts. */
export default function MatchFoundScreen() {
  const { sessionId, opponentProfileId } = useLocalSearchParams<{ sessionId: string; opponentProfileId: string }>();
  const setOpponentPublicProfile = useGameStore((s) => s.setOpponentPublicProfile);

  const [opponent, setOpponent] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getPublicProfile(opponentProfileId)
      .then((p) => {
        if (!mounted) return;
        setOpponent(p);
        setOpponentPublicProfile(p);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [opponentProfileId, setOpponentPublicProfile]);

  const startGame = () => {
    router.replace({ pathname: "/(app)/game/[sessionId]", params: { sessionId } });
  };

  if (loading) return <LoadingView label="Loading your match..." />;

  return (
    <ScreenContainer>
      <View style={styles.center}>
        <Text style={styles.title}>Match found! 🎉</Text>
        <Text style={styles.subtitle}>
          You're playing against a verified PlayMatch user. Their full profile stays hidden until you both choose to
          reveal.
        </Text>

        {opponent && <PublicProfileCard profile={opponent} variant="compact" />}

        <Button label="Let's play" onPress={startGame} style={styles.cta} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    gap: spacing.lg,
  },
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.primary,
    textAlign: "center",
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
  },
  cta: {
    marginTop: spacing.md,
  },
});
