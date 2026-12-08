// Kevin (Q23): English, Traditional Chinese (Hong Kong, Taiwan) and Simplified Chinese (Mainland).
// The pages are written in English; Google Translate turns them into the other two
// (lib/i18n/PageTranslator).

export type Lang = "en" | "zh-HK" | "zh-CN";
export const LANGS: Lang[] = ["en", "zh-HK", "zh-CN"];
/** The header switch: EN | 繁 | 简. */
export const LANG_SHORT: Record<Lang, string> = { en: "EN", "zh-HK": "繁", "zh-CN": "简" };
export const LANG_NAMES: Record<Lang, string> = { en: "English", "zh-HK": "繁體中文", "zh-CN": "简体中文" };

/** Browser language -> ours: zh-HK / zh-TW / zh-Hant -> Traditional; other Chinese -> Simplified; else English. */
export function detectLang(navLang: string | null | undefined): Lang {
  const l = (navLang ?? "").toLowerCase();
  if (!l.startsWith("zh")) return "en";
  if (l.includes("hk") || l.includes("tw") || l.includes("mo") || l.includes("hant")) return "zh-HK";
  return "zh-CN";
}
