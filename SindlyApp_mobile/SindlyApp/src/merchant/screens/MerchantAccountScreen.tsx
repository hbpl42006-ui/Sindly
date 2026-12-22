import React from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { spacing } from "../../theme/colors";
import { useMerchant } from "../MerchantContext";
import { Button, s } from "../ui";

export function MerchantAccountScreen() {
  const { staff, logout } = useMerchant();
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <View style={s.card}>
        <Text style={s.h2}>{staff?.merchant_name}</Text>
        <Text style={[s.body, { marginTop: 6 }]}>
          {[staff?.first_name, staff?.last_name].filter(Boolean).join(" ") || staff?.username}
        </Text>
        <Text style={s.body}>{staff?.email}</Text>
        <Text style={[s.body, { textTransform: "capitalize" }]}>Role: {staff?.role}</Text>
      </View>
      <View style={{ marginTop: spacing.md }}>
        <Button
          title="Log out"
          variant="danger"
          onPress={() =>
            Alert.alert("Log out?", "You will return to the customer app.", [
              { text: "Cancel", style: "cancel" },
              { text: "Log out", style: "destructive", onPress: () => logout() },
            ])
          }
        />
      </View>
    </ScrollView>
  );
}
