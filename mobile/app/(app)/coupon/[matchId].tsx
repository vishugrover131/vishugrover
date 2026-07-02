import React, { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ScreenContainer } from "@/components/ScreenContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { LoadingView } from "@/components/LoadingView";
import {
  agreeToMeetup,
  getCouponRedemption,
  getMeetupAgreements,
  subscribeToCouponRedemption,
  subscribeToMeetupAgreements,
} from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { colors, fontSizes, radii, spacing } from "@/theme";
import type { CouponRedemptionWithDetails, MeetupAgreement } from "@/types/database";

export default function CouponScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const myProfileId = useAuthStore((s) => s.session?.user?.id);

  const [agreements, setAgreements] = useState<MeetupAgreement[]>([]);
  const [redemption, setRedemption] = useState<CouponRedemptionWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [agreeing, setAgreeing] = useState(false);

  const refresh = useCallback(async () => {
    const [agr, redemp] = await Promise.all([getMeetupAgreements(matchId), getCouponRedemption(matchId)]);
    setAgreements(agr);
    setRedemption(redemp);
    setLoading(false);
  }, [matchId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const unsub1 = subscribeToMeetupAgreements(matchId, refresh);
    const unsub2 = subscribeToCouponRedemption(matchId, refresh);
    return () => {
      unsub1();
      unsub2();
    };
  }, [matchId, refresh]);

  const iAgreed = agreements.some((a) => a.profile_id === myProfileId && a.agreed);
  const bothAgreed = agreements.filter((a) => a.agreed).length >= 2;

  const onAgree = async () => {
    if (!myProfileId) return;
    setAgreeing(true);
    try {
      await agreeToMeetup(matchId, myProfileId);
      await refresh();
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setAgreeing(false);
    }
  };

  if (loading) return <LoadingView />;

  return (
    <ScreenContainer scroll>
      <Text style={styles.title}>Plan a Safe Meetup</Text>
      <Text style={styles.subtitle}>This is optional. Meet only when comfortable.</Text>

      {!iAgreed && (
        <Card style={styles.card}>
          <Text style={styles.cardText}>
            Agree to plan a meetup with your match. Once you both agree, we'll unlock a discount at a partner
            restaurant in your city.
          </Text>
          <Button label="I agree to plan a meetup" onPress={onAgree} loading={agreeing} />
        </Card>
      )}

      {iAgreed && !bothAgreed && (
        <Card style={styles.card}>
          <Text style={styles.cardText}>You've agreed! Waiting for your match to agree too...</Text>
        </Card>
      )}

      {bothAgreed && redemption?.status === "unlocked" && redemption.coupon && (
        <Card style={styles.couponCard}>
          <Text style={styles.unlockedLabel}>🎉 Coupon unlocked</Text>
          <Text style={styles.restaurantName}>{redemption.coupon.restaurant?.name ?? "Partner restaurant"}</Text>
          {redemption.coupon.restaurant?.cuisine ? (
            <Text style={styles.meta}>{redemption.coupon.restaurant.cuisine} cuisine</Text>
          ) : null}
          {redemption.coupon.restaurant?.address ? (
            <Text style={styles.meta}>{redemption.coupon.restaurant.address}</Text>
          ) : null}

          <View style={styles.divider} />

          <Text style={styles.discount}>{redemption.coupon.discount_offer}</Text>
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>Your code</Text>
            <Text style={styles.code}>{redemption.coupon.code}</Text>
          </View>
          <Text style={styles.meta}>Expires: {redemption.coupon.expiry_date}</Text>
          {redemption.coupon.terms ? <Text style={styles.terms}>{redemption.coupon.terms}</Text> : null}
        </Card>
      )}

      {bothAgreed && redemption?.status !== "unlocked" && (
        <Card style={styles.card}>
          <Text style={styles.cardText}>
            You've both agreed! We're preparing your coupon - check back in a moment.
          </Text>
        </Card>
      )}

      <Text style={styles.footerNote}>Remember: meet in public, tell a friend, and trust your instincts.</Text>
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
  card: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  cardText: {
    fontSize: fontSizes.sm,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  couponCard: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
    borderColor: colors.secondary,
    borderWidth: 1.5,
  },
  unlockedLabel: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: colors.secondary,
  },
  restaurantName: {
    fontSize: fontSizes.lg,
    fontWeight: "800",
    color: colors.textPrimary,
  },
  meta: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  discount: {
    fontSize: fontSizes.md,
    fontWeight: "700",
    color: colors.primary,
  },
  codeBox: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    padding: spacing.md,
    alignItems: "center",
  },
  codeLabel: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  code: {
    fontSize: fontSizes.lg,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.textPrimary,
  },
  terms: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  footerNote: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.xxl,
  },
});
