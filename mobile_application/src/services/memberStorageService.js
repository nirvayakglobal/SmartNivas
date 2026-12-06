import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Multi-Tenant Storage Context for Smart Nivas Member App.
 * Strictly scopes all saved preferences and cached lists under active `society_id` and `flat_id`.
 */
const PREFIX = "sn_member_v1";

export function buildTenantStorageKey(societyId, flatId, key) {
  const sId = societyId != null ? String(societyId) : "0";
  const fId = flatId != null ? String(flatId) : "0";
  return `${PREFIX}_soc_${sId}_flat_${fId}_${key}`;
}

export function buildSocietyStorageKey(societyId, key) {
  const sId = societyId != null ? String(societyId) : "0";
  return `${PREFIX}_soc_${sId}_${key}`;
}

export async function getTenantItem(societyId, flatId, key, fallbackValue = null) {
  try {
    const raw = await AsyncStorage.getItem(buildTenantStorageKey(societyId, flatId, key));
    if (!raw) return fallbackValue;
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Tenant storage read failed:", key, err);
    return fallbackValue;
  }
}

export async function setTenantItem(societyId, flatId, key, value) {
  try {
    await AsyncStorage.setItem(
      buildTenantStorageKey(societyId, flatId, key),
      JSON.stringify(value)
    );
  } catch (err) {
    console.warn("Tenant storage write failed:", key, err);
  }
}

export async function getSocietyItem(societyId, key, fallbackValue = null) {
  try {
    const raw = await AsyncStorage.getItem(buildSocietyStorageKey(societyId, key));
    if (!raw) return fallbackValue;
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Society storage read failed:", key, err);
    return fallbackValue;
  }
}

export async function setSocietyItem(societyId, key, value) {
  try {
    await AsyncStorage.setItem(
      buildSocietyStorageKey(societyId, key),
      JSON.stringify(value)
    );
  } catch (err) {
    console.warn("Society storage write failed:", key, err);
  }
}

/**
 * Derives available flats for a user (supports single-flat and multi-unit owners/tenants).
 */
export function resolveUserFlats(currentUser) {
  if (!currentUser) return [];
  if (Array.isArray(currentUser.flats) && currentUser.flats.length > 0) {
    return currentUser.flats.map((f, idx) => ({
      flat_id: f.flat_id || f.id || idx + 1,
      wing_name: f.wing_name || currentUser.wing_name || "A",
      flat_number: f.flat_number || String(f.flat_id || f.id || "101"),
      occupancy_type: f.occupancy_type || currentUser.resident_type || "OWNER",
      society_id: f.society_id || currentUser.society_id || 1,
    }));
  }

  const primaryFlatId = currentUser.flat_id || currentUser.flatId || 1;
  return [
    {
      flat_id: primaryFlatId,
      wing_name: currentUser.wing_name || "A",
      flat_number: currentUser.flat_number || String(primaryFlatId),
      occupancy_type: currentUser.resident_type || "OWNER",
      society_id: currentUser.society_id || 1,
    },
  ];
}
