import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

/**
 * MetricCard / StatWidget
 * Mirrors Society Web Admin KPI summary cards:
 * White surface, 1px #E2E8F0 border, circular tinted icon badge with 1px border,
 * compact label/value/subtitle, and subtle right arrow when interactive.
 */
export function MetricCard({
  title,
  value,
  subtitle,
  icon = "stats-chart-outline",
  accentColor = COLORS.primary,
  accentBg = COLORS.primaryTint,
  accentBorder = "#DBEAFE",
  onPress,
  style,
  testID,
}) {
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      testID={testID}
      style={[styles.card, SHADOWS.card, style]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: accentBg, borderColor: accentBorder },
          ]}
        >
          <Ionicons name={icon} size={17} color={accentColor} />
        </View>
        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: accentColor }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {onPress ? (
          <Ionicons name="arrow-forward" size={14} color={COLORS.inkPlaceholder} />
        ) : null}
      </View>
    </Container>
  );
}

export const StatWidget = MetricCard;
export default MetricCard;

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  value: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginTop: 1,
  },
  subtitle: {
    fontSize: 10,
    marginTop: 1,
    fontWeight: "600",
  },
});
