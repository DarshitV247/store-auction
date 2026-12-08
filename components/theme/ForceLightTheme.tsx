"use client";

import { useLayoutEffect } from "react";
import { THEME_KEY } from "@/components/theme/ThemeToggle";

/**
 * Sign-in, sign-up and the other account pages are always light, whatever theme the user picked
 * inside the app. The saved choice is reset to light as well, so every session starts in light
 * mode after logging in; the user can switch to dark again from the app.
 *
 * The root layout's theme script covers a full page load of these routes; this covers arriving
 * by client-side navigation (e.g. logging out from a dark dashboard), where that script never runs.
 */
export function ForceLightTheme() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.remove("dark");
    html.style.colorScheme = "light";
    try {
      localStorage.setItem(THEME_KEY, "light");
    } catch {
      // Storage blocked (private mode): the page is still light.
    }
  }, []);
  return null;
}
