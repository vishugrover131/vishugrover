import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { colors, fontSizes, radii, spacing } from "@/theme";

interface PhotoUploadProps {
  position: 1 | 2 | 3;
  existingUrl?: string | null;
  onPicked: (position: 1 | 2 | 3, uri: string, contentType: string) => Promise<void>;
}

/** A single tappable photo slot. Profile setup renders exactly 3 of these (max 3 photos, DB-enforced). */
export function PhotoUpload({ position, existingUrl, onPicked }: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Please allow photo library access to add a profile photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setUploading(true);
    try {
      setLocalUri(asset.uri);
      await onPicked(position, asset.uri, asset.mimeType ?? "image/jpeg");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Please try again.");
      setLocalUri(null);
    } finally {
      setUploading(false);
    }
  };

  const displayUri = localUri ?? existingUrl;

  return (
    <Pressable style={styles.slot} onPress={pick} disabled={uploading}>
      {displayUri ? (
        <Image source={{ uri: displayUri }} style={styles.image} />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.plus}>+</Text>
          <Text style={styles.hint}>Photo {position}</Text>
        </View>
      )}
      {uploading && (
        <View style={styles.overlay}>
          <ActivityIndicator color={colors.white} />
        </View>
      )}
    </Pressable>
  );
}

const SLOT_SIZE = 100;

const styles = StyleSheet.create({
  slot: {
    width: SLOT_SIZE,
    height: SLOT_SIZE * 1.25,
    borderRadius: radii.md,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: "dashed",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  plus: {
    fontSize: fontSizes.xl,
    color: colors.primary,
    fontWeight: "700",
  },
  hint: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
  },
});
