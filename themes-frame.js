// Runs inside the admin Themes iframe (online-store-web.shopifyapps.com).
// Shopify only shows a theme's version inside its "…" menu. The menu's contents are already
// in the DOM (hidden), so we read the "Version x.y.z" item and badge it next to the theme name.
(function () {
  // A <button> for custom themes, an <a> (to release notes) for Theme Store themes
  var VERSION_SELECTOR = '.Polaris-ActionList__Item[aria-label^="Version "]';
  // Library cards use a plain <h3>; the published theme card uses a web-component heading
  var HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6, s-internal-heading-display";

  // Walk up from the menu item to the card holding the theme's heading,
  // without crossing into a container that holds another theme's menu
  function findCard(el) {
    var node = el.closest("s-popover") || el;
    while (node && node !== document.body) {
      if (node.querySelectorAll(VERSION_SELECTOR).length > 1) return null;
      var heading = node.querySelector(HEADING_SELECTOR);
      if (heading) return { card: node, heading: heading };
      node = node.parentElement;
    }
    return null;
  }

  function placeBadge(heading, badge) {
    if (heading.localName === "s-internal-heading-display") {
      // Published card: end of the domain row, after the domain settings icon
      var row = heading.closest(".Polaris-InlineStack");
      if (row) return row.append(badge);
    }
    heading.after(badge);
  }

  function renderBadges() {
    document.querySelectorAll(VERSION_SELECTOR).forEach(function (item) {
      var version = item.getAttribute("aria-label").replace(/^Version\s+/, "").trim();
      if (!version) return;
      var found = findCard(item);
      if (!found) return;

      var badge = found.card.querySelector("[data-spb-version]");
      if (badge) {
        if (badge.textContent !== "v" + version) badge.textContent = "v" + version;
        return;
      }
      badge = document.createElement("span");
      badge.setAttribute("data-spb-version", "");
      badge.textContent = "v" + version;
      badge.style.cssText =
        "display:inline-block;padding:0 6px;border-radius:8px;" +
        "background:#e3e3e3;color:#303030;font-size:12px;line-height:20px;" +
        "font-weight:500;white-space:nowrap;";
      placeBadge(found.heading, badge);
    });
  }

  var pending = false;
  function scheduleBadges() {
    if (pending) return;
    pending = true;
    setTimeout(function () {
      pending = false;
      renderBadges();
    }, 150);
  }

  new MutationObserver(scheduleBadges).observe(document.body, { childList: true, subtree: true });
  scheduleBadges();
})();
