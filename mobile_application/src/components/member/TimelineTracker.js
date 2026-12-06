import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../theme/enterpriseTheme";

/**
 * TimelineTracker
 * Vertical step progress component showing state transitions
 * (timestamp, action taken, actor, and comment notes) for ticket lifecycles and booking approvals.
 */
export default function TimelineTracker({ steps = [], emptyText = "No timeline updates yet." }) {
  if (!steps || steps.length === 0) {
    return <Text style={styles.emptyText}>{emptyText}</Text>;
  }

  return (
    <View style={styles.container}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const isCompleted = step.completed !== false;
        const dotColor = step.color || (isLast ? COLORS.primary : COLORS.success);

        return (
          <View key={String(step.id || index)} style={styles.stepRow}>
            {/* Left vertical rail + dot */}
            <View style={styles.railCol}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: isCompleted ? dotColor : COLORS.surfaceCanvas,
                    borderColor: dotColor,
                  },
                ]}
              >
                {isCompleted ? (
                  <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                ) : null}
              </View>
              {!isLast && <View style={styles.line} />}
            </View>

            {/* Right content */}
            <View style={[styles.contentCol, !isLast && styles.contentSpacing]}>
              <View style={styles.topRow}>
                <Text style={styles.actionText}>{step.action || step.title}</Text>
                {step.timestamp ? (
                  <Text style={styles.timeText}>{step.timestamp}</Text>
                ) : null}
              </View>
              {step.actor ? (
                <Text style={styles.actorText}>By {step.actor}</Text>
              ) : null}
              {step.notes ? (
                <View style={styles.noteBox}>
                  <Text style={styles.noteText}>{step.notes}</Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    fontStyle: "italic",
    paddingVertical: 6,
  },
  stepRow: {
    flexDirection: "row",
  },
  railCol: {
    width: 22,
    alignItems: "center",
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.borderSubtle,
    marginVertical: 2,
  },
  contentCol: {
    flex: 1,
    paddingLeft: 10,
  },
  contentSpacing: {
    paddingBottom: 14,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    flex: 1,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.inkMuted,
    fontWeight: "500",
  },
  actorText: {
    fontSize: 11,
    color: COLORS.inkSecondary,
    marginTop: 2,
    fontWeight: "600",
  },
  noteBox: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 5,
  },
  noteText: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    lineHeight: 16,
  },
});
