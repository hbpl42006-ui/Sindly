import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useRiderAuth } from "../context/RiderAuthContext";
import { RiderHistoryScreen } from "../screens/RiderHistoryScreen";
import { RiderHomeScreen } from "../screens/RiderHomeScreen";
import { RiderLoginScreen } from "../screens/RiderLoginScreen";
import { colors } from "../theme/colors";

const Tab = createBottomTabNavigator();

export function RootNavigator() {
  const { rider, loading } = useRiderAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!rider) {
    return <RiderLoginScreen />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
        }}
      >
        <Tab.Screen
          name="Duty"
          component={RiderHomeScreen}
          options={{
            title: "Deliveries",
            tabBarIcon: ({ size }) => <Text style={{ fontSize: size }}>🛵</Text>,
          }}
        />
        <Tab.Screen
          name="History"
          component={RiderHistoryScreen}
          options={{
            title: "History",
            tabBarIcon: ({ size }) => <Text style={{ fontSize: size }}>📋</Text>,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
