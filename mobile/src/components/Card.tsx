import React, { PropsWithChildren } from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { colors, radii, spacing, shadow } from "@/theme";

interface CardProps {
  style?: ViewStyle;
  padded?: boolean;
}

/** Rounded card with a soft shadow, the base surface used across the app. */
export function Card({ children, style, padded = true }: PropsWithChildren<CardProps>) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  padded: {
    padding: spacing.lg,
  },
});
