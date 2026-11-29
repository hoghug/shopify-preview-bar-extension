// Content script — runs on all pages, only acts when the Shopify preview bar exists

// page.js runs in the MAIN world and dispatches theme info via custom event
let cachedThemeInfo = null;

document.addEventListener("__spb_theme_info__", (e) => {
  cachedThemeInfo = e.detail;
});

function requestThemeInfo() {
  document.dispatchEvent(new CustomEvent("__spb_request_theme_info__"));
}

function getPreviewBar() {
  return document.getElementById("PBarNextFrameWrapper");
}

function isBarHidden() {
  const bar = getPreviewBar();
  if (!bar) return false;
  return bar.style.display === "none";
}

function hideBar() {
  const bar = getPreviewBar();
  if (!bar) return false;
  bar.style.display = "none";
  document.documentElement.style.setProperty("--preview-bar-height", "0px");
  document.body.style.paddingBottom = "0px";
  return true;
}

function showBar() {
  const bar = getPreviewBar();
  if (!bar) return false;
  bar.style.display = "";
  document.body.style.paddingBottom = "";
  return true;
}

// Dev dashboard: hide the "End collaboration" button next to "Log in" on collaborator store details.
// Matches the destroy-collaboration handle or the button label, never the store-specific ID.
if (location.hostname === "dev.shopify.com") {
  // Store detail only, e.g. /dashboard/129450437/stores/8475984
  const STORE_DETAIL_PATH = /^\/dashboard\/\d+\/stores\/\d+\/?$/;
  const isStoreDetail = () => STORE_DETAIL_PATH.test(location.pathname);

  const END_COLLAB_SELECTOR = [
    '[aria-controls*="destroy-collaboration"]',
    '[data-altair-modal-command-id-value*="destroy-collaboration"]',
    '[data-component-name$="end-collaboration"]',
  ]
    .map((sel) => `html[data-spb-store-detail] ${sel}`)
    .join(",");

  const style = document.createElement("style");
  style.textContent = `${END_COLLAB_SELECTOR} { display: none !important; }
    tr[data-component-name="stores-index-row"] > td:last-child { text-align: right !important; justify-content: flex-end !important; }`;
  document.documentElement.appendChild(style);

  // Fallback if Shopify renames the attributes: match the label text
  const hideByText = () => {
    if (!isStoreDetail()) return;
    document.querySelectorAll("button:not([data-spb-hidden])").forEach((btn) => {
      if (btn.textContent.trim().toLowerCase() === "end collaboration") {
        btn.setAttribute("data-spb-hidden", "");
        btn.style.setProperty("display", "none", "important");
      }
    });
  };
  // Stores index: surface each row's "Log in" menu item as a button beside the "…" menu
  const addLoginButtons = () => {
    document.querySelectorAll('tr[data-component-name="stores-index-row"]').forEach((row) => {
      if (row.querySelector("[data-spb-login]")) return;
      // Dev stores link to /login, collaborator stores to /collaborator_login
      const item = row.querySelector(
        '.altair-action-menu__item[href$="/login"], .altair-action-menu__item[href$="/collaborator_login"]'
      );
      const actions = row.querySelector("[data-row-link-ignore]");
      if (!item || !actions) return;

      const btn = document.createElement("a");
      btn.setAttribute("data-spb-login", "");
      btn.className = "altair-button altair-button--secondary altair-button--micro";
      btn.href = item.getAttribute("href");
      btn.target = "_blank";
      btn.rel = "noopener";
      btn.style.marginRight = "6px";
      btn.innerHTML = '<span class="altair-button__content"><span class="altair-button__label">Log in</span></span>';
      actions.prepend(btn);

      // Table is layout:fixed with a 64px actions <col> — widen it to fit button + menu
      const col = row.closest("table")?.querySelector("colgroup col:last-child");
      const td = actions.closest("td");
      if (col && td) {
        const cs = getComputedStyle(td);
        const need = Math.ceil(actions.scrollWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight));
        if (need > (parseFloat(col.style.width) || 0)) col.style.width = need + "px";
      }
    });
  };

  const update = () => {
    // Turbo navigates without reloading, so re-check the path on every DOM change
    document.documentElement.toggleAttribute("data-spb-store-detail", isStoreDetail());
    hideByText();
    addLoginButtons();
  };
  update();
  new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true });
}

// Admin: keep the left navigation expanded. Shopify persists the collapsed state per store + user
// in localStorage ("user-scoped-storage:<shop>:<user>:admin-next-navigation-condensed") and
// mirrors it as data-nav-condensed on <html>.
if (location.hostname === "admin.shopify.com") {
  const CONDENSED_KEY = /:admin-next-navigation-condensed$/;

  // Returns true if any store had the collapsed state saved
  const clearSavedCondensed = () => {
    let changed = false;
    Object.keys(localStorage).forEach((key) => {
      if (CONDENSED_KEY.test(key) && localStorage.getItem(key) === "true") {
        localStorage.setItem(key, "false");
        changed = true;
      }
    });
    return changed;
  };

  const style = document.createElement("style");
  style.textContent = 'button[aria-label="Collapse navigation"] { display: none !important; }';
  document.documentElement.appendChild(style);

  // Only expand when the collapse was saved (user/shortcut), so we never fight
  // a collapse Shopify forces on narrow viewports
  const keepExpanded = () => {
    if (!document.documentElement.hasAttribute("data-nav-condensed")) return;
    if (!clearSavedCondensed()) return;
    document.querySelector('button[aria-label="Expand navigation"]')?.click();
  };
  keepExpanded();
  new MutationObserver(keepExpanded).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-nav-condensed"],
  });
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "getStatus") {
    // Re-request in case it wasn't ready on first load
    requestThemeInfo();
    // Small delay to let the injected script fire the event
    setTimeout(() => {
      const bar = getPreviewBar();
      sendResponse({
        hasBar: !!bar,
        hidden: isBarHidden(),
        themeName: cachedThemeInfo?.name || null,
        themeId: cachedThemeInfo?.id || null,
        themeRole: cachedThemeInfo?.role || null,
      });
    }, 50);
  } else if (message.action === "toggle") {
    if (isBarHidden()) {
      showBar();
      sendResponse({ hidden: false });
    } else {
      hideBar();
      sendResponse({ hidden: true });
    }
  } else if (message.action === "hide") {
    hideBar();
    sendResponse({ hidden: true });
  } else if (message.action === "show") {
    showBar();
    sendResponse({ hidden: false });
  }
  return true; // keep channel open for async
});
