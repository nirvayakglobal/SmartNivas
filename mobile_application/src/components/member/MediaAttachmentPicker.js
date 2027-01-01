import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { COLORS } from "../../theme/enterpriseTheme";

/**
 * MediaAttachmentPicker
 * Image upload widget with Camera & Photo Library triggers, thumbnail preview strip,
 * simulated/real upload progress indicator, and remove (X) icon.
 */
export default function MediaAttachmentPicker({
  attachments = [],
  onChange,
  maxCount = 3,
  label = "Attachments",
}) {
  const [uploadProgressMap, setUploadProgressMap] = useState({});

  const simulateProgress = (id) => {
    setUploadProgressMap((prev) => ({ ...prev, [id]: 25 }));
    setTimeout(() => {
      setUploadProgressMap((prev) => ({ ...prev, [id]: 70 }));
    }, 180);
    setTimeout(() => {
      setUploadProgressMap((prev) => ({ ...prev, [id]: 100 }));
    }, 380);
  };

  useEffect(() => {
    attachments.forEach((item) => {
      if (item?.id && uploadProgressMap[item.id] === undefined) {
        simulateProgress(item.id);
      }
    });
  }, [attachments]);

  const appendAsset = (asset) => {
    if (!asset?.uri) return;
    if (attachments.length >= maxCount) {
      Alert.alert("Limit Reached", `You can attach up to ${maxCount} image(s).`);
      return;
    }
    const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const mimeType = asset.mimeType || "image/jpeg";
    const dataUrl = asset.base64
      ? `data:${mimeType};base64,${asset.base64}`
      : asset.uri.startsWith("data:")
      ? asset.uri
      : null;

    const nextItem = {
      id,
      uri: asset.uri,
      dataUrl,
      fileName: asset.fileName || `photo_${attachments.length + 1}.jpg`,
      mimeType,
    };
    onChange([...attachments, nextItem]);
  };

  const handleCamera = async () => {
    if (attachments.length >= maxCount) {
      Alert.alert("Limit Reached", `Maximum ${maxCount} attachment(s) allowed.`);
      return;
    }
    if (Platform.OS === "web") {
      await handleLibrary();
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission Required", "Camera access is needed to take a photo.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.65,
        allowsEditing: true,
        base64: true,
      });
      if (!result.canceled && result.assets?.length) {
        appendAsset(result.assets[0]);
      }
    } catch (err) {
      Alert.alert("Camera Error", err.message || "Unable to open camera.");
    }
  };

  const handleLibrary = async () => {
    if (attachments.length >= maxCount) {
      Alert.alert("Limit Reached", `Maximum ${maxCount} attachment(s) allowed.`);
      return;
    }
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Permission Required", "Photo library access is needed.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.65,
        allowsMultipleSelection: false,
        base64: true,
      });
      if (!result.canceled && result.assets?.length) {
        appendAsset(result.assets[0]);
      }
    } catch (err) {
      Alert.alert("Gallery Error", err.message || "Unable to open photo library.");
    }
  };

  const handleRemove = (id) => {
    onChange(attachments.filter((item) => item.id !== id));
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>
          {label} ({attachments.length}/{maxCount})
        </Text>
        <View style={styles.triggerRow}>
          <TouchableOpacity
            testID="media-picker-camera-btn"
            style={styles.triggerBtn}
            onPress={handleCamera}
            activeOpacity={0.75}
          >
            <Ionicons name="camera-outline" size={15} color={COLORS.primary} />
            <Text style={styles.triggerText}>Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="media-picker-library-btn"
            style={styles.triggerBtn}
            onPress={handleLibrary}
            activeOpacity={0.75}
          >
            <Ionicons name="images-outline" size={15} color={COLORS.primary} />
            <Text style={styles.triggerText}>Photo Library</Text>
          </TouchableOpacity>
        </View>
      </View>

      {attachments.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {attachments.map((item) => {
            const progress = uploadProgressMap[item.id] ?? 100;
            return (
              <View key={item.id} style={styles.thumbWrapper}>
                <Image source={{ uri: item.uri }} style={styles.thumbImage} />
                <TouchableOpacity
                  testID={`media-picker-remove-${item.id}`}
                  accessibilityLabel="Remove attachment"
                  style={styles.removeBtn}
                  onPress={() => handleRemove(item.id)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="close" size={12} color="#FFFFFF" />
                </TouchableOpacity>
                {progress < 100 && (
                  <View style={styles.progressTrack}>
                    <View
                      style={[styles.progressFill, { width: `${progress}%` }]}
                    />
                  </View>
                )}
                {progress === 100 && (
                  <View style={styles.uploadedBadge}>
                    <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    flexWrap: "wrap",
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  triggerRow: {
    flexDirection: "row",
    gap: 8,
  },
  triggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  triggerText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  strip: {
    gap: 10,
    paddingVertical: 4,
  },
  thumbWrapper: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceMuted,
    position: "relative",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  removeBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
  },
  uploadedBadge: {
    position: "absolute",
    bottom: 4,
    left: 4,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
  },
});
