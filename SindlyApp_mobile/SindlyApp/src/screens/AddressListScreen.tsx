import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  deleteAddress,
  fetchAddresses,
  setDefaultAddress,
} from "../api/addresses";
import { extractApiError } from "../api/errors";
import { EmptyView, ErrorView, LoadingView } from "../components/StateView";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";
import { CustomerAddress } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "Addresses">;

const LABEL_EMOJI: Record<CustomerAddress["label"], string> = {
  home: "🏠",
  work: "🏢",
  other: "📍",
};

export function AddressListScreen({ navigation }: Props) {
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchAddresses();
      setAddresses(data);
    } catch (e) {
      setError(extractApiError(e, "Could not load your addresses."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleSetDefault = async (item: CustomerAddress) => {
    setBusyId(item.id);
    try {
      await setDefaultAddress(item.id);
      await load();
    } catch (e) {
      Alert.alert("Error", extractApiError(e, "Could not update default address."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (item: CustomerAddress) => {
    Alert.alert("Delete address?", "This address will be removed from your account.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBusyId(item.id);
          try {
            await deleteAddress(item.id);
            await load();
          } catch (e) {
            Alert.alert("Error", extractApiError(e, "Could not delete address."));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  if (loading) return <LoadingView label="Loading addresses..." />;
  if (error) return <ErrorView message={error} onRetry={load} />;

  return (
    <View style={styles.container}>
      <FlatList
        data={addresses}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
        contentContainerStyle={
          addresses.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={
          <EmptyView message="No saved addresses yet. Add one to get started." />
        }
        renderItem={({ item }) => (
          <View style={[styles.card, item.is_default && styles.cardDefault]}>
            <View style={styles.cardHeader}>
              <View style={styles.labelRow}>
                <Text style={styles.labelText}>
                  {LABEL_EMOJI[item.label]}{" "}
                  {item.label.charAt(0).toUpperCase() + item.label.slice(1)}
                </Text>
                {item.is_default && (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultBadgeText}>Default</Text>
                  </View>
                )}
              </View>
              {item.zone_name ? (
                <Text style={styles.zoneText}>{item.zone_name}</Text>
              ) : null}
            </View>

            <Text style={styles.addressLine}>{item.address_line}</Text>
            {item.landmark ? (
              <Text style={styles.metaText}>Near {item.landmark}</Text>
            ) : null}
            <Text style={styles.metaText}>
              {item.city} - {item.pincode}
            </Text>

            <View style={styles.actionsRow}>
              {!item.is_default && (
                <TouchableOpacity
                  disabled={busyId === item.id}
                  onPress={() => handleSetDefault(item)}
                >
                  <Text style={styles.actionPrimary}>Set default</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                disabled={busyId === item.id}
                onPress={() =>
                  navigation.navigate("AddressForm", { address: item })
                }
              >
                <Text style={styles.actionNeutral}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={busyId === item.id}
                onPress={() => handleDelete(item)}
              >
                <Text style={styles.actionDanger}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate("AddressForm", {})}
        >
          <Text style={styles.addButtonText}>+ Add New Address</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardDefault: {
    borderColor: colors.primary,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  labelText: {
    ...typography.h3,
    color: colors.ink,
  },
  defaultBadge: {
    backgroundColor: "#FFF3EC",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  defaultBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  zoneText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: "600",
  },
  addressLine: {
    ...typography.body,
    color: colors.ink,
    marginTop: 2,
  },
  metaText: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.lg,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionPrimary: { ...typography.bodyBold, color: colors.primary },
  actionNeutral: { ...typography.bodyBold, color: colors.inkSoft },
  actionDanger: { ...typography.bodyBold, color: colors.danger },
  footer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
  },
  addButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
  },
  addButtonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
});
