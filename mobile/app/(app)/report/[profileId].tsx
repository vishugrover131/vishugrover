import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { REPORT_REASONS } from "@/constants/options";
import { reportUser } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";

export default function ReportScreen() {
  const { profileId } = useLocalSearchParams<{ profileId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);

  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!myProfileId) return;
    if (!reason) {
      Alert.alert("Select a reason", "Please choose a reason for this report.");
      return;
    }
    setSubmitting(true);
    try {
      await reportUser(myProfileId, profileId, reason, details.trim());
      Alert.alert("Report submitted", "Thank you - our team will review this.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Couldn't submit report", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Report this user</Text>
      <Text style={styles.subtitle}>Your report is confidential and helps keep PlayMatch safe.</Text>

      <Text style={styles.label}>Reason</Text>
      <View style={styles.chipWrap}>
        {REPORT_REASONS.map((r) => (
          <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
        ))}
      </View>

      <TextField
        label="Additional details (optional)"
        placeholder="Tell us what happened..."
        value={details}
        onChangeText={setDetails}
        multiline
        numberOfLines={5}
        style={styles.details}
      />

      <Button label="Submit report" variant="danger" onPress={submit} loading={submitting} />
    </ScreenContainer>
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
  label: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: spacing.md,
  },
  details: {
    height: 110,
    textAlignVertical: "top",
  },
});
