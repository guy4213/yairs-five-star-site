/* Clove AI: Verified Performance filters on a marketer profile.
   The profile page carries TOTALS per platform and period (spend, clicks, conversions, conversion value) in
   <script type="application/json" id="mk-data">. Every rate shown is derived from those totals
   (total spend / total conversions, ...), never by averaging campaign rates. */
(function () {
  'use strict';
  var dataEl = document.getElementById('mk-data');
  var root = document.querySelector('[data-mk-root]');
  if (!dataEl || !root) return;
  var d;
  try { d = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var state = { period: '90d', platform: 'all' };
  var round = function (x) { return Math.round(x); };
  var n0 = function (x) { return round(x).toLocaleString('en-US'); };
  var ils = function (x) { return d.symbol + n0(x); };
  var x1 = function (x) { return (Math.round(x * 10) / 10).toFixed(1); };
  var pct = function (x) { return x1(x * 100) + '%'; };

  function aggregate(period, platform) {
    var keys = platform === 'all' ? Object.keys(d.platforms) : [platform];
    var a = { spend: 0, clicks: 0, conv: 0, revenue: 0, accounts: 0 };
    keys.forEach(function (k) {
      var p = d.platforms[k].periods[period];
      a.spend += p.spend; a.clicks += p.clicks; a.conv += p.conv; a.revenue += (p.revenue || 0);
      a.accounts += d.platforms[k].accounts;
    });
    return a;
  }

  function compute(a) {
    var cr = a.conv / a.clicks;
    if (d.kind === 'lead') {
      return { spend: ils(a.spend), cpl: ils(a.spend / a.conv), cr: pct(cr), leads: n0(a.conv), accounts: String(a.accounts) };
    }
    return { spend: ils(a.spend), cpa: ils(a.spend / a.conv), roas: x1(a.revenue / a.spend) + 'x', cr: pct(cr), purchases: n0(a.conv), accounts: String(a.accounts) };
  }

  function platformNames(platform) {
    var keys = platform === 'all' ? Object.keys(d.platforms) : [platform];
    return keys.map(function (k) { return d.platforms[k].name; }).join(' and ');
  }

  function render() {
    var values = compute(aggregate(state.period, state.platform));
    Object.keys(values).forEach(function (key) {
      var el = root.querySelector('[data-mk-metric="' + key + '"] [data-mk-value]');
      if (el) el.textContent = values[key];
    });
    var sub = root.querySelector('[data-mk-metric="accounts"] [data-mk-sub]');
    if (sub) {
      var keys = Object.keys(d.platforms);
      sub.textContent = state.platform === 'all' && keys.length > 1
        ? keys.map(function (k) { return d.platforms[k].name + ' ' + d.platforms[k].accounts; }).join(' · ')
        : platformNames(state.platform);
    }
    var per = d.periods[state.period];
    var note = root.querySelector('[data-mk-note="period"]');
    if (note) {
      note.textContent = 'Reporting period: ' + per.label + ' (' + per.from + ' - ' + per.to + '). Currency: ' +
        d.currency + ' (' + d.symbol + '). Platform: ' + platformNames(state.platform) + '.';
    }
    root.querySelectorAll('[data-mk-period]').forEach(function (el) {
      var on = el.getAttribute('data-mk-period') === state.period;
      el.classList.toggle('w--current', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    root.querySelectorAll('[data-mk-platform]').forEach(function (el) {
      var on = el.getAttribute('data-mk-platform') === state.platform;
      el.classList.toggle('w--current', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  root.addEventListener('click', function (event) {
    var el = event.target.closest && event.target.closest('[data-mk-period], [data-mk-platform]');
    if (!el) return;
    event.preventDefault();
    if (el.hasAttribute('data-mk-period')) state.period = el.getAttribute('data-mk-period');
    else state.platform = el.getAttribute('data-mk-platform');
    render();
  });
})();
