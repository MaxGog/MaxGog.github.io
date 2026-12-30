import { fetchJSON } from "./data.js";

export async function initLocalization(root) {
  const dictionary = await fetchJSON(`${root}data/localization/en.json`);
  document.documentElement.lang = "en";
  const getValue = (object, path) => String(path || "").split(".").filter(Boolean)
    .reduce((value, key) => value?.[key], object);

  function refresh() {
    document.documentElement.lang = "en";
    const title = getValue(dictionary, document.documentElement.dataset.titleKey);
    if (typeof title === "string") document.title = title;
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const value = getValue(dictionary, element.dataset.i18n);
      if (typeof value !== "string") return;
      const textNode = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (textNode) textNode.nodeValue = value;
      else element.insertBefore(document.createTextNode(value), element.firstChild);
    });
    for (const [attribute, selector] of [["placeholder", "data-i18n-placeholder"], ["aria-label", "data-i18n-aria-label"], ["title", "data-i18n-title"]]) {
      document.querySelectorAll(`[${selector}]`).forEach((element) => {
        const value = getValue(dictionary, element.getAttribute(selector));
        if (typeof value === "string") element.setAttribute(attribute, value);
      });
    }
  }
  refresh();
  return { language: "en", dictionary, fallbackLocales: [], supportedLocales: ["en"], refresh };
}
