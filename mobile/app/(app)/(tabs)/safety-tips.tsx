import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { colors, fontSizes, spacing } from "@/theme";

const GENERAL_TIPS = [
  "Keep conversations on PlayMatch until you're comfortable meeting.",
  "Never send money, gift cards, or financial information to a match.",
  "Trust your instincts - if something feels off, it probably is.",
  "You can Report, Block, or Unmatch anyone at any time from the chat screen.",
];

const FIRST_DATE_CHECKLIST = [
  "Meet in a public place with other people around.",
  "Tell a friend or family member where you're going and who with.",
  "Arrange your own transportation to and from the date.",
  "Have a video call before meeting in person, if possible.",
  "Stay sober enough to make clear decisions.",
  "Keep your phone charged and easy to reach.",
  "Trust your gut - it's okay to leave early if you're uncomfortable.",
];

export default function SafetyTipsScreen() {
  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Safety Tips</Text>
      <Text style={styles.subtitle}>Your safety matters more than any match. A few reminders:</Text>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>General dating safety</Text>
        {GENERAL_TIPS.map((tip) => (
          <BulletItem key={tip} text={tip} />
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>First-Date Safety Checklist</Text>
        {FIRST_DATE_CHECKLIST.map((tip) => (
          <BulletItem key={tip} text={tip} icon="✓" />
        ))}
      </Card>
    </ScreenContainer>
  );
}

function BulletItem({ text, icon = "•" }: { text: string; icon?: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletIcon}>{icon}</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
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
  },
  card: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  bulletRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  bulletIcon: {
    color: colors.secondary,
    fontWeight: "700",
  },
  bulletText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
});
