import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { LoadingView } from "@/components/LoadingView";
import { SafetyBanner } from "@/components/SafetyBanner";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import {
  agreeToMeetup,
  blockUser,
  getConversationForMatch,
  getMatch,
  getMessages,
  getPublicProfile,
  looksLikePhoneNumber,
  sendMessage,
  subscribeToMessages,
  unmatch,
} from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, radii, spacing } from "@/theme";
import type { Conversation, Message, PublicProfile } from "@/types/database";

export default function ChatScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);

  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false); // local "stop rendering" flag after unmatch/block
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [opponentId, setOpponentId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [meetupPending, setMeetupPending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    let mounted = true;
    async function init() {
      const match = await getMatch(matchId);
      if (!match || match.status !== "matched") {
        // Chat must never open without mutual reveal.
        Alert.alert("Chat not available", "This chat hasn't unlocked yet.");
        router.replace("/(app)/(tabs)/lobby");
        return;
      }
      const oppId = match.user_a === myProfileId ? match.user_b : match.user_a;
      const [convo, publicProfile] = await Promise.all([getConversationForMatch(matchId), getPublicProfile(oppId)]);
      if (!mounted) return;
      setOpponentId(oppId);
      setOpponent(publicProfile);
      setConversation(convo);
      if (convo) {
        const msgs = await getMessages(convo.id);
        if (mounted) setMessages(msgs);
      }
      setLoading(false);
    }
    init();
    return () => {
      mounted = false;
    };
  }, [matchId, myProfileId]);

  useEffect(() => {
    if (!conversation) return undefined;
    const unsub = subscribeToMessages(conversation.id, (message) => {
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    });
    return unsub;
  }, [conversation]);

  const doSend = async (content: string) => {
    if (!conversation || !myProfileId) return;
    setSending(true);
    try {
      await sendMessage(conversation.id, myProfileId, content);
      setDraft("");
    } catch (e) {
      Alert.alert("Couldn't send message", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSending(false);
    }
  };

  const onSendPress = () => {
    const content = draft.trim();
    if (!content) return;

    if (looksLikePhoneNumber(content)) {
      Alert.alert(
        "Careful sharing contact info",
        "It looks like you're sharing a phone number. For your safety, avoid sharing contact info before meeting in person.",
        [
          { text: "Edit message", style: "cancel" },
          { text: "Send anyway", onPress: () => doSend(content) },
        ]
      );
      return;
    }
    doSend(content);
  };

  const onReport = () => {
    if (!opponentId) return;
    router.push({ pathname: "/(app)/report/[profileId]", params: { profileId: opponentId } });
  };

  const onBlock = () => {
    if (!opponentId || !myProfileId) return;
    Alert.alert("Block this user?", "You won't see or hear from them again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block",
        style: "destructive",
        onPress: async () => {
          await blockUser(myProfileId, opponentId).catch((e) =>
            Alert.alert("Couldn't block", e instanceof Error ? e.message : "Please try again.")
          );
          setBlocked(true);
          router.replace("/(app)/(tabs)/lobby");
        },
      },
    ]);
  };

  const onUnmatch = () => {
    if (!myProfileId) return;
    Alert.alert("Unmatch?", "This will end the conversation for both of you.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unmatch",
        style: "destructive",
        onPress: async () => {
          await unmatch(matchId, myProfileId).catch((e) =>
            Alert.alert("Couldn't unmatch", e instanceof Error ? e.message : "Please try again.")
          );
          // RLS doesn't let clients flip conversations.is_active - stopping
          // local rendering + navigating away is sufficient for the MVP.
          setBlocked(true);
          router.replace("/(app)/(tabs)/lobby");
        },
      },
    ]);
  };

  const onPlanMeetup = async () => {
    if (!myProfileId) return;
    setMeetupPending(true);
    try {
      await agreeToMeetup(matchId, myProfileId);
      router.push({ pathname: "/(app)/coupon/[matchId]", params: { matchId } });
    } catch (e) {
      Alert.alert("Couldn't plan a meetup", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setMeetupPending(false);
    }
  };

  const showSafetyBanner = useMemo(() => messages.length === 0, [messages.length]);

  if (loading) return <LoadingView />;
  if (blocked) return null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenContainer style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerName}>{opponent?.first_name ?? "Chat"}</Text>
            {opponent?.is_verified && <VerifiedBadge size="sm" />}
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={onReport}>
              <Text style={styles.headerAction}>Report</Text>
            </Pressable>
            <Pressable onPress={onBlock}>
              <Text style={styles.headerAction}>Block</Text>
            </Pressable>
            <Pressable onPress={onUnmatch}>
              <Text style={[styles.headerAction, styles.headerActionDanger]}>Unmatch</Text>
            </Pressable>
          </View>
        </View>

        <Button label="Plan a Safe Meetup" variant="secondary" onPress={onPlanMeetup} loading={meetupPending} />

        <FlatList
          ref={listRef}
          style={styles.list}
          data={messages}
          keyExtractor={(item) => item.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={showSafetyBanner ? <SafetyBanner /> : null}
          renderItem={({ item }) => <MessageBubble message={item} isMine={item.sender_id === myProfileId} />}
        />

        <View style={styles.inputRow}>
          <TextField
            style={styles.input}
            placeholder="Type a message..."
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          <Button label="Send" onPress={onSendPress} loading={sending} fullWidth={false} style={styles.sendButton} />
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

function MessageBubble({ message, isMine }: { message: Message; isMine: boolean }) {
  return (
    <View style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
      <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
        <Text style={isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs}>{message.content}</Text>
        {message.contains_flagged_content && (
          <Text style={styles.flaggedNote}>⚠️ Possible contact info detected</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    paddingBottom: 0,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  headerName: {
    fontSize: fontSizes.lg,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  headerActions: {
    flexDirection: "row",
    gap: spacing.md,
  },
  headerAction: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  headerActionDanger: {
    color: colors.danger,
  },
  list: {
    flex: 1,
    marginTop: spacing.md,
  },
  bubbleRow: {
    marginBottom: spacing.sm,
  },
  bubbleRowMine: {
    alignItems: "flex-end",
  },
  bubbleRowTheirs: {
    alignItems: "flex-start",
  },
  bubble: {
    maxWidth: "80%",
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  bubbleMine: {
    backgroundColor: colors.primary,
  },
  bubbleTheirs: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleTextMine: {
    color: colors.white,
    fontSize: fontSizes.sm,
  },
  bubbleTextTheirs: {
    color: colors.textPrimary,
    fontSize: fontSizes.sm,
  },
  flaggedNote: {
    fontSize: 10,
    color: colors.danger,
    marginTop: spacing.xs,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  input: {
    flex: 1,
    marginBottom: 0,
  },
  sendButton: {
    paddingHorizontal: spacing.lg,
  },
});
