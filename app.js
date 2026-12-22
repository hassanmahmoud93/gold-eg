/* أسعار الذهب والدولار — تطبيق الويب */
(function () {
  'use strict';

  var GOLD_URL = 'https://api.gramaty.app/v1/latest.json';
  var USD_URL = 'https://getdaleelak.com/api/v1/feed.json';
  var CACHE_KEY = 'gold-eg:last:v1';
  var REFRESH_MS = 60 * 1000;

  var $ = function (id) { return document.getElementById(id); };

  var nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function money(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return nf.format(Math.round(n));
  }
  function money2(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return nf2.format(n);
  }

  function timeOf(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo'
      }).format(d);
    } catch (e) {
      return d.toTimeString().slice(0, 5);
    }
  }

  function dayOf(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var today = new Date();
    var same = d.toDateString() === today.toDateString();
    if (same) return 'النهاردة';
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        day: 'numeric', month: 'long', timeZone: 'Africa/Cairo'
      }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  }

  function getJSON(url, ms) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 9000);
    return fetch(url, {
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined,
      headers: { 'Accept': 'application/json' }
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeCache(state) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function pickGold(d) {
    if (!d || !d.prices) return null;
    var p = d.prices;
    return {
      k24: p['24'] || null,
      k22: p['22'] || null,
      k21: p['21'] || null,
      k18: p['18'] || null,
      k14: p['14'] || null,
      pound: p.gold_pound || null,
      session: d.session_21k || null,
      checkedAt: d.checked_at || null,
      dateCairo: d.date_cairo || null
    };
  }

  function pickUsd(d) {
    if (!d || !d.assets) return null;
    var a = null;
    for (var i = 0; i < d.assets.length; i++) {
      if (d.assets[i] && d.assets[i].id === 'USD-EGP') { a = d.assets[i]; break; }
    }
    if (!a) return null;
    var sell = a.directions && a.directions.sell && a.directions.sell.best;
    var buy = a.directions && a.directions.buy && a.directions.buy.best;
    return {
      buy: buy ? buy.value : null,
      buySrc: buy ? (buy.sellerAr || buy.seller || '') : '',
      sell: sell ? sell.value : null,
      sellSrc: sell ? (sell.sellerAr || sell.seller || '') : '',
      benchBuy: a.benchmark ? a.benchmark.buy : null,
      benchSell: a.benchmark ? a.benchmark.sell : null,
      observedAt: a.observedAt || d.generatedAt || null
    };
  }

  function setText(id, txt) {
    var el = $(id);
    if (el) el.textContent = txt;
  }

  function render(state, offline) {
    if (!state) return;
    var g = state.gold;
    var u = state.usd;

    if (g) {
      var k21 = g.k21 || {};
      setText('k21-buy', money(k21.buy));
      setText('k21-buy2', money(k21.buy));
      setText('k21-sell', money(k21.sell));

      var pairs = [['k24', g.k24], ['k22', g.k22], ['k18', g.k18], ['k14', g.k14]];
      pairs.forEach(function (p) {
        var v = p[1] || {};
        setText(p[0] + '-buy', money(v.buy));
        setText(p[0] + '-sell', money(v.sell));
      });

      if (g.pound) {
        setText('pound-buy', money(g.pound.buy));
        setText('pound-sell', money(g.pound.sell));
      }

      if (g.session && g.session.open && k21.buy) {
        setText('k21-open', money(g.session.open));
        setText('k21-high', money(g.session.high));
        setText('k21-low', money(g.session.low));
        var diff = k21.buy - g.session.open;
        var pct = (diff / g.session.open) * 100;
        var chip = $('change');
        if (chip) {
          chip.hidden = false;
          var up = diff >= 0;
          chip.className = 'change' + (up ? '' : ' down');
          chip.textContent = (up ? '▲ ' : '▼ ') + money(Math.abs(diff)) + ' ج.م (' +
            (up ? '+' : '-') + Math.abs(pct).toFixed(1) + '%)';
        }
      } else {
        setText('k21-open', '—');
        setText('k21-high', '—');
        setText('k21-low', '—');
      }
    }

    if (u) {
      setText('usd-buy', money2(u.sell));
      setText('usd-sell', money2(u.buy));
      setText('usd-buy-src', u.sellSrc || '');
      setText('usd-sell-src', u.buySrc || '');
      setText('usd-bench', money2(u.benchBuy) + ' / ' + money2(u.benchSell));
      setText('usd-date', u.observedAt ? ('آخر رصد ' + timeOf(u.observedAt)) : '');
    }

    var when = (g && g.checkedAt) || state.fetchedAt;
    var line = when ? ('آخر تحديث ' + dayOf(when) + ' ' + timeOf(when)) : '—';
    setText('updated-txt', offline ? (line + ' · بدون اتصال') : (line + ' · بيتحدّث لوحده'));
    setText('foot-time', line);

    var dot = $('live-dot');
    if (dot) dot.className = offline ? 'dot-off' : 'dot-on';

    var off = $('offline');
    if (off) {
      off.hidden = !offline;
      if (offline) {
        setText('offline-txt', 'مفيش نت — دي آخر أسعار محفوظة' + (when ? ' من ' + timeOf(when) : '') + '.');
      }
    }
  }

  var current = null;

  function load(isAuto) {
    var btn = $('refresh');
    if (btn && !isAuto) btn.classList.add('spin');

    var goldP = getJSON(GOLD_URL).then(function (d) { return { ok: true, data: pickGold(d) }; })
      .catch(function () { return { ok: false }; });
    var usdP = getJSON(USD_URL).then(function (d) { return { ok: true, data: pickUsd(d) }; })
      .catch(function () { return { ok: false }; });

    return Promise.all([goldP, usdP]).then(function (res) {
      var goldRes = res[0], usdRes = res[1];
      var prev = current || readCache() || {};
      var next = {
        gold: goldRes.ok && goldRes.data ? goldRes.data : prev.gold || null,
        usd: usdRes.ok && usdRes.data ? usdRes.data : prev.usd || null,
        fetchedAt: prev.fetchedAt || null
      };
      var anyFresh = (goldRes.ok && goldRes.data) || (usdRes.ok && usdRes.data);
      if (anyFresh) next.fetchedAt = new Date().toISOString();

      var offline = !anyFresh;
      current = next;
      if (anyFresh) writeCache(next);
      render(next, offline);

      if (btn) btn.classList.remove('spin');
      return next;
    });
  }

  /* التثبيت على الشاشة */
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvt = e;
    var b = $('install');
    if (b) b.hidden = false;
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.id === 'install' && installEvt) {
      installEvt.prompt();
      installEvt = null;
      t.hidden = true;
    }
    if (t && t.closest && t.closest('#refresh')) load(false);
  });

  /* أول رسم من الكاش عشان يفتح فورًا بدون نت */
  var cached = readCache();
  if (cached) render(cached, false);

  load(false);

  setInterval(function () {
    if (document.visibilityState === 'visible') load(true);
  }, REFRESH_MS);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') load(true);
  });

  window.addEventListener('online', function () { load(true); });

  /* خدمة العمل بدون اتصال */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
