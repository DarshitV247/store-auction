"use client";

import { useEffect } from "react";

import { apiClient } from "@/lib/api/client";
import type { Lang } from "@/lib/i18n/dictionary";

// Kevin (Q23): the whole site in the chosen language, by Google Translate. When a visitor picks 繁
// or 简, the English on screen (text plus the placeholder / title / aria-label / alt attributes, on
// every page, dialog and toast, as React renders them) goes to /api/v1/i18n/translate, which asks
// Google once per text and keeps the answer; this browser keeps the answers too. Material icons
// and anything inside [data-no-translate] are left alone.

type Translator = {
  /** Google's answers, English -> the visitor's language. */
  known: Map<string, string>;
  /** Called with English that has no answer yet, to ask Google. */
  miss: (text: string) => void;
};

const ATTRS = ["placeholder", "title", "aria-label", "alt"] as const;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE", "SVG", "svg"]);

// The answers in this browser, so a page seen before needs no request.
const STORE_KEY = (lang: Lang) => `provenix:mt:${lang}`;
const STORE_MAX = 5000;

function loadKnown(lang: Lang): Map<string, string> {
  try {
    return new Map(Object.entries(JSON.parse(window.localStorage.getItem(STORE_KEY(lang)) ?? "{}") as Record<string, string>));
  } catch {
    return new Map();
  }
}

function saveKnown(lang: Lang, known: Map<string, string>) {
  try {
    // The newest answers are last in the map: keep those.
    window.localStorage.setItem(STORE_KEY(lang), JSON.stringify(Object.fromEntries([...known].slice(-STORE_MAX))));
  } catch {
    // Private mode or a full store: the answers last for this visit.
  }
}

/** Worth sending to Google: real English words, not a code, an address or already Chinese. */
function worthAsking(text: string): boolean {
  if (text.length > 5000 || /[㐀-鿿]/.test(text)) return false;
  if (!/[A-Za-z]{2,}/.test(text)) return false;
  if (/^\S+@\S+\.\S+$/.test(text) || /^(https?:\/\/|www\.)/i.test(text)) return false;
  // HKD, USD, EN, LOT 12, an avatar's initials: codes and labels that stay as they are.
  return !/^[A-Z0-9][A-Z0-9 .\-&/#]{0,7}$/.test(text);
}

function lookup(t: Translator, raw: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw)!;
  const core = m[2].replace(/\s+/g, " ");
  if (!worthAsking(core)) return raw;
  const out = t.known.get(core);
  if (out === undefined) {
    t.miss(core);
    return raw;
  }
  return m[1] + out + m[3];
}

/** Only a button's value is its label; other inputs' values are what the visitor typed. */
const isButton = (el: Element) => el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.getAttribute("type") ?? "");

// Material Symbols draw an icon from its English name ("search", "gavel"): never translate those.
const isIcon = (e: Element) => e.classList.contains("material-symbols-outlined") || e.classList.contains("material-icons");

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || isIcon(e) || e.hasAttribute("data-no-translate") || (e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

// What each node said in English, and what we last wrote to it (so our own writes are not
// mistaken for new English from React).
const englishText = new WeakMap<Text, string>();
const wroteText = new WeakMap<Text, string>();
const englishAttr = new WeakMap<Element, Record<string, string>>();
const wroteAttr = new WeakMap<Element, Record<string, string>>();

function doText(t: Translator, node: Text) {
  const now = node.nodeValue ?? "";
  if (wroteText.get(node) === now) return;
  if (skipped(node.parentElement)) return;
  englishText.set(node, now);
  const to = lookup(t, now);
  if (to !== now) {
    wroteText.set(node, to);
    node.nodeValue = to;
  } else wroteText.delete(node);
}

function doAttr(t: Translator, el: Element, name: string) {
  const now = el.getAttribute(name);
  if (now == null) return;
  const wrote = wroteAttr.get(el) ?? {};
  if (wrote[name] === now) return;
  if (skipped(el)) return;
  const english = englishAttr.get(el) ?? {};
  english[name] = now;
  englishAttr.set(el, english);
  const to = lookup(t, now);
  if (to !== now) {
    wrote[name] = to;
    wroteAttr.set(el, wrote);
    el.setAttribute(name, to);
  }
}

function doTree(t: Translator, root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(t, root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE && skipped(root as Element)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) =>
      n.nodeType === Node.ELEMENT_NODE && (SKIP_TAGS.has((n as Element).tagName) || isIcon(n as Element) || (n as Element).hasAttribute("data-no-translate"))
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let n: Node | null = root.nodeType === Node.ELEMENT_NODE ? root : walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) doText(t, n as Text);
    else {
      const el = n as Element;
      for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(t, el, a);
      if (isButton(el)) doAttr(t, el, "value");
    }
  }
}

/** Back to English: every node we changed gets its English text again. */
function restore(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n as Text;
      const english = englishText.get(t);
      if (english !== undefined && wroteText.get(t) === t.nodeValue) t.nodeValue = english;
      wroteText.delete(t);
    } else {
      const el = n as Element;
      const english = englishAttr.get(el);
      const wrote = wroteAttr.get(el);
      if (english && wrote) for (const [a, v] of Object.entries(wrote)) if (el.getAttribute(a) === v) el.setAttribute(a, english[a]);
      wroteAttr.delete(el);
    }
  }
}

export function PageTranslator({ lang }: { lang: Lang }) {
  useEffect(() => {
    if (lang === "en") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const root = document.documentElement;
    const t: Translator = { known: loadKnown(lang), miss: () => {} };

    // English with no answer yet, sent to Google in batches a moment after it appears.
    const asked = new Set<string>();
    // A clock or counter makes new text every second: at most 30 versions of one sentence shape.
    const shapes = new Map<string, number>();
    const pending: string[] = [];
    const flush = async () => {
      const batch: string[] = [];
      let chars = 0;
      while (pending.length && batch.length < 100 && chars + pending[0].length <= 18_000) {
        chars += pending[0].length;
        batch.push(pending.shift()!);
      }
      if (pending.length) timer = setTimeout(() => void flush(), 50);
      if (!batch.length) return;
      try {
        const res = await apiClient.post<{ translations: Record<string, string>; enabled: boolean }>("/api/v1/i18n/translate", { lang, texts: batch });
        if (cancelled) return;
        // No Google key on the server: stop asking for this visit.
        if (!res.enabled) t.miss = () => {};
        const got = Object.entries(res.translations);
        if (!got.length) return;
        for (const [en, zh] of got) t.known.set(en, zh);
        saveKnown(lang, t.known);
        doTree(t, root);
      } catch {
        // The month's cap, rate limit, offline: that text stays English.
      }
    };
    t.miss = (text) => {
      if (asked.has(text)) return;
      const shape = text.replace(/\d+/g, "#");
      const seen = shapes.get(shape) ?? 0;
      if (seen >= 30) return;
      shapes.set(shape, seen + 1);
      asked.add(text);
      pending.push(text);
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), 300);
    };

    doTree(t, root);
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") doText(t, r.target as Text);
        else if (r.type === "attributes") {
          const el = r.target as Element;
          if (r.attributeName !== "value" || isButton(el)) doAttr(t, el, r.attributeName!);
        } else r.addedNodes.forEach((n) => doTree(t, n));
      }
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS, "value"] });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer.disconnect();
      restore(root);
    };
  }, [lang]);
  return null;
}
