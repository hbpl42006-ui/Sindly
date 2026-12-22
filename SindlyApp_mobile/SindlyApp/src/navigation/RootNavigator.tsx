import { Ionicons } from "@expo/vector-icons";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Image, Text, View } from "react-native";
import { CartBadgeIcon } from "../components/CartBadgeIcon";
import { AboutScreen } from "../screens/AboutScreen";
import { HelpScreen } from "../screens/HelpScreen";
import { WebPageScreen } from "../screens/WebPageScreen";
import { AccountScreen } from "../screens/AccountScreen";
import { AddressFormScreen } from "../screens/AddressFormScreen";
import { AddressListScreen } from "../screens/AddressListScreen";
import { CartScreen } from "../screens/CartScreen";
import { OnlinePaymentScreen } from "../screens/OnlinePaymentScreen";
import { CheckoutScreen } from "../screens/CheckoutScreen";
import { EditProfileScreen } from "../screens/EditProfileScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { OrderConfirmationScreen } from "../screens/OrderConfirmationScreen";
import { OrderDetailScreen } from "../screens/OrderDetailScreen";
import { OrderHistoryScreen } from "../screens/OrderHistoryScreen";
import { ProductDetailsScreen } from "../screens/ProductDetailsScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { MerchantNavigator } from "../merchant/MerchantNavigator";
import { useMerchant } from "../merchant/MerchantContext";
import { MerchantLoginScreen } from "../merchant/screens/MerchantLoginScreen";
import { colors } from "../theme/colors";
import {
  AccountStackParamList,
  CartStackParamList,
  HomeStackParamList,
  RootTabParamList,
} from "./types";

const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const CartStack = createNativeStackNavigator<CartStackParamList>();
const AccountStack = createNativeStackNavigator<AccountStackParamList>();
const OrdersStack = createNativeStackNavigator<AccountStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontWeight: "700" as const, color: colors.ink },
  headerShadowVisible: false,
};

function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={stackScreenOptions}>
      <HomeStack.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: "Sindly",
          headerTitle: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <Image
                  source={require("../../assets/sindly-logo.png")}
                  style={{ width: 28, height: 28 }}
                  resizeMode="contain"
                />
              </View>
              <Text
                style={{
                  color: colors.ink,
                  fontSize: 19,
                  fontWeight: "800",
                  letterSpacing: 0.3,
                }}
              >
                Sindly
              </Text>
            </View>
          ),
        }}
      />
      <HomeStack.Screen
        name="ProductDetails"
        component={ProductDetailsScreen}
        options={{ title: "Product" }}
      />
      <HomeStack.Screen
        name="Search"
        component={SearchScreen}
        options={{ title: "Search" }}
      />
    </HomeStack.Navigator>
  );
}

function CartStackNavigator() {
  return (
    <CartStack.Navigator screenOptions={stackScreenOptions}>
      <CartStack.Screen
        name="CartHome"
        component={CartScreen}
        options={{ title: "Cart" }}
      />
      <CartStack.Screen
        name="Checkout"
        component={CheckoutScreen}
        options={{ title: "Checkout" }}
      />
      <CartStack.Screen
        name="OnlinePayment"
        component={OnlinePaymentScreen}
        options={{ title: "Pay Online", headerBackVisible: false, gestureEnabled: false }}
      />
      <CartStack.Screen
        name="OrderConfirmation"
        component={OrderConfirmationScreen}
        options={{ title: "Order Placed", headerBackVisible: false }}
      />
    </CartStack.Navigator>
  );
}

function OrdersStackNavigator() {
  return (
    <OrdersStack.Navigator screenOptions={stackScreenOptions}>
      <OrdersStack.Screen name="Orders" component={OrderHistoryScreen} options={{ title: "My Orders" }} />
      <OrdersStack.Screen name="OrderDetail" component={OrderDetailScreen} options={{ title: "Order Details" }} />
    </OrdersStack.Navigator>
  );
}

function AccountStackNavigator() {
  return (
    <AccountStack.Navigator screenOptions={stackScreenOptions}>
      <AccountStack.Screen
        name="AccountHome"
        component={AccountScreen}
        options={{ title: "Account" }}
      />
      <AccountStack.Screen
        name="Login"
        component={LoginScreen}
        options={{ title: "Login" }}
      />
      <AccountStack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: "Edit Profile" }}
      />
      <AccountStack.Screen
        name="Addresses"
        component={AddressListScreen}
        options={{ title: "Saved Addresses" }}
      />
      <AccountStack.Screen
        name="AddressForm"
        component={AddressFormScreen}
        options={({ route }) => ({
          title: route.params?.address ? "Edit Address" : "Add Address",
        })}
      />
      <AccountStack.Screen
        name="Orders"
        component={OrderHistoryScreen}
        options={{ title: "My Orders" }}
      />
      <AccountStack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ title: "Order Details" }}
      />
      <AccountStack.Screen name="About" component={AboutScreen} options={{ title: "About Sindly" }} />
      <AccountStack.Screen name="Help" component={HelpScreen} options={{ title: "Help & Support" }} />
      <AccountStack.Screen
        name="WebPage"
        component={WebPageScreen}
        options={({ route }) => ({ title: route.params.title })}
      />
    </AccountStack.Navigator>
  );
}

export function RootNavigator() {
  const { staff, ready, loginOpen } = useMerchant();
  if (!ready) return null;
  // Merchant mode: a signed-in store owner/staff gets the store-management app.
  if (staff) return <MerchantNavigator />;
  if (loginOpen) return <MerchantLoginScreen />;
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 0,
            elevation: 12,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: -3 },
            shadowOpacity: 0.07,
            shadowRadius: 12,
            minHeight: 60,
            paddingTop: 6,
          },
        }}
      >
        <Tab.Screen
          name="HomeTab"
          component={HomeStackNavigator}
          options={{
            title: "Home",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "home" : "home-outline"}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tab.Screen
          name="CartTab"
          component={CartStackNavigator}
          options={{
            title: "Cart",
            tabBarIcon: ({ color, size, focused }) => (
              <CartBadgeIcon color={color} size={size} focused={focused} />
            ),
          }}
        />
        <Tab.Screen
          name="OrdersTab"
          component={OrdersStackNavigator}
          options={{
            title: "My Orders",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? "receipt" : "receipt-outline"} size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="AccountTab"
          component={AccountStackNavigator}
          options={{
            title: "Account",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "person" : "person-outline"}
                size={size}
                color={color}
              />
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
