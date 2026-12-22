import { Ionicons } from "@expo/vector-icons";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { colors } from "../theme/colors";
import { DashboardScreen } from "./screens/DashboardScreen";
import { MerchantAccountScreen } from "./screens/MerchantAccountScreen";
import { MerchantOrderDetailScreen } from "./screens/OrderDetailScreen";
import { OrdersScreen } from "./screens/OrdersScreen";
import { ProductFormScreen } from "./screens/ProductFormScreen";
import { ProductsScreen } from "./screens/ProductsScreen";

const Tab = createBottomTabNavigator();
const OrdersStack = createNativeStackNavigator();
const ProductsStack = createNativeStackNavigator();

const stackOpts = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontWeight: "700" as const, color: colors.ink },
  headerShadowVisible: false,
};

function OrdersNav() {
  return (
    <OrdersStack.Navigator screenOptions={stackOpts}>
      <OrdersStack.Screen name="MerchantOrders" component={OrdersScreen} options={{ title: "Orders" }} />
      <OrdersStack.Screen name="MerchantOrderDetail" component={MerchantOrderDetailScreen} options={{ title: "Order" }} />
    </OrdersStack.Navigator>
  );
}

function ProductsNav() {
  return (
    <ProductsStack.Navigator screenOptions={stackOpts}>
      <ProductsStack.Screen name="MerchantProducts" component={ProductsScreen} options={{ title: "Products" }} />
      <ProductsStack.Screen name="MerchantProductForm" component={ProductFormScreen} options={{ title: "Product" }} />
    </ProductsStack.Navigator>
  );
}

const icon = (on: keyof typeof Ionicons.glyphMap, off: keyof typeof Ionicons.glyphMap) =>
  ({ color, size, focused }: { color: string; size: number; focused: boolean }) =>
    <Ionicons name={focused ? on : off} size={size} color={color} />;

export function MerchantNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "700", color: colors.ink },
          tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 0, elevation: 12, minHeight: 60, paddingTop: 6 },
        }}
      >
        <Tab.Screen name="DashboardTab" component={DashboardScreen} options={{ title: "Dashboard", tabBarIcon: icon("stats-chart", "stats-chart-outline") }} />
        <Tab.Screen name="OrdersTab" component={OrdersNav} options={{ title: "Orders", headerShown: false, tabBarIcon: icon("receipt", "receipt-outline") }} />
        <Tab.Screen name="ProductsTab" component={ProductsNav} options={{ title: "Products", headerShown: false, tabBarIcon: icon("cube", "cube-outline") }} />
        <Tab.Screen name="MerchantAccountTab" component={MerchantAccountScreen} options={{ title: "Store", tabBarIcon: icon("storefront", "storefront-outline") }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
