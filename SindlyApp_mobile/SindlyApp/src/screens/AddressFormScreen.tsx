import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Location from "expo-location";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  checkServiceZone,
  createAddress,
  updateAddress,
} from "../api/addresses";
import { extractApiError } from "../api/errors";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";
import { AddressLabel } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "AddressForm">;

const LABELS: { value: AddressLabel; text: string }[] = [
  { value: "home", text: "🏠 Home" },
  { value: "work", text: "🏢 Work" },
  { value: "other", text: "📍 Other" },
];

export function AddressFormScreen({ route, navigation }: Props) {
  const existing = route.params?.address;
  const isEditing = Boolean(existing);

  const [label, setLabel] = useState<AddressLabel>(existing?.label ?? "home");
  const [addressLine, setAddressLine] = useState(existing?.address_line ?? "");
  const [landmark, setLandmark] = useState(existing?.landmark ?? "");
  const [city, setCity] = useState(existing?.city ?? "Lucknow");
  const [pincode, setPincode] = useState(existing?.pincode ?? "");
  const [latitude, setLatitude] = useState(existing?.latitude ?? "");
  const [longitude, setLongitude] = useState(existing?.longitude ?? "");
  const [locating, setLocating] = useState(false);

  // Pin the address on the map (used for the rider's live-tracking screen).
  const useMyLocation = async () => {
    setLocating(true);
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setError("Allow location access to pin this address on the map.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLatitude(pos.coords.latitude.toFixed(6));
      setLongitude(pos.coords.longitude.toFixed(6));
    } catch {
      setError("Could not get your location. Try again outdoors or enter it manually.");
    } finally {
      setLocating(false);
    }
  };
  const [isDefault, setIsDefault] = useState(existing?.is_default ?? false);

  const [zoneStatus, setZoneStatus] = useState<{
    checked: boolean;
    serviceable: boolean;
    message: string;
  } | null>(null);
  const [checkingZone, setCheckingZone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckZone = async () => {
    const cleanPin = pincode.trim();
    if (!/^\d{6}$/.test(cleanPin) && !(latitude.trim() && longitude.trim())) {
      setZoneStatus({
        checked: true,
        serviceable: false,
        message: "Enter a valid 6-digit pincode (or lat/lng) to check.",
      });
      return;
    }
    setCheckingZone(true);
    try {
      const res = await checkServiceZone(
        cleanPin,
        latitude.trim() || null,
        longitude.trim() || null
      );
      if (res.serviceable && res.zone) {
        setZoneStatus({
          checked: true,
          serviceable: true,
          message: `Deliverable via ${res.zone.name}`,
        });
      } else {
        setZoneStatus({
          checked: true,
          serviceable: false,
          message: "Not serviceable in this area yet.",
        });
      }
    } catch (e) {
      setZoneStatus({
        checked: true,
        serviceable: false,
        message: extractApiError(e, "Could not verify pincode."),
      });
    } finally {
      setCheckingZone(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    if (!addressLine.trim()) {
      setError("Please enter the street / house address.");
      return;
    }
    if (!city.trim()) {
      setError("Please enter your city.");
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setError("Please enter a valid 6-digit pincode.");
      return;
    }
    if ((latitude.trim() && !longitude.trim()) || (!latitude.trim() && longitude.trim())) {
      setError("Enter both latitude and longitude, or leave both blank.");
      return;
    }

    const payload = {
      label,
      address_line: addressLine.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      latitude: latitude.trim() || null,
      longitude: longitude.trim() || null,
      is_default: isDefault,
    };

    setSaving(true);
    try {
      if (isEditing && existing) {
        await updateAddress(existing.id, payload);
      } else {
        await createAddress(payload);
      }
      navigation.goBack();
    } catch (e) {
      setError(extractApiError(e, "Could not save address."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.label}>Save as</Text>
          <View style={styles.chipRow}>
            {LABELS.map((item) => {
              const active = label === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setLabel(item.value)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Address line *</Text>
          <TextInput
            style={styles.input}
            placeholder="House / flat no., building, street"
            placeholderTextColor={colors.muted}
            value={addressLine}
            onChangeText={setAddressLine}
          />

          <Text style={styles.label}>Landmark (optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Near metro, park, or temple"
            placeholderTextColor={colors.muted}
            value={landmark}
            onChangeText={setLandmark}
          />

          <Text style={styles.label}>City *</Text>
          <TextInput
            style={styles.input}
            placeholder="Lucknow"
            placeholderTextColor={colors.muted}
            value={city}
            onChangeText={setCity}
          />

          <Text style={styles.label}>Pincode *</Text>
          <View style={styles.pinRow}>
            <TextInput
              style={[styles.input, styles.pinInput]}
              placeholder="226001"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={6}
              value={pincode}
              onChangeText={(val) => {
                setPincode(val);
                setZoneStatus(null);
              }}
            />
            <TouchableOpacity
              style={styles.checkButton}
              onPress={handleCheckZone}
              disabled={checkingZone}
            >
              {checkingZone ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <Text style={styles.checkButtonText}>Check</Text>
              )}
            </TouchableOpacity>
          </View>
          {zoneStatus && (
            <Text
              style={[
                styles.zoneStatusText,
                { color: zoneStatus.serviceable ? colors.success : colors.danger },
              ]}
            >
              {zoneStatus.message}
            </Text>
          )}
          <Text style={styles.hint}>Demo active pincodes: 226001, 226002, 226003, 226010, 226016, 226020, 226024</Text>

          <TouchableOpacity
            style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, marginTop: spacing.md, opacity: locating ? 0.6 : 1 }}
            onPress={useMyLocation}
            disabled={locating}
          >
            <Text style={{ color: colors.primaryDark, fontWeight: "700" }}>
              {locating ? "Getting location…" : latitude && longitude ? "📍 Location pinned · update" : "📍 Use my current location"}
            </Text>
          </TouchableOpacity>

          <View style={styles.coordsRow}>
            <View style={styles.coordCol}>
              <Text style={styles.label}>Latitude (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="26.8467"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                value={latitude}
                onChangeText={setLatitude}
              />
            </View>
            <View style={styles.coordCol}>
              <Text style={styles.label}>Longitude (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="80.9462"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                value={longitude}
                onChangeText={setLongitude}
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Set as default address</Text>
            <Switch
              value={isDefault}
              onValueChange={setIsDefault}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={isDefault ? colors.primary : colors.white}
            />
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.buttonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.saveButtonText}>
                {isEditing ? "Update Address" : "Save Address"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  label: {
    ...typography.bodyBold,
    color: colors.ink,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  chipRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: "#FFF3EC",
  },
  chipText: {
    ...typography.body,
    color: colors.inkSoft,
  },
  chipTextActive: {
    color: colors.primaryDark,
    fontWeight: "700",
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  pinRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  pinInput: { flex: 1 },
  checkButton: {
    height: 46,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  checkButtonText: {
    color: colors.primary,
    fontWeight: "700",
  },
  zoneStatusText: {
    ...typography.caption,
    marginTop: spacing.xs,
    fontWeight: "600",
  },
  hint: {
    ...typography.caption,
    color: colors.muted,
    marginTop: spacing.xs,
  },
  coordsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  coordCol: { flex: 1 },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  saveButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  buttonDisabled: { opacity: 0.7 },
  saveButtonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
});
