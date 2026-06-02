import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/constants/theme";

type InlineOrderDateFilterProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  variant?: "compact" | "field";
};

const WEB_INPUT_STYLE = {
  border: "none",
  outline: "none",
  fontSize: 14,
  color: COLORS.text,
  background: "transparent",
  width: "100%",
  height: "100%",
  cursor: "pointer",
};

const formatDateForValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

export default function InlineOrderDateFilter({
  value,
  onChange,
  variant = "compact",
}: InlineOrderDateFilterProps) {
  const [showPicker, setShowPicker] = useState(false);
  const isFieldVariant = variant === "field";
  const wrapStyle = isFieldVariant ? styles.fieldWrap : styles.compactWrap;
  const buttonStyle = isFieldVariant ? styles.fieldButton : styles.nativeButton;
  const webButtonStyle = isFieldVariant ? styles.fieldWebButton : styles.webButton;
  const iconSize = isFieldVariant ? 20 : 16;
  const clearBadgeStyle = isFieldVariant ? styles.fieldClearBadge : styles.clearBadge;
  const clearIconSize = isFieldVariant ? 10 : 9;

  const pickerValue = useMemo(
    () => (value ? new Date(`${value}T00:00:00`) : new Date()),
    [value],
  );

  if (Platform.OS === "web") {
    return (
      <View style={wrapStyle}>
        <View style={[webButtonStyle, value && styles.activeButton]}>
          <Ionicons
            name="calendar-outline"
            size={iconSize}
            color={value ? COLORS.primary : COLORS.textSecondary}
          />
          <View style={styles.webInputOverlay}>
            {/* @ts-ignore valid on web */}
            <input
              type="date"
              value={value || ""}
              onChange={(event: any) => onChange(event.target.value || null)}
              style={WEB_INPUT_STYLE as any}
            />
          </View>
          {value ? (
            <Pressable
              onPress={() => onChange(null)}
              style={clearBadgeStyle}
            >
              <Ionicons name="close" size={clearIconSize} color="#fff" />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={wrapStyle}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[buttonStyle, value && styles.activeButton]}
        onPress={() => setShowPicker(true)}
      >
        <Ionicons
          name="calendar-outline"
          size={iconSize}
          color={value ? COLORS.primary : COLORS.textSecondary}
        />
        {value ? (
          <Pressable
            onPress={() => onChange(null)}
            style={clearBadgeStyle}
          >
            <Ionicons name="close" size={clearIconSize} color="#fff" />
          </Pressable>
        ) : null}
      </TouchableOpacity>

      {showPicker ? (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, selectedDate) => {
            setShowPicker(false);
            if (!selectedDate) return;
            onChange(formatDateForValue(selectedDate));
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  compactWrap: {
    width: 28,
    height: 28,
  },
  fieldWrap: {
    width: 48,
    height: 56,
  },
  nativeButton: {
    width: 28,
    height: 28,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
  },
  fieldButton: {
    width: 48,
    height: 56,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
  },
  activeButton: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  webButton: {
    width: 28,
    height: 28,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  fieldWebButton: {
    width: 48,
    height: 56,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  webInputOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  clearBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldClearBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
