import en from "./en.json";
import hi from "./hi.json";
import gu from "./gu.json";

export const GUARD_LANGUAGES = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिं" },
  { code: "gu", label: "ગુ" },
];

const TRANSLATIONS = { en, hi, gu };

export function getGuardTranslation(langCode, key) {
  const dict = TRANSLATIONS[langCode] || TRANSLATIONS.en;
  return dict[key] || TRANSLATIONS.en[key] || key;
}
