import { StatusBar } from "expo-status-bar";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/context/AuthContext";
import { MerchantProvider } from "./src/merchant/MerchantContext";
import { CartProvider } from "./src/context/CartContext";
import { RootNavigator } from "./src/navigation/RootNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <MerchantProvider>
        <AuthProvider>
          <CartProvider>
            <RootNavigator />
            <StatusBar style="light" />
          </CartProvider>
        </AuthProvider>
      </MerchantProvider>
    </SafeAreaProvider>
  );
}
