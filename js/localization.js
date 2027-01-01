import { fetchJSON } from "./data.js";

export async function initLocalization(root) {
  const registry = await fetchJSON(`${root}data/localization/locales.json`);
  const supportedLocales = Array.isArray(registry.supportedLocales) ? registry.supportedLocales : ["en"];
  const fallbackLocales = registry.fallbackLocales || {};
  const dictionaries = {};
  await Promise.all(supportedLocales.map(async (locale) => {
    dictionaries[locale] = await fetchJSON(`${root}data/localization/${locale}.json`);
  }));

  const storageKey = "maxupshur-locale";
  const queryLocale = new URL(location.href).searchParams.get("lang");
  let storedLocale = "";
  try { storedLocale = localStorage.getItem(storageKey) || ""; } catch { /* Storage may be unavailable. */ }
  let language = supportedLocales.includes(queryLocale) ? queryLocale
    : supportedLocales.includes(storedLocale) ? storedLocale
      : supportedLocales.includes(registry.defaultLocale) ? registry.defaultLocale : supportedLocales[0];

  const getValue = (object, path) => String(path || "").split(".").filter(Boolean)
    .reduce((value, key) => value?.[key], object);
  const resolveValue = (path) => {
    const candidates = [language, ...(fallbackLocales[language] || []), registry.defaultLocale];
    for (const locale of [...new Set(candidates)]) {
      const value = getValue(dictionaries[locale], path);
      if (typeof value === "string") return value;
    }
  };

  function refresh() {
    document.documentElement.lang = language;
    const title = resolveValue(document.documentElement.dataset.titleKey);
    if (typeof title === "string") document.title = title;
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const value = resolveValue(element.dataset.i18n);
      if (typeof value !== "string") return;
      const textNode = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (textNode) textNode.nodeValue = value;
      else element.insertBefore(document.createTextNode(value), element.firstChild);
    });
    for (const [attribute, selector] of [["placeholder", "data-i18n-placeholder"], ["aria-label", "data-i18n-aria-label"], ["title", "data-i18n-title"]]) {
      document.querySelectorAll(`[${selector}]`).forEach((element) => {
        const path = element.getAttribute(selector);
        const value = resolveValue(path);
        if (typeof value === "string") element.setAttribute(attribute, value);
      });
    }
    document.querySelectorAll("[data-locale]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.locale === language));
    });
    document.documentElement.dataset.supportedLocales = supportedLocales.join(",");
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { language, dictionary: dictionaries[language] } }));
  }

  async function setLocale(nextLocale) {
    if (!supportedLocales.includes(nextLocale) || nextLocale === language) return;
    language = nextLocale;
    try { localStorage.setItem(storageKey, language); } catch { /* Storage may be unavailable. */ }
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    history.replaceState(history.state, "", url);
    refresh();
  }

  document.querySelectorAll("[data-locale]").forEach((button) => {
    button.addEventListener("click", () => setLocale(button.dataset.locale));
  });

  refresh();
  return {
    get language() { return language; },
    get dictionary() { return dictionaries[language]; },
    fallbackLocales: fallbackLocales[language] || [],
    supportedLocales,
    setLocale,
    refresh
  };
}
