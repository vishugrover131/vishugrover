import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { LoadingView } from "@/components/LoadingView";
import {
  ensureMatchForSession,
  getGameParticipants,
  getMatch,
  getPromptResponses,
  submitRevealChoice,
  subscribeToMatch,
} from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { GamePromptResponse, MatchRow, RevealChoice } from "@/types/database";
import { PROMPT_DEFINITIONS_BY_KEY } from "@/game/snakeLadder";

const POLL_INTERVAL_MS = 3000;

export default function RevealScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);

  const [match, setMatch] = useState<MatchRow | null>(null);
  const [opponentProfileId, setOpponentProfileId] = useState<string | null>(null);
  const [prompts, setPrompts] = useState<GamePromptResponse[]>([]);
  const [myChoice, setMyChoice] = useState<RevealChoice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let mounted = true;
    async function init() {
      if (!myProfileId) return;
      const participants = await getGameParticipants(sessionId);
      const opponentId = participants.find((p) => p.profile_id !== myProfileId)?.profile_id;
      if (!opponentId) {
        Alert.alert("Something went wrong", "Could not find your opponent for this game.");
        router.replace("/(app)/(tabs)/lobby");
        return;
      }
      if (!mounted) return;
      setOpponentProfileId(opponentId);

      // NOTE: per backend contract, `matches` has no client-facing INSERT
      // RLS policy in the current migrations (only matches_select_participant
      // exists) - this insert may be rejected until the backend adds one.
      // Documented as a known backend gap; not fixed here per "don't touch
      // the backend" constraint.
      const matchRow = await ensureMatchForSession(sessionId, myProfileId, opponentId).catch((e) => {
        Alert.alert("Couldn't set up the reveal", e instanceof Error ? e.message : "Please try again.");
        return null;
      });
      if (!mounted || !matchRow) return;
      setMatch(matchRow);

      const promptResponses = await getPromptResponses(sessionId);
      if (mounted) setPrompts(promptResponses);
      setLoading(false);
    }
    init();
    return () => {
      mounted = false;
    };
  }, [sessionId, myProfileId]);

  const handleMatchUpdate = useCallback(
    (updated: MatchRow) => {
      setMatch(updated);
      if (updated.status === "matched") {
        if (pollRef.current) clearInterval(pollRef.current);
        router.replace({ pathname: "/(app)/profile/full/[matchId]", params: { matchId: updated.id } });
      } else if (updated.status === "passed") {
        if (pollRef.current) clearInterval(pollRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (!match) return;
    const unsub = subscribeToMatch(match.id, handleMatchUpdate);
    pollRef.current = setInterval(async () => {
      const latest = await getMatch(match.id);
      if (latest) handleMatchUpdate(latest);
    }, POLL_INTERVAL_MS);
    return () => {
      unsub();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [match, handleMatchUpdate]);

  const choose = async (choice: RevealChoice) => {
    if (!match || !myProfileId) return;
    setSubmitting(true);
    try {
      await submitRevealChoice(match.id, myProfileId, choice);
      setMyChoice(choice);

      if (choice === "play_again") {
        // Simplification for MVP: "play again" does not attempt to re-pair
        // the exact same opponent - it just requeues via the normal lobby
        // flow, same as if you'd passed. A real rematch would need extra
        // bookkeeping (e.g. a `preferred_opponent_id` on match_queue) that's
        // out of scope for this MVP.
        Alert.alert("Back to the lobby", "We'll queue you up for a new match.");
        router.replace("/(app)/(tabs)/lobby");
      }
    } catch (e) {
      Alert.alert("Couldn't submit your choice", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !match) return <LoadingView label="Setting up your reveal..." />;

  if (match.status === "passed") {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <Text style={styles.icon}>💭</Text>
          <Text style={styles.title}>No worries - back to matching</Text>
          <Text style={styles.subtitle}>It didn't work out this time. Your privacy is protected either way.</Text>
          <Button label="Back to lobby" onPress={() => router.replace("/(app)/(tabs)/lobby")} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>How was that game?</Text>
      <Text style={styles.subtitle}>Decide what happens next - your opponent is deciding too.</Text>

      {prompts.length > 0 && (
        <Card style={styles.promptsCard}>
          <Text style={styles.sectionTitle}>In-game answers</Text>
          {prompts.map((response) => (
            <View key={response.id} style={styles.promptRow}>
              <Text style={styles.promptQuestion}>
                {PROMPT_DEFINITIONS_BY_KEY[response.prompt_key]?.question ?? response.prompt_key}
              </Text>
              <Text style={styles.promptAnswer}>
                {response.profile_id === myProfileId ? "You" : "They"} answered: {response.response}
              </Text>
            </View>
          ))}
        </Card>
      )}

      {myChoice ? (
        <Card style={styles.waitingCard}>
          <Text style={styles.waitingText}>
            You chose &ldquo;{formatChoice(myChoice)}&rdquo;. Waiting for the other player to decide...
          </Text>
        </Card>
      ) : (
        <View style={styles.choices}>
          <Button label="Reveal Profile" onPress={() => choose("reveal")} loading={submitting} />
          <Button label="Play Again" variant="secondary" onPress={() => choose("play_again")} loading={submitting} />
          <Button label="Pass Politely" variant="outline" onPress={() => choose("pass")} loading={submitting} />
        </View>
      )}
    </ScreenContainer>
  );
}

function formatChoice(choice: RevealChoice) {
  if (choice === "reveal") return "Reveal Profile";
  if (choice === "play_again") return "Play Again";
  return "Pass Politely";
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
    textAlign: "center",
  },
  promptsCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  promptRow: {
    marginBottom: spacing.sm,
  },
  promptQuestion: {
    fontSize: fontSizes.sm,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  promptAnswer: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  choices: {
    gap: spacing.md,
  },
  waitingCard: {
    alignItems: "center",
  },
  waitingText: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  icon: {
    fontSize: 48,
  },
});
