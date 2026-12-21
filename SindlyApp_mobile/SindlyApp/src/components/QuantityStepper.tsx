import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme/colors";

interface Props {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
}

export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled,
}: Props) {
  return (
    <View style={styles.pill}>
      <TouchableOpacity
        style={[styles.button, disabled && styles.buttonDisabled]}
        onPress={onDecrement}
        disabled={disabled}
        activeOpacity={0.75}
      >
        <Text style={styles.buttonText}>−</Text>
      </TouchableOpacity>
      <Text style={styles.quantity}>{quantity}</Text>
      <TouchableOpacity
        style={[styles.button, styles.buttonPlus, disabled && styles.buttonDisabled]}
        onPress={onIncrement}
        disabled={disabled}
        activeOpacity={0.75}
      >
        <Text style={styles.buttonPlusText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.creamDeep,
    borderRadius: radius.pill,
    padding: 3,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPlus: {
    backgroundColor: colors.primary,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.ink,
    lineHeight: 18,
  },
  buttonPlusText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 18,
  },
  quantity: {
    ...typography.bodyBold,
    color: colors.ink,
    minWidth: 18,
    textAlign: "center",
  },
});
