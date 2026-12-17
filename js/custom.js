/* Clove AI: category filters for the card lists (freelancers, blog posts).
   The site is a static export, so Webflow's CMS filtering (separate category pages) is not
   available; this filters the cards on the page instead.
   - A list:    data-filter-list="<name>" on the element that holds the cards.
   - A card:    data-category="<slug>" on each item of that list; several slugs separated by spaces
                (data-category="real-estate local-services") put the card under each of them.
   - A control: data-filter-for="<name>" data-filter="<slug>" ("" = show all).
   - A label:   data-filter-label="<name>" shows the chosen category (dropdown text).
   ?category=<slug> in the URL preselects a category (the home page category cards use it). */
(function () {
  'use strict';

  function byAttr(name, value) {
    return document.querySelectorAll('[' + name + '="' + value + '"]');
  }

  function setLabel(name, cat) {
    var label = document.querySelector('[data-filter-label="' + name + '"]');
    if (!label) return;
    if (!label.hasAttribute('data-default')) label.setAttribute('data-default', label.textContent.trim());
    var text = label.getAttribute('data-default');
    if (cat) {
      var link = document.querySelector('[data-filter-for="' + name + '"][data-filter="' + cat + '"]');
      if (link) text = link.textContent.trim();
    }
    var node = label.lastChild;
    if (node && node.nodeType === 3) node.nodeValue = text;
    else label.appendChild(document.createTextNode(text));
  }

  function applyFilter(name, cat) {
    var list = document.querySelector('[data-filter-list="' + name + '"]');
    if (!list) return false;
    cat = String(cat || '').toLowerCase().replace(/[^a-z0-9-]/g, ''); // slugs only (also comes from the URL)
    var items = list.querySelectorAll('[data-category]');
    var has = function (item) { return (' ' + item.getAttribute('data-category') + ' ').indexOf(' ' + cat + ' ') > -1; };
    if (cat && !Array.prototype.some.call(items, has)) cat = ''; // unknown category: show all
    items.forEach(function (item) {
      item.style.display = !cat || has(item) ? '' : 'none';
    });
    byAttr('data-filter-for', name).forEach(function (control) {
      var active = control.getAttribute('data-filter') === cat;
      control.classList.toggle('w--current', active);
      if (active) control.setAttribute('aria-current', 'true');
      else control.removeAttribute('aria-current');
    });
    setLabel(name, cat);
    // Webflow's scroll-in animations only re-check positions on scroll; nudge them so cards
    // that just moved into view fade in instead of staying invisible.
    window.dispatchEvent(new Event('scroll'));
    return true;
  }

  document.addEventListener('click', function (event) {
    var control = event.target.closest && event.target.closest('[data-filter-for]');
    if (!control) return;
    var name = control.getAttribute('data-filter-for');
    var cat = control.getAttribute('data-filter') || '';
    if (!applyFilter(name, cat)) return; // list not on this page: follow the link
    event.preventDefault();
    var dropdown = control.closest('.w-dropdown');
    if (dropdown && window.jQuery) window.jQuery(dropdown).trigger('w-close');
    if (window.history && history.replaceState && window.URL) {
      var url = new URL(window.location.href);
      if (cat) url.searchParams.set('category', cat);
      else url.searchParams.delete('category');
      history.replaceState(null, '', url.toString());
    }
  });

  var initial = new URLSearchParams(window.location.search).get('category');
  if (initial) {
    document.querySelectorAll('[data-filter-list]').forEach(function (list) {
      applyFilter(list.getAttribute('data-filter-list'), initial);
    });
  }
})();

/* Clove AI: hero headline shows the visitor's country ("Find Israel's top marketers ...").
   Markup: <span data-geo-country>Israel's</span> (the text inside is the default / no-JS version).
   Country source, in order:
   1. Cloudflare's same-origin /cdn-cgi/trace (loc=XX, from the visitor's connection; no permission prompt,
      no third-party request). Only exists when the site is served through Cloudflare.
   2. The country in the browser's language list (e.g. he-IL, en-GB). A bare "en" says nothing, so it is skipped.
   3. Otherwise the default in the HTML stays. */
(function () {
  'use strict';

  var nodes = document.querySelectorAll('[data-geo-country]');
  if (!nodes.length || typeof Intl === 'undefined' || !Intl.DisplayNames) return;

  var KEY = 'clove-country';
  // Countries whose English name takes "the": "the United States' top marketers".
  var WITH_THE = { US: 1, GB: 1, AE: 1, NL: 1, PH: 1, BS: 1, GM: 1, MV: 1, KM: 1, MH: 1, SB: 1, KY: 1, FO: 1 };
  var names;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return; }

  function validCode(code) {
    return typeof code === 'string' && /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1' && code !== 'ZZ';
  }

  function possessive(code) {
    var name;
    try { name = names.of(code); } catch (e) { return null; }
    if (!name || name === code || /unknown/i.test(name)) return null;
    var text = (WITH_THE[code] ? 'the ' : '') + name;
    return text + (/s$/.test(name) ? '\u2019' : '\u2019s');
  }

  function apply(code) {
    var text = validCode(code) && possessive(code);
    if (!text) return false;
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = text;
    return true;
  }

  function remember(code) {
    try { sessionStorage.setItem(KEY, code); } catch (e) {}
  }

  function fromLanguages() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < list.length; i++) {
      try {
        var region = new Intl.Locale(list[i]).region;
        if (validCode(region)) return region;
      } catch (e) {}
    }
    return null;
  }

  var cached = null;
  try { cached = sessionStorage.getItem(KEY); } catch (e) {}
  if (cached && apply(cached)) return;

  var done = false;
  function fallback() {
    if (done) return;
    done = true;
    var code = fromLanguages();
    if (code && apply(code)) remember(code);
  }

  if (!window.fetch) { fallback(); return; }
  var ctrl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctrl) ctrl.abort(); fallback(); }, 2500);
  fetch('/cdn-cgi/trace', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
    .then(function (r) { if (!r.ok) throw new Error('trace ' + r.status); return r.text(); })
    .then(function (body) {
      clearTimeout(timer);
      if (done) return;
      var m = /^loc=([A-Z0-9]{2})$/m.exec(body);
      if (m && validCode(m[1]) && apply(m[1])) { done = true; remember(m[1]); } else { fallback(); }
    })
    .catch(function () { clearTimeout(timer); fallback(); });
})();
