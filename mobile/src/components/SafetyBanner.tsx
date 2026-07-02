import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fontSizes, radii, spacing } from "@/theme";

interface SafetyBannerProps {
  text?: string;
}

/** One-time safety reminder shown above the first chat message. */
export function SafetyBanner({
  text = "Meet only in public places. Do not share sensitive personal information.",
}: SafetyBannerProps) {
  return (
    <View style={styles.banner}>
      <Text style={styles.icon}>🛡️</Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: "#FFF3E9",
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  icon: {
    fontSize: fontSizes.md,
  },
  text: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: fontSizes.xs,
    lineHeight: 18,
  },
});
