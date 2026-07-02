import React, { useState } from "react";
import { Alert, StyleSheet, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { ensureProfileRow, verifyEmailOtp, verifyPhoneOtp } from "@/services/api";
import { colors, fontSizes, spacing } from "@/theme";

export default function VerifyOtpScreen() {
  const { mode, identifier } = useLocalSearchParams<{ mode: "phone" | "email"; identifier: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const verify = async () => {
    if (code.trim().length !== 6) {
      Alert.alert("Invalid code", "Enter the 6-digit code we sent you.");
      return;
    }
    setLoading(true);
    try {
      const result =
        mode === "email" ? await verifyEmailOtp(identifier, code.trim()) : await verifyPhoneOtp(identifier, code.trim());

      const userId = result.session?.user?.id ?? result.user?.id;
      if (userId) {
        await ensureProfileRow(userId, mode === "email" ? { email: identifier } : { phone: identifier });
      }
      router.replace("/");
    } catch (e) {
      Alert.alert("Verification failed", e instanceof Error ? e.message : "Please check the code and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Text style={styles.title}>Enter your code</Text>
      <Text style={styles.subtitle}>We sent a 6-digit code to {identifier}.</Text>

      <TextField
        label="Verification code"
        placeholder="000000"
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={setCode}
        style={styles.codeInput}
      />

      <Button label="Verify & continue" onPress={verify} loading={loading} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: spacing.xxl,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.xxl,
  },
  codeInput: {
    fontSize: fontSizes.xl,
    letterSpacing: 8,
    textAlign: "center",
  },
});
