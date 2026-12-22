import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, View } from "react-native";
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
          tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
          tabBarStyle: { borderTopWidth: 0, elevation: 14, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 12, minHeight: 62, paddingTop: 6 },
        }}
      >
        <Tab.Screen
          name="Duty"
          component={RiderHomeScreen}
          options={{
            title: "Deliveries",
            headerShown: false,
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? "bicycle" : "bicycle-outline"} size={size + 2} color={color} />,
          }}
        />
        <Tab.Screen
          name="History"
          component={RiderHistoryScreen}
          options={{
            title: "History",
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? "receipt" : "receipt-outline"} size={size} color={color} />,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
