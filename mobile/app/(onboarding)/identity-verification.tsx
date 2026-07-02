import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { submitVerification, uploadVerificationDoc } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, radii, spacing } from "@/theme";

export default function IdentityVerificationScreen() {
  const session = useAuthStore((s) => s.session);
  const userId = session?.user?.id;

  const [idUri, setIdUri] = useState<string | null>(null);
  const [idPath, setIdPath] = useState<string | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [selfiePath, setSelfiePath] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState(false);
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const pickId = async () => {
    if (!userId) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Please allow photo library access to upload your ID.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;
    setUploadingId(true);
    try {
      const asset = result.assets[0];
      setIdUri(asset.uri);
      const path = await uploadVerificationDoc(userId, "id", asset.uri, asset.mimeType ?? "image/jpeg");
      setIdPath(path);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setUploadingId(false);
    }
  };

  const takeSelfie = async () => {
    if (!userId) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Please allow camera access to take a verification selfie.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      cameraType: ImagePicker.CameraType.front,
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;
    setUploadingSelfie(true);
    try {
      const asset = result.assets[0];
      setSelfieUri(asset.uri);
      const path = await uploadVerificationDoc(userId, "selfie", asset.uri, asset.mimeType ?? "image/jpeg");
      setSelfiePath(path);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setUploadingSelfie(false);
    }
  };

  const submit = async () => {
    if (!idPath || !selfiePath) {
      Alert.alert("Almost there", "Please upload your ID and take a selfie before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      await submitVerification(idPath, selfiePath);
      router.replace("/(onboarding)/verification-pending");
    } catch (e) {
      Alert.alert("Couldn't submit", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Verify your identity</Text>
      <Text style={styles.subtitle}>
        In this MVP, ID/selfie matching is simulated - an admin will manually review your submission. This keeps the
        community safe and real.
      </Text>

      <Card style={styles.stepCard}>
        <Text style={styles.stepTitle}>Step 1 · Upload Government ID</Text>
        {idUri ? (
          <Image source={{ uri: idUri }} style={styles.preview} />
        ) : (
          <View style={[styles.preview, styles.previewPlaceholder]}>
            <Text style={styles.placeholderText}>No document uploaded yet</Text>
          </View>
        )}
        {uploadingId ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Button label={idPath ? "Replace ID photo" : "Upload ID"} variant="outline" onPress={pickId} />
        )}
      </Card>

      <Card style={styles.stepCard}>
        <Text style={styles.stepTitle}>Step 2 · Take a Selfie</Text>
        {selfieUri ? (
          <Image source={{ uri: selfieUri }} style={styles.preview} />
        ) : (
          <View style={[styles.preview, styles.previewPlaceholder]}>
            <Text style={styles.placeholderText}>No selfie taken yet</Text>
          </View>
        )}
        {uploadingSelfie ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Button label={selfiePath ? "Retake selfie" : "Take selfie"} variant="outline" onPress={takeSelfie} />
        )}
      </Card>

      <Button label="Submit for review" onPress={submit} loading={submitting} style={styles.submit} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: fontSizes.xl,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: spacing.lg,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  stepCard: {
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  stepTitle: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  preview: {
    width: "100%",
    height: 180,
    borderRadius: radii.md,
    backgroundColor: colors.border,
  },
  previewPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: {
    color: colors.textSecondary,
    fontSize: fontSizes.sm,
  },
  submit: {
    marginBottom: spacing.xxl,
  },
});
