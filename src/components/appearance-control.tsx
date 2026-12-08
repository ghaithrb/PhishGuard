"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type Appearance = "dark" | "clean" | "system";

const storageKey = "phishguard-appearance";
const changeEvent = "phishguard-appearance-change";
const modes: Appearance[] = ["system", "dark", "clean"];
const labels: Record<Appearance, string> = {
  dark: "Dark",
  clean: "Clean",
  system: "Auto",
};

function isAppearance(value: string | null): value is Appearance {
  return value === "dark" || value === "clean" || value === "system";
}

function readAppearance(): Appearance {
  try {
    const saved = window.localStorage.getItem(storageKey);
    return isAppearance(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

function syncDocument(appearance: Appearance) {
  const resolved = appearance === "system"
    ? window.matchMedia("(prefers-color-scheme: light)").matches ? "clean" : "dark"
    : appearance;
  document.documentElement.dataset.themePreference = appearance;
  document.documentElement.dataset.theme = resolved;
}

export function setAppearance(appearance: Appearance) {
  try {
    window.localStorage.setItem(storageKey, appearance);
  } catch {
    // Apply the selected theme for this page even when storage is unavailable.
  }
  syncDocument(appearance);
  window.dispatchEvent(new Event(changeEvent));
}

function subscribeAppearance(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const onSystemChange = () => {
    if (readAppearance() === "system") syncDocument("system");
    callback();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== storageKey) return;
    syncDocument(readAppearance());
    callback();
  };
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", onStorage);
  media.addEventListener("change", onSystemChange);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", onSystemChange);
  };
}

function getAppearanceSnapshot(): Appearance {
  return readAppearance();
}

function getServerSnapshot(): Appearance {
  return "system";
}

function useAppearance() {
  return useSyncExternalStore(subscribeAppearance, getAppearanceSnapshot, getServerSnapshot);
}

function getModeIcon(mode: Appearance) {
  if (mode === "dark") return Moon;
  if (mode === "clean") return Sun;
  return Monitor;
}

export function AppearanceSwitch({ className = "" }: { className?: string }) {
  const appearance = useAppearance();
  const index = modes.indexOf(appearance);
  const next = modes[(index + 1) % modes.length];
  const Icon = getModeIcon(appearance);

  return (
    <button
      className={`theme-switch${className ? ` ${className}` : ""}`}
      type="button"
      onClick={() => setAppearance(next)}
      aria-label={`Color theme: ${labels[appearance]}. Switch to ${labels[next]}.`}
      title={`Color theme: ${labels[appearance]} · click for ${labels[next]}`}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="theme-switch-label">{labels[appearance]}</span>
    </button>
  );
}

export function AppearanceOptions() {
  const appearance = useAppearance();
  return (
    <fieldset className="appearance-options appearance-theme-options">
      <legend>Color theme</legend>
      <label>
        <input type="radio" name="colorTheme" value="dark" checked={appearance === "dark"} onChange={() => setAppearance("dark")} />
        <span><b>Dark</b><small>Low-light interface</small></span>
      </label>
      <label>
        <input type="radio" name="colorTheme" value="clean" checked={appearance === "clean"} onChange={() => setAppearance("clean")} />
        <span><b>Clean</b><small>Light, high-clarity interface</small></span>
      </label>
      <label>
        <input type="radio" name="colorTheme" value="system" checked={appearance === "system"} onChange={() => setAppearance("system")} />
        <span><b>Use device setting</b><small>Follow your system appearance</small></span>
      </label>
    </fieldset>
  );
}
