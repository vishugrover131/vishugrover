import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { signInWithEmailOtp, signInWithPhoneOtp } from "@/services/api";
import { colors, fontSizes, spacing } from "@/theme";

export default function LoginScreen() {
  const [mode, setMode] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    setLoading(true);
    try {
      if (mode === "phone") {
        if (!phone.trim()) throw new Error("Enter your phone number.");
        await signInWithPhoneOtp(phone.trim());
        router.push({ pathname: "/(auth)/verify-otp", params: { mode: "phone", identifier: phone.trim() } });
      } else {
        if (!email.trim()) throw new Error("Enter your email address.");
        await signInWithEmailOtp(email.trim());
        router.push({ pathname: "/(auth)/verify-otp", params: { mode: "email", identifier: email.trim() } });
      }
    } catch (e) {
      Alert.alert("Couldn't send code", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>PlayMatch</Text>
      <Text style={styles.subtitle}>Play a quick game together before you chat. Safe, verified, fun.</Text>

      <View style={styles.form}>
        {mode === "phone" ? (
          <TextField
            label="Phone number"
            placeholder="+1 555 123 4567"
            keyboardType="phone-pad"
            autoComplete="tel"
            value={phone}
            onChangeText={setPhone}
          />
        ) : (
          <TextField
            label="Email address"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
        )}

        <Button label="Send OTP" onPress={sendOtp} loading={loading} />

        <Button
          label={mode === "phone" ? "or continue with email" : "or continue with phone"}
          variant="ghost"
          fullWidth
          onPress={() => setMode(mode === "phone" ? "email" : "phone")}
        />
      </View>

      <Text style={styles.footer}>By continuing you confirm you are 18 years or older.</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xxl,
    fontWeight: "800",
    color: colors.primary,
    marginTop: spacing.xxl,
  },
  subtitle: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.xxl,
  },
  form: {
    gap: spacing.sm,
  },
  footer: {
    marginTop: spacing.xxl,
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
