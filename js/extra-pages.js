import { assetUrl, escapeHTML, localized } from "./components.js";
import { fetchJSON } from "./data.js";
import { createLiveTile } from "./live-tile.js";
import { renderArtworkTile } from "./artworks.js";

const currentLanguage = () => document.documentElement.lang === "ru" ? "ru" : "en";

export async function initFursonaPage(root = "./", { signal } = {}) {
  const grid = document.querySelector("[data-fursona-tiles]");
  const artworkGrid = document.querySelector("[data-fursona-artwork-tiles]");
  const stickerGrid = document.querySelector("[data-fursona-stickers]");

  if (!grid && !artworkGrid && !stickerGrid) return;

  try {
    const [liveTiles, artworkData, stickerData] = await Promise.all([
      grid ? fetchJSON(`${root}data/photos.json`, { signal }) : Promise.resolve({ images: [] }),
      artworkGrid ? fetchJSON(`${root}data/fursona-artworks.json`, { signal }) : Promise.resolve({ items: [] }),
      stickerGrid ? fetchJSON(`${root}data/fursona-stickers.json`, { signal }) : Promise.resolve({ items: [] })
    ]);
    if (signal?.aborted) return;

    if (grid) {
      const images = [...new Set((liveTiles.images || []).filter((item) => typeof item === "string" && item.trim()))];
      if (!images.length) {
        grid.innerHTML = '<p class="empty-state">No photos have been added yet.</p>';
      } else {
        const sizes = ["large", "large", "square", "square", "square", "square"];
        const tiles = sizes.map((size, index) => createLiveTile({
          images: [assetUrl(root, images[index % images.length]), assetUrl(root, images[(index + 1) % images.length])],
          alt: `Photo of the fursuit ${index + 1}`,
          size, interval: liveTiles.interval || 6500, root: "", signal
        }));
        grid.replaceChildren(...tiles);
      }
    }

    if (artworkGrid) {
      const items = (artworkData.items || []).filter((item) => item.image);
      if (!items.length) {
        artworkGrid.innerHTML = '<p class="empty-state">No artwork has been added to this gallery yet.</p>';
      } else {
        artworkGrid.classList.add("fursona-artwork-grid");
        artworkGrid.innerHTML = items.map((item) => renderArtworkTile(item, root, "en", { authorOnly: true })).join("");
        artworkGrid.querySelectorAll(".fursona-artwork-tile").forEach((tile) => {
          const image = tile.querySelector(".artwork-tile-image");
          if (!image) return;
          const updateFormat = () => {
            if (!image.naturalWidth || !image.naturalHeight) return;
            const ratio = image.naturalWidth / image.naturalHeight;
            tile.dataset.artworkFormat = ratio > 1.15 ? "landscape" : ratio < 0.85 ? "portrait" : "square";
            tile.style.setProperty("--artwork-ratio", `${image.naturalWidth} / ${image.naturalHeight}`);
          };
          tile.dataset.artworkFormat = "square";
          image.addEventListener("load", updateFormat, { once: true });
          if (image.complete) updateFormat();
        });
      }
    }

    if (stickerGrid) {
      const items = (stickerData.items || []).filter((item) => item.image);
      if (!items.length) {
        stickerGrid.innerHTML = '<p class="empty-state">No stickers have been added yet.</p>';
      } else {
        const renderStickers = () => {
          const language = currentLanguage();
          const fallbackLocales = window.siteLocalization?.fallbackLocales || ["en"];
          const dictionary = window.siteLocalization?.dictionary?.fursona || {};
          const section = stickerGrid.closest(".fursona-stickers-section");
          const titleElement = section?.querySelector("[data-i18n='fursona.stickersTitle']");
          const noteElement = section?.querySelector("[data-i18n='fursona.stickersLead']");
          if (titleElement) titleElement.textContent = localized(stickerData.title, language, dictionary.stickersTitle || "", fallbackLocales);
          if (noteElement) noteElement.textContent = localized(stickerData.description, language, dictionary.stickersLead || "", fallbackLocales);
          const packLinks = (stickerData.packs || []).map((pack) =>
            `<a href="${escapeHTML(pack.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(pack.label)} <span aria-hidden="true">↗</span></a>`
          ).join("");
          const artistLinks = (stickerData.artist?.links || []).map((link) =>
            `<a href="${escapeHTML(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link.label)} <span aria-hidden="true">↗</span></a>`
          ).join("");
          stickerGrid.innerHTML = `
            <div class="sticker-gallery">
              ${items.map((item) => {
                const name = localized(item.name, language, item.id, fallbackLocales);
                const description = localized(item.description, language, "", fallbackLocales);
                const imageUrl = assetUrl(root, item.image);
                const links = JSON.stringify([
                  ...(stickerData.packs || []),
                  ...(stickerData.artist?.links || [])
                ]);
                return `<button class="sticker-card" type="button" data-sticker-viewer
                  data-sticker-title="${escapeHTML(name)}"
                  data-sticker-description="${escapeHTML(description)}"
                  data-sticker-kicker="${escapeHTML(localized(stickerData.viewerKicker, language, "Sticker", fallbackLocales))}"
                  data-sticker-links="${escapeHTML(links)}"
                  aria-label="${escapeHTML(name)}">
                  <span class="sticker-card-stage"><img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(name)}" loading="lazy"></span>
                  <span class="sticker-card-copy"><strong>${escapeHTML(name)}</strong><small>${escapeHTML(description)}</small></span>
                  <span class="sticker-card-open" aria-hidden="true">↗</span>
                </button>`;
              }).join("")}
            </div>
            <aside class="sticker-credits" aria-label="${escapeHTML(dictionary.artist || "Artist")}">
              <div><p class="eyebrow">${escapeHTML(dictionary.artist || "Artist")}</p><h3>${escapeHTML(stickerData.artist?.name || "")}</h3></div>
              <nav class="sticker-credits-links" aria-label="${escapeHTML(dictionary.getStickerPack || "Get sticker pack")}">
                ${packLinks}${artistLinks}
              </nav>
            </aside>
          `;
        };
        renderStickers();
        document.addEventListener("languagechange", renderStickers, signal ? { signal } : undefined);
      }
    }
  } catch (error) {
    if (signal?.aborted) return;
    console.error("Fursona page galleries could not be loaded:", error);
    const message = "Unable to load fursona galleries.";
    if (grid) grid.innerHTML = `<div class="error-state">${message}</div>`;
    if (artworkGrid) artworkGrid.innerHTML = `<div class="error-state">${message}</div>`;
  }
}

function initials(name) {
  return String(name || "").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

export async function initCollaborationsPage(root = "./", { signal } = {}) {
  const grid = document.querySelector("[data-collaborations]");
  if (!grid) return;
  const search = document.querySelector("[data-collaboration-search]");
  const count = document.querySelector("[data-collaboration-count]");
  try {
    const data = await fetchJSON(`${root}data/collaborations.json`, { signal });
    if (signal?.aborted) return;
    const render = () => {
      const language = currentLanguage();
      const query = (search?.value || "").trim().toLocaleLowerCase();
      const items = [...(data.items || [])]
        .sort((a, b) => ({ partner: 0, friend: 1 }[a.relationship] ?? 2) - ({ partner: 0, friend: 1 }[b.relationship] ?? 2))
        .filter((person) => {
        const haystack = [person.name, localized(person.role, currentLanguage(), ""), ...(person.collaborations || []).map((item) => typeof item.title === "string" ? item.title : localized(item.title, currentLanguage(), ""))].join(" ").toLocaleLowerCase();
        return haystack.includes(query);
      });
      if (count) count.textContent = language === "ru"
        ? `${items.length} ${items.length === 1 ? "участник" : "участников"} · ${(data.items || []).reduce((n, p) => n + (p.collaborations || []).length, 0)} совместных публикаций`
        : `${items.length} collaborators · ${(data.items || []).reduce((n, p) => n + (p.collaborations || []).length, 0)} collaborative posts`;
      if (!items.length) {
        grid.innerHTML = `<p class="empty-state">${language === "ru" ? "Ничего не найдено." : "No collaborators found."}</p>`;
        return;
      }
      grid.innerHTML = items.map((person) => {
        const avatar = person.avatar
          ? `<img src="${escapeHTML(assetUrl(root, person.avatar))}" alt="" loading="lazy">`
          : `<span aria-hidden="true">${escapeHTML(initials(person.name))}</span>`;
        const collabs = (person.collaborations || []).map((collab) => {
          const links = (collab.links || []).map((link) =>
            `<a class="collaboration-link" href="${escapeHTML(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link.platform)} ↗</a>`
          ).join("");
          return `<div class="collaboration-entry">
            <div class="collaboration-entry-heading"><strong>${escapeHTML(localized(collab.title, language, language === "ru" ? "Совместная публикация" : "Collaborative post"))}</strong>${collab.date ? `<time datetime="${escapeHTML(collab.date)}">${escapeHTML(collab.date)}</time>` : ""}</div>
            <div class="collaboration-links">${links}</div>
          </div>`;
        }).join("");
        return `<article class="collaborator-card">
          <div class="collaborator-identity"><div class="collaborator-avatar">${avatar}</div><div><h2>${escapeHTML(person.name)}${person.relationship === "partner" ? ' <span class="relationship-mark partner" title="Partner" aria-label="Partner">♥</span>' : person.relationship === "friend" ? ' <span class="relationship-mark friend" title="Friend" aria-label="Friend">★</span>' : ""}</h2><span class="meta-chip">${escapeHTML(localized(person.type, language, language === "ru" ? "Коллаборация" : "Collaboration"))}</span></div></div>
          ${person.role ? `<p class="collaborator-role">${escapeHTML(localized(person.role, language, ""))}</p>` : ""}<div class="collaborator-projects">${collabs}</div>
        </article>`;
      }).join("");
    };
    render();
    search?.addEventListener("input", render, signal ? { signal } : undefined);
    document.addEventListener("languagechange", render, signal ? { signal } : undefined);
  } catch (error) {
    if (signal?.aborted) return;
    console.error("Collaborations could not be loaded:", error);
    grid.innerHTML = `<div class="error-state">${currentLanguage() === "ru" ? "Не удалось загрузить список коллабораций." : "Unable to load collaborations."}</div>`;
  }
}

export async function initOrdersPage(root = "./", { signal } = {}) {
  const grid = document.querySelector("[data-software-services]");
  if (!grid) return;
  try {
    const data = await fetchJSON(`${root}data/commissions.json`, { signal });
    if (signal?.aborted) return;
    const render = () => {
      const language = currentLanguage();
      const services = data.softwareServices || [];
      grid.innerHTML = services.map((service) => {
        const features = (service.features || []).map((feature) =>
          `<li>${escapeHTML(localized(feature, language, ""))}</li>`
        ).join("");
        return `<article class="software-service-card">
          <p class="eyebrow">"CUSTOM DEVELOPMENT"</p>
          <h3>${escapeHTML(localized(service.title, language, service.id))}</h3>
          <p>${escapeHTML(localized(service.description, language, ""))}</p>
          ${features ? `<ul>${features}</ul>` : ""}
          ${service.contactUrl ? `<a class="button button-primary" href="${escapeHTML(service.contactUrl)}">${language === "ru" ? "Обсудить проект" : "Discuss a project"} ↗</a>` : ""}
        </article>`;
      }).join("");
    };
    render();
    document.addEventListener("languagechange", render, signal ? { signal } : undefined);
  } catch (error) {
    if (signal?.aborted) return;
    console.error("Software service content could not be loaded:", error);
    grid.innerHTML = `<div class="error-state">${currentLanguage() === "ru" ? "Не удалось загрузить услуги разработки." : "Unable to load development services."}</div>`;
  }
}
