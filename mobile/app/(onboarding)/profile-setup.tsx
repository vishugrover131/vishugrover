import React, { useState } from "react";
import { Alert, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Chip } from "@/components/Chip";
import { Card } from "@/components/Card";
import { PhotoUpload } from "@/components/PhotoUpload";
import { DATING_INTENT_OPTIONS, FOOD_PREFERENCE_OPTIONS, INTEREST_OPTIONS } from "@/constants/options";
import { isAtLeast18, upsertProfileSetup, uploadProfilePhoto } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, spacing } from "@/theme";
import type { DatingIntent, GenderType } from "@/types/database";

const MIN_ELIGIBLE_DOB = new Date();
MIN_ELIGIBLE_DOB.setFullYear(MIN_ELIGIBLE_DOB.getFullYear() - 18);

export default function ProfileSetupScreen() {
  const session = useAuthStore((s) => s.session);
  const userId = session?.user?.id;

  const [fullName, setFullName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [gender, setGender] = useState<GenderType | null>(null);
  const [city, setCity] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [foodPreferences, setFoodPreferences] = useState<string[]>([]);
  const [datingIntent, setDatingIntent] = useState<DatingIntent | null>(null);
  const [bio, setBio] = useState("");
  const [photoUrls, setPhotoUrls] = useState<Record<1 | 2 | 3, string | null>>({ 1: null, 2: null, 3: null });
  const [saving, setSaving] = useState(false);

  const toggle = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const onPhotoPicked = async (position: 1 | 2 | 3, uri: string, contentType: string) => {
    if (!userId) return;
    const url = await uploadProfilePhoto(userId, position, uri, contentType);
    setPhotoUrls((prev) => ({ ...prev, [position]: url }));
  };

  const submit = async () => {
    if (!userId) return;
    if (!fullName.trim() || !firstName.trim() || !dob || !gender || !city.trim() || !datingIntent) {
      Alert.alert("Missing info", "Please fill in your name, date of birth, gender, city, and dating intent.");
      return;
    }
    if (!isAtLeast18(dob.toISOString().slice(0, 10))) {
      Alert.alert("Must be 18+", "You must be at least 18 years old to use PlayMatch.");
      return;
    }

    setSaving(true);
    try {
      await upsertProfileSetup(userId, {
        full_name: fullName.trim(),
        first_name: firstName.trim(),
        date_of_birth: dob.toISOString().slice(0, 10),
        gender,
        city: city.trim(),
        interests,
        food_preferences: foodPreferences,
        dating_intent: datingIntent,
        bio: bio.trim(),
      });
      router.replace("/(onboarding)/identity-verification");
    } catch (e) {
      Alert.alert("Couldn't save profile", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Create your profile</Text>
      <Text style={styles.subtitle}>
        Publicly, other users only ever see your first name, age, city, interests, and photos. Everything else stays
        private.
      </Text>

      <TextField label="Full legal name (private)" placeholder="Jordan Smith" value={fullName} onChangeText={setFullName} />
      <TextField label="First name (shown publicly)" placeholder="Jordan" value={firstName} onChangeText={setFirstName} />

      <Text style={styles.label}>Date of birth</Text>
      <Button
        label={dob ? dob.toDateString() : "Select date of birth"}
        variant="outline"
        onPress={() => setShowDatePicker(true)}
        style={styles.dobButton}
      />
      {showDatePicker && (
        <DateTimePicker
          value={dob ?? MIN_ELIGIBLE_DOB}
          mode="date"
          maximumDate={MIN_ELIGIBLE_DOB}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_event, selected) => {
            setShowDatePicker(Platform.OS === "ios");
            if (selected) setDob(selected);
          }}
        />
      )}

      <Text style={styles.label}>Gender</Text>
      <Text style={styles.helper}>
        MVP supports male/female only. You&apos;ll be matched with:{" "}
        {gender === "male" ? "Female" : gender === "female" ? "Male" : "the opposite gender"}.{" "}
        {/* Schema supports future orientation/preference expansion via dating_preference[] - not exposed in MVP UI. */}
      </Text>
      <View style={styles.row}>
        <Button
          label="Male"
          variant={gender === "male" ? "primary" : "outline"}
          onPress={() => setGender("male")}
          style={styles.halfButton}
        />
        <Button
          label="Female"
          variant={gender === "female" ? "primary" : "outline"}
          onPress={() => setGender("female")}
          style={styles.halfButton}
        />
      </View>

      <TextField label="City" placeholder="Bengaluru" value={city} onChangeText={setCity} />

      <Text style={styles.label}>Interests</Text>
      <View style={styles.chipWrap}>
        {INTEREST_OPTIONS.map((interest) => (
          <Chip
            key={interest}
            label={interest}
            selected={interests.includes(interest)}
            onPress={() => toggle(interests, setInterests, interest)}
          />
        ))}
      </View>

      <Text style={styles.label}>Food preferences</Text>
      <View style={styles.chipWrap}>
        {FOOD_PREFERENCE_OPTIONS.map((pref) => (
          <Chip
            key={pref}
            label={pref}
            selected={foodPreferences.includes(pref)}
            onPress={() => toggle(foodPreferences, setFoodPreferences, pref)}
          />
        ))}
      </View>

      <Text style={styles.label}>Dating intent</Text>
      <View style={styles.chipWrap}>
        {DATING_INTENT_OPTIONS.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            selected={datingIntent === opt.value}
            onPress={() => setDatingIntent(opt.value)}
          />
        ))}
      </View>

      <TextField
        label="Bio"
        placeholder="Tell people a bit about you..."
        value={bio}
        onChangeText={setBio}
        multiline
        numberOfLines={4}
        style={styles.bioInput}
      />

      <Text style={styles.label}>Photos (up to 3)</Text>
      <Card style={styles.photoCard}>
        <View style={styles.photoRow}>
          <PhotoUpload position={1} existingUrl={photoUrls[1]} onPicked={onPhotoPicked} />
          <PhotoUpload position={2} existingUrl={photoUrls[2]} onPicked={onPhotoPicked} />
          <PhotoUpload position={3} existingUrl={photoUrls[3]} onPicked={onPhotoPicked} />
        </View>
      </Card>

      <Button label="Continue" onPress={submit} loading={saving} style={styles.submit} />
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
  },
  label: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  helper: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  dobButton: {
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  halfButton: {
    flex: 1,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: spacing.sm,
  },
  bioInput: {
    height: 100,
    textAlignVertical: "top",
  },
  photoCard: {
    marginBottom: spacing.xl,
  },
  photoRow: {
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  submit: {
    marginBottom: spacing.xxl,
  },
});
