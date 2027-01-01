const STATUS_ORDER = ["released", "in-development", "prototype", "archived"];
const dictionary = () => window.siteLocalization?.dictionary || {};

function createTab(label, value, selected = false) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = "pivot-tab";
  node.dataset.pivotValue = value;
  node.setAttribute("role", "tab");
  node.setAttribute("aria-selected", String(selected));
  node.tabIndex = selected ? 0 : -1;
  node.textContent = label;
  return node;
}
function selectTab(container, value, focus = false) {
  container.querySelectorAll('[role="tab"]').forEach((node) => {
    const active = node.dataset.pivotValue === value;
    node.setAttribute("aria-selected", String(active));
    node.tabIndex = active ? 0 : -1;
    if (active && focus) node.focus();
  });
}
function wireTabEvents(container, onSelect) {
  container.addEventListener("click", (event) => {
    const selected = event.target.closest('[role="tab"]');
    if (!selected || !container.contains(selected)) return;
    selectTab(container, selected.dataset.pivotValue);
    onSelect(selected.dataset.pivotValue);
  });
  container.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
      (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    const target = tabs[next];
    selectTab(container, target.dataset.pivotValue, true);
    onSelect(target.dataset.pivotValue);
  });
}
function initStatusPivot(container, kind, signal) {
  const catalog = document.querySelector(`[data-catalog="${kind}"]`);
  let selectedValue = "all";
  const render = () => {
    const pivots = dictionary().pivots || {};
    const items = [createTab(pivots.all || "All", "all", selectedValue === "all")];
    STATUS_ORDER.forEach((status) => {
      const label = status === "in-development" ? (pivots.inDevelopment || "In development")
        : status === "prototype" ? (pivots.prototype || "Prototype")
          : status === "archived" ? (pivots.archived || "Archived")
            : (pivots.released || "Released");
      items.push(createTab(label, status, selectedValue === status));
    });
    container.replaceChildren(...items);
  };
  const apply = (value) => {
    selectedValue = value;
    selectTab(container, value);
    if (catalog) catalog.dataset.pivotFilter = value;
    document.dispatchEvent(new CustomEvent("catalogfilterchange", { detail: { kind } }));
  };
  wireTabEvents(container, apply);
  render();
  if (catalog) catalog.dataset.pivotFilter = selectedValue;
  document.addEventListener("languagechange", render, signal ? { signal } : undefined);
}
function initArtworkPivot(container, signal) {
  let selectedValue = "platforms";
  const applyPanelState = () => {
    document.querySelectorAll("[data-artwork-panel]").forEach((panel) => {
      const active = panel.dataset.artworkPanel === selectedValue;
      panel.hidden = !active;
      panel.setAttribute("aria-hidden", String(!active));
    });
  };
  const render = () => {
    const pivots = dictionary().pivots || {};
    container.replaceChildren(
      createTab(pivots.platforms || "Platforms", "platforms", selectedValue === "platforms"),
      createTab(pivots.examples || "Examples", "examples", selectedValue === "examples"),
      createTab(pivots.commissions || "Commissions", "commissions", selectedValue === "commissions")
    );
    applyPanelState();
  };
  const apply = (value) => {
    selectedValue = value;
    selectTab(container, value);
    applyPanelState();
  };
  wireTabEvents(container, apply);
  render();
  document.addEventListener("languagechange", render, signal ? { signal } : undefined);
}

function initProjectPivot(container, signal) {
  const catalog = document.querySelector('[data-catalog="projects"]');
  let selectedValue = "all";
  const render = () => {
    const pivots = dictionary().pivots || {};
    const labels = {
      all: pivots.allProjects || "All projects",
      "mobile-app": pivots.mobileApps || "Mobile apps",
      "web-app": pivots.webApps || "Web apps",
      utility: pivots.utilities || "Utilities",
      university: pivots.universityProjects || "University projects",
      game: pivots.games || "Games"
    };
    container.replaceChildren(...["all", "mobile-app", "web-app", "utility", "university", "game"].map((type) => createTab(labels[type], type, selectedValue === type)));
  };
  const apply = (value) => {
    selectedValue = value;
    selectTab(container, value);
    if (catalog) catalog.dataset.typeFilter = value;
    document.dispatchEvent(new CustomEvent("catalogfilterchange", { detail: { kind: "projects" } }));
  };
  wireTabEvents(container, apply);
  render();
  if (catalog) catalog.dataset.typeFilter = selectedValue;
  document.addEventListener("languagechange", render, signal ? { signal } : undefined);
}

export function initPivotControls({ signal } = {}) {
  document.querySelectorAll("[data-pivot]").forEach((container) => {
    const kind = container.dataset.pivot;
    if (kind === "artworks") initArtworkPivot(container, signal);
    else if (kind === "projects") initProjectPivot(container, signal);
    else if (kind === "apps" || kind === "games") initStatusPivot(container, kind, signal);
  });
}
