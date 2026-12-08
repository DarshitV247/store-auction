"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/session-context";
import { detectLang, LANGS, type Lang } from "@/lib/i18n/dictionary";
import { PageTranslator } from "@/lib/i18n/PageTranslator";

// Kevin (Q23): the site's language. The visitor's own choice (the EN | 繁 | 简 switch) wins, then
// the browser's language (zh-HK / zh-TW: Traditional, zh-CN: Simplified, else English). Signed-in
// users' choice is saved as their preferred_language, which their messages use too. The pages
// themselves are turned into Chinese by Google Translate (PageTranslator).

const STORAGE_KEY = "provenix:lang";

type LanguageContext = {
  lang: Lang;
  setLang: (lang: Lang) => void;
};

const Ctx = createContext<LanguageContext>({ lang: "en", setLang: () => {} });

function stored(): Lang | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v && (LANGS as string[]).includes(v) ? (v as Lang) : null;
  } catch {
    return null;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [lang, setLangState] = useState<Lang>("en");

  // After hydration (the server renders English): the saved choice, else the browser's language.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser state after hydration
    setLangState(stored() ?? detectLang(navigator.language));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : lang === "zh-HK" ? "zh-Hant-HK" : "zh-Hans-CN";
  }, [lang]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Private mode: the choice lasts for this visit.
      }
      if (accessToken) {
        void apiClient.put("/api/v1/me/language", { preferred_language: next }, { accessToken }).catch(() => {});
      }
    },
    [accessToken],
  );

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <PageTranslator lang={lang} />
    </Ctx.Provider>
  );
}

export function useLanguage(): LanguageContext {
  return useContext(Ctx);
}

