(() => {
  const key = "phishguard-appearance";
  const valid = ["dark", "clean", "system"];
  let preference = "system";
  try {
    const stored = window.localStorage.getItem(key);
    if (valid.includes(stored)) preference = stored;
  } catch {
    // Keep the device default if local storage is unavailable.
  }

  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  const theme = preference === "system" ? prefersLight ? "clean" : "dark" : preference;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.dataset.theme = theme;
})();
