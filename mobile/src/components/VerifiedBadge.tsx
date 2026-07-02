import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fontSizes, radii, spacing } from "@/theme";

interface VerifiedBadgeProps {
  size?: "sm" | "md";
  label?: string;
}

/** Teal checkmark-in-a-circle "Verified" badge, reused across every profile display. */
export function VerifiedBadge({ size = "md", label = "Verified" }: VerifiedBadgeProps) {
  const dim = size === "sm" ? 16 : 20;
  return (
    <View style={styles.wrap}>
      <View style={[styles.circle, { width: dim, height: dim, borderRadius: dim / 2 }]}>
        <Text style={[styles.check, { fontSize: dim * 0.65 }]}>✓</Text>
      </View>
      <Text style={[styles.label, size === "sm" && styles.labelSm]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "#E7F6F4",
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    alignSelf: "flex-start",
  },
  circle: {
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  check: {
    color: colors.white,
    fontWeight: "800",
  },
  label: {
    color: colors.success,
    fontWeight: "700",
    fontSize: fontSizes.xs,
  },
  labelSm: {
    fontSize: 10,
  },
});
