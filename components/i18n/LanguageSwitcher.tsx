"use client";

import { LANG_NAMES, LANG_SHORT, LANGS } from "@/lib/i18n/dictionary";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** Kevin (Q23): the header's EN | 繁 | 简 switch. */
export function LanguageSwitcher({ tone = "dark" }: { tone?: "light" | "dark" }) {
  const { lang, setLang } = useLanguage();
  const idle = tone === "light" ? "text-champagne/70 hover:text-ivory" : "text-neutral-500 hover:text-noir";
  const active = tone === "light" ? "text-ivory" : "text-noir";
  return (
    // data-no-translate: the switch keeps its own labels in every language.
    <div className="flex items-center gap-1.5" role="group" aria-label="Language" data-no-translate>
      {LANGS.map((l, i) => (
        <span key={l} className="flex items-center gap-1.5">
          {i > 0 ? <span className={tone === "light" ? "text-champagne/40" : "text-neutral-300"}>|</span> : null}
          <button
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            title={LANG_NAMES[l]}
            className={`label-caps transition-colors ${lang === l ? `${active} font-semibold` : idle}`}
          >
            {LANG_SHORT[l]}
          </button>
        </span>
      ))}
    </div>
  );
}
