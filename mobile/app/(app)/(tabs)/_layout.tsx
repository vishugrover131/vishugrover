import React from "react";
import { Text } from "react-native";
import { Tabs } from "expo-router";
import { colors, fontSizes } from "@/theme";

function TabIcon({ symbol, color }: { symbol: string; color: string }) {
  return <Text style={{ fontSize: fontSizes.lg, color }}>{symbol}</Text>;
}

/** Minimal bottom tab bar: Lobby / Safety Tips / My Profile. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="lobby"
        options={{ title: "Lobby", tabBarIcon: ({ color }) => <TabIcon symbol="🎲" color={color} /> }}
      />
      <Tabs.Screen
        name="safety-tips"
        options={{ title: "Safety", tabBarIcon: ({ color }) => <TabIcon symbol="🛡️" color={color} /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "My Profile", tabBarIcon: ({ color }) => <TabIcon symbol="👤" color={color} /> }}
      />
    </Tabs>
  );
}
