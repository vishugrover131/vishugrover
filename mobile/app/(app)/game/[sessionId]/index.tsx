import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { LoadingView } from "@/components/LoadingView";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import {
  completeGame,
  ensureMatchForSession,
  getGameParticipants,
  getGameSession,
  getPublicProfile,
  passTurn,
  setParticipantResult,
  submitPromptResponse,
  subscribeToGameParticipants,
  subscribeToGameSession,
  updateParticipantPosition,
} from "@/services/api";
import {
  BOARD_SIZE,
  LADDERS,
  SNAKES,
  applyMove,
  getPromptForPosition,
  rollDice,
  type PromptDefinition,
} from "@/game/snakeLadder";
import { useAuthStore } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import { colors, fontSizes, radii, spacing } from "@/theme";
import type { GameParticipant, GameSession, PublicProfile } from "@/types/database";

export default function GameScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);
  const clearGame = useGameStore((s) => s.clearGame);

  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [participants, setParticipants] = useState<GameParticipant[]>([]);
  const [opponentProfile, setOpponentProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [rolling, setRolling] = useState(false);
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [activePrompt, setActivePrompt] = useState<PromptDefinition | null>(null);
  const [navigatedToReveal, setNavigatedToReveal] = useState(false);

  const me = useMemo(() => participants.find((p) => p.profile_id === myProfileId), [participants, myProfileId]);
  const opponent = useMemo(
    () => participants.find((p) => p.profile_id !== myProfileId),
    [participants, myProfileId]
  );

  const loadAll = useCallback(async () => {
    const [session, parts] = await Promise.all([getGameSession(sessionId), getGameParticipants(sessionId)]);
    setGameSession(session);
    setParticipants(parts);

    const opponentId = parts.find((p) => p.profile_id !== myProfileId)?.profile_id;
    if (opponentId) {
      const publicProfile = await getPublicProfile(opponentId);
      setOpponentProfile(publicProfile);
    }
    setLoading(false);
  }, [sessionId, myProfileId]);

  const goToReveal = useCallback(() => {
    if (navigatedToReveal) return;
    setNavigatedToReveal(true);
    router.replace({ pathname: "/(app)/game/[sessionId]/reveal", params: { sessionId } });
  }, [navigatedToReveal, sessionId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const unsubSession = subscribeToGameSession(sessionId, (updated) => {
      setGameSession(updated);
      if (updated.status === "completed") goToReveal();
    });
    const unsubParticipants = subscribeToGameParticipants(sessionId, () => {
      getGameParticipants(sessionId).then(setParticipants);
    });
    return () => {
      unsubSession();
      unsubParticipants();
    };
  }, [sessionId, goToReveal]);

  useEffect(() => {
    return () => clearGame();
  }, [clearGame]);

  const isMyTurn = gameSession?.status === "active" && gameSession.current_turn_profile_id === myProfileId;

  const roll = async () => {
    if (!me || !opponent || !myProfileId || !gameSession) return;
    setRolling(true);
    try {
      const diceValue = rollDice();
      setLastRoll(diceValue);
      const move = applyMove(me.position_on_board, diceValue);

      if (move.overshot) {
        // Void move (classic house rule) - just pass the turn.
        await passTurn(sessionId, opponent.profile_id);
        setRolling(false);
        return;
      }

      await updateParticipantPosition(sessionId, myProfileId, move.finalPosition);
      setParticipants((prev) =>
        prev.map((p) => (p.profile_id === myProfileId ? { ...p, position_on_board: move.finalPosition } : p))
      );

      if (move.isWinningMove) {
        await setParticipantResult(sessionId, myProfileId, "win");
        await setParticipantResult(sessionId, opponent.profile_id, "lose");
        await completeGame(sessionId, myProfileId);
        // Also create the `matches` row now so both clients find it ready on the reveal screen.
        await ensureMatchForSession(sessionId, myProfileId, opponent.profile_id).catch(() => undefined);
        goToReveal();
        return;
      }

      const prompt = getPromptForPosition(move.finalPosition);
      if (prompt) {
        setActivePrompt(prompt);
      } else {
        await passTurn(sessionId, opponent.profile_id);
      }
    } catch (e) {
      Alert.alert("Something went wrong", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setRolling(false);
    }
  };

  const answerPrompt = async (option: string) => {
    if (!activePrompt || !myProfileId || !opponent) return;
    try {
      await submitPromptResponse(sessionId, myProfileId, activePrompt.key, option);
    } catch {
      // Non-fatal for gameplay - prompts are a cosmetic connection point.
    } finally {
      setActivePrompt(null);
      await passTurn(sessionId, opponent.profile_id);
    }
  };

  if (loading || !gameSession) return <LoadingView label="Loading game..." />;

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Snake &amp; Ladders</Text>

      {opponentProfile && (
        <Card style={styles.opponentCard}>
          <Text style={styles.opponentLabel}>Playing against</Text>
          <View style={styles.opponentRow}>
            <Text style={styles.opponentName}>
              {opponentProfile.first_name ?? "PlayMatch user"}
              {opponentProfile.age ? `, ${opponentProfile.age}` : ""}
            </Text>
            {opponentProfile.is_verified && <VerifiedBadge size="sm" />}
          </View>
          {opponentProfile.city ? <Text style={styles.opponentMeta}>📍 {opponentProfile.city}</Text> : null}
        </Card>
      )}

      <Card style={styles.boardCard}>
        <BoardTrack label="You" position={me?.position_on_board ?? 0} color={colors.primary} />
        <BoardTrack label="Opponent" position={opponent?.position_on_board ?? 0} color={colors.secondary} />

        <Text style={styles.legend}>
          🪜 Ladders: {LADDERS.map((l) => `${l.from}→${l.to}`).join(", ")}
        </Text>
        <Text style={styles.legend}>🐍 Snakes: {SNAKES.map((s) => `${s.from}→${s.to}`).join(", ")}</Text>

        <View style={styles.turnRow}>
          <Text style={styles.turnText}>{isMyTurn ? "Your turn!" : "Waiting for opponent..."}</Text>
          {lastRoll != null && <Text style={styles.diceText}>🎲 {lastRoll}</Text>}
        </View>

        <Button label="Roll the dice" onPress={roll} disabled={!isMyTurn} loading={rolling} />
      </Card>

      <Modal visible={!!activePrompt} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>{activePrompt?.question}</Text>
            <View style={styles.modalOptions}>
              {activePrompt?.options.map((option) => (
                <Button key={option} label={option} variant="outline" onPress={() => answerPrompt(option)} />
              ))}
            </View>
          </Card>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function BoardTrack({ label, position, color }: { label: string; position: number; color: string }) {
  const pct = Math.min(100, Math.max(0, (position / BOARD_SIZE) * 100));
  return (
    <View style={styles.trackWrap}>
      <View style={styles.trackHeader}>
        <Text style={styles.trackLabel}>{label}</Text>
        <Text style={styles.trackPosition}>{position}/100</Text>
      </View>
      <View style={styles.trackBase}>
        <View style={[styles.trackFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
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
  opponentCard: {
    marginBottom: spacing.lg,
    gap: spacing.xs,
  },
  opponentLabel: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  opponentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  opponentName: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  opponentMeta: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  boardCard: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  trackWrap: {
    gap: spacing.xs,
  },
  trackHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  trackLabel: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  trackPosition: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  trackBase: {
    height: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    borderRadius: radii.pill,
  },
  legend: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  turnRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  turnText: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  diceText: {
    fontSize: fontSizes.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
    width: "100%",
    gap: spacing.md,
  },
  modalTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  modalOptions: {
    gap: spacing.sm,
  },
});
