(function () {
  /* VHM — Send to stream overlay.
     Reads stock rows from the Vrich page exactly like "Send stock",
     then lets staff put one code into a stream slot (Shirt / Pants / In hand / In hand 2),
     clear a slot, or refresh every slot whose code is on this page. */
  var API = 'https://firestore.googleapis.com/v1/projects/vhm-catalog/databases/(default)/documents/kv/';
  var AK = '?key=AIzaSyDDQp5_gvuRdX0flKQ3gm3zXJM_SXWUJSE';
  var SLOTS = [
    { id: 'shirt', km: 'អាវលើខ្លួន', en: 'Shirt' },
    { id: 'pants', km: 'ខោលើខ្លួន', en: 'Pants' },
    { id: 'hand', km: 'លើដៃ', en: 'In hand' },
    { id: 'hand2', km: 'លើដៃ ២', en: 'In hand 2' }
  ];
  var old = document.getElementById('vhm-ov-panel');
  if (old) old.remove();

  function toast(m, c) {
    var n = document.createElement('div');
    n.textContent = m;
    n.style.cssText = 'position:fixed;top:16px;left:0;right:0;margin:0 auto;width:fit-content;max-width:90vw;background:' + (c || '#1D9E75') + ';color:#fff;padding:10px 18px;border-radius:8px;font-size:15px;z-index:1000000;font-family:sans-serif';
    document.body.appendChild(n);
    setTimeout(function () { n.remove(); }, 3000);
  }


  /* ---------- 📣 Auto thank-you: starts once per Vrich tab, runs until the tab closes or ⏹ ----------
     Every 20 s: reads which codes are on stream, asks Vrich (the same request the Sale page makes)
     for the orders of those products only, and sends NEW orders (short Facebook name + code/colour/size)
     to kv/live_overlay_thanks. Orders that existed before it started are never thanked.
     Read only in Vrich. Turned on/off for the stream from the host screen (settings.pops). */

  /* One Vrich row → base code, colour, size.
     Shirts: "E100 អាវ ខ្មៅ 2XL" → E100 / ខ្មៅ / 2XL.
     Pants listed one size per code: "AW32 ខោ" → AW / (no colour) / 32, so AW32 + AW34 become one card "AW" with sizes 32 34. */
  var TYPEW = /^(អាវ|ខោ|ឈុត|ស្បែកជើង|មួក|ខ្សែក្រវ៉ាត់|ខ្សែ|វ៉ែនតា|ម៉ាស់|កាបូប|ស្រោម)/;
  var SIZEW = /^(XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|F|FREE|FS|OS|\d{2,3}(\.\d)?(CM)?)$/i;
  function splitRow(code, tokens) {
    code = String(code || '').trim().toUpperCase();
    tokens = (tokens || []).slice(); var tokens0 = tokens.slice();
    var z = '';
    if (tokens.length && SIZEW.test(tokens[tokens.length - 1])) z = tokens.pop().toUpperCase().replace(/(\d)CM$/, '$1');
    var pants = tokens.some(function (t) { return /^ខោ/.test(t); });
    var cut = !z && code.match(/^([A-Z][A-Z0-9-]*?[A-Z])(2[4-9]|3\d|4[0-6])$/);
    var notPants = tokens.some(function (t) { return TYPEW.test(t) && !/^ខោ/.test(t); }); /* shirts, belts, glasses…: never cut the code */
    if (cut && !notPants && (pants || cut[1].replace(/[^A-Z]/g, '').length >= 2)) { code = cut[1]; z = cut[2]; }
    if (tokens.length > 1) tokens.shift();            /* first word is the type, as Send stock reads it */
    var c = tokens.filter(function (t) { return !TYPEW.test(t); }).join(' ');
    var type = (tokens0.filter(function (t) { return TYPEW.test(t); })[0]) || '';
    return { code: code, c: c, z: z || '—', type: type };
  }

  startThanks();
  function startThanks() {
    if (window.__vhmThanks && window.__vhmThanks.alive) return;
    var W = window.__vhmThanks = { alive: true, sent: 0, seen: {}, primed: {}, counts: {}, lastFetch: {}, recent: [] };
    var badge = document.createElement('div');
    badge.id = 'vhm-thanks-badge';
    badge.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:999998;background:#151816;color:#fff;font:600 13px system-ui,sans-serif;padding:7px 8px 7px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.3);display:flex;gap:8px;align-items:center';
    document.body.appendChild(badge);
    function paint(state) {
      badge.innerHTML = '';
      var t = document.createElement('span'); t.textContent = '📣 Auto thank-you · ' + state + ' · ' + W.sent + ' sent';
      var x = document.createElement('button'); x.type = 'button'; x.textContent = '⏹'; x.title = 'Stop auto thank-you in this tab';
      x.style.cssText = 'background:#3A2424;border:0;border-radius:999px;color:#fff;cursor:pointer;font-size:12px;padding:3px 7px';
      x.onclick = function () { W.alive = false; clearInterval(W.timer); badge.remove(); };
      badge.appendChild(t); badge.appendChild(x);
    }
    function jget(k) {
      return fetch(API + k + AK).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        try { var v = j && j.fields && j.fields.data && j.fields.data.stringValue; return v ? JSON.parse(v) : null; } catch (e) { return null; }
      }).catch(function () { return null; });
    }
    function shortName(n) {
      var p = String(n || '').trim().split(/\s+/).filter(Boolean);
      if (!p.length) return '';
      return p.length > 1 ? p[0] + ' ' + p[1].charAt(0) + '.' : p[0];
    }
    function parseDesc(code, desc) { return splitRow(code, String(desc || '').trim().split(/\s+/).filter(Boolean)); }
    function products() {
      var out = [], $ = window.jQuery;
      document.querySelectorAll('.monitor-item:not(.dummy)').forEach(function (li) {
        var id = li.getAttribute('data-id');
        var code = ($ && $(li).data('code')) || li.getAttribute('data-code');
        var desc = ($ && $(li).data('description')) || li.getAttribute('data-description');
        var cnt = $ ? $(li).data('details_count') : null;
        if (cnt == null) cnt = li.getAttribute('data-details_count');
        if (id && code) { var sr = parseDesc(code, desc); out.push({ id: id, code: sr.code, c: sr.c, z: sr.z, cnt: String(cnt) }); }
      });
      return out;
    }
    function tick() {
      if (!W.alive) return;
      jget('live_overlay_settings').then(function (st) {
        if (st && st.pops === false) { paint('off (host screen)'); return; }
        return Promise.all(SLOTS.map(function (s) { return jget('live_overlay_' + s.id); })).then(function (slots) {
          var codes = {};
          slots.forEach(function (d) { if (d && d.code) codes[String(d.code).toUpperCase()] = 1; });
          if (!Object.keys(codes).length) { paint('waiting for a code on stream'); return; }
          var now = Date.now();
          var due = products().filter(function (it) {
            return codes[it.code] && (!W.primed[it.id] || W.counts[it.id] !== it.cnt || now - (W.lastFetch[it.id] || 0) > 60000);
          });
          return Promise.all(due.map(function (it) {
            return fetch('/order/getProduct/' + it.id, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
              W.lastFetch[it.id] = now; W.counts[it.id] = it.cnt;
              if (!data || !data.details) return [];
              var dc = { c: it.c, z: it.z }, fresh = [], first = !W.primed[it.id];
              data.details.forEach(function (d) {
                var key = String(d.id || d.order_id);
                if (W.seen[key]) return;
                W.seen[key] = 1;
                if (first) return;                       /* already there before we started watching */
                if (d.status === 'S' || !d.facebook_name) return;  /* waiting-list entries are not orders */
                fresh.push({ id: key, name: String(d.facebook_name).trim(), comment: String(d.comment || '').replace(/\s+/g, ' ').trim().slice(0, 60), code: it.code, c: dc.c, z: dc.z, at: new Date().toISOString() });
              });
              W.primed[it.id] = true;
              return fresh;
            }).catch(function () { return []; });
          })).then(function (groups) {
            var fresh = [].concat.apply([], groups);
            paint('on');
            if (!fresh.length) return;
            W.recent = W.recent.concat(fresh).slice(-12);
            return put('thanks', { items: W.recent, at: new Date().toISOString() }).then(function () { W.sent += fresh.length; paint('on'); });
          });
        });
      }).catch(function () { paint('connection problem — retrying'); });
    }
    paint('starting');
    tick();
    W.timer = setInterval(tick, 20000);
  }

  /* 1. Collect rows — same selectors as Send stock */
  var lines = [];
  document.querySelectorAll('.monitor-item:not(.dummy)').forEach(function (li) {
    if (li.style.display === 'none' || li.getAttribute('hide') === '1') return;
    var code = li.querySelector('.code'), price = li.querySelector('.price'), qty = li.querySelector('.quantity'), remain = li.querySelector('.remain');
    if (!code || !remain) return;
    lines.push([code.innerText, price ? price.innerText : '', qty ? qty.innerText : '', remain.innerText].join(' ').replace(/\s+/g, ' ').trim());
  });
  if (!lines.length) {
    document.querySelectorAll('tr').forEach(function (r) {
      var t = r.innerText.trim();
      if (/\d+\s*\/\s*\d+/.test(t)) lines.push(t.replace(/\s+/g, ' ').trim());
    });
  }
  if (!lines.length) { toast('រកមិនឃើញស្តុក (0 rows) - open the Monitor or Sale list first', '#E24B4A'); return; }

  /* 2. Parse — same record rule as VH MEN Quick Reply's stock parser */
  var raw = lines.join('\n');
  var re = /([\s\S]+?)\s*(\d+(?:\.\d+)?)\s+(\d+)\s+(\d+)\s*\/\s*(\d+)/g, m;
  var codes = {}, order = [];
  while ((m = re.exec(raw)) !== null) {
    var ls = m[1].split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var line = (ls.length ? ls[ls.length - 1] : '').replace(/^\*+\s*/, '').replace(/!/g, '').trim();
    if (!line) continue;
    var parts = line.split(/\s+/), rawCode = parts.shift();
    if (!rawCode) continue;
    var row = splitRow(rawCode, parts), code = row.code, size = row.z, color = row.c;
    if (!codes[code]) { codes[code] = { code: code, price: m[2], type: row.type, colors: [] }; order.push(code); }
    var e = codes[code], col = null;
    for (var i = 0; i < e.colors.length; i++) if (e.colors[i].c === color) col = e.colors[i];
    if (!col) { col = { c: color, sizes: [] }; e.colors.push(col); }
    col.sizes.push({ z: size || '—', remain: parseInt(m[5], 10) });
  }
  if (!order.length) { toast('អានស្តុកមិនបាន - no stock rows recognised', '#E24B4A'); return; }

  /* Vrich's own picture number for each code, from the product rows on this page (never guessed).
     One code has many rows (colour × size): the picture most in-stock rows use wins. */
  function picId(v) { return /^\d{1,12}$/.test(String(v == null ? '' : v)) && Number(v) > 1 ? String(v) : ''; }
  function rowPic(li) {
    var p = null, $ = window.jQuery;
    try { p = window.productHash && window.productHash.get(li.id); } catch (x) { p = null; }
    if (!p && $) p = $(li).data('product');
    return p ? picId(p.stock_image_id || p.image_id) : '';
  }
  (function () {
    var votes = {};
    document.querySelectorAll('.monitor-item:not(.dummy)').forEach(function (li) {
      if (li.style.display === 'none' || li.getAttribute('hide') === '1') return;
      var c = li.querySelector('.code'), r = li.querySelector('.remain'), id = rowPic(li); if (!c || !r || !id) return;
      var parts = c.innerText.replace(/\s+/g, ' ').trim().replace(/^\*+\s*/, '').replace(/!/g, '').trim().split(' '), code = splitRow(parts.shift(), parts).code;
      var v = votes[code] = votes[code] || {}, left = parseInt(String(r.innerText).replace(/,/g, '').split('/')[1], 10);
      v[id] = (v[id] || 0) + (left > 0 ? 1000 : 1);
    });
    Object.keys(votes).forEach(function (code) { if (codes[code]) codes[code].img = Object.keys(votes[code]).sort(function (a, b) { return votes[code][b] - votes[code][a]; })[0]; });
  })();
  var noPic = {};   /* codes whose picture staff chose not to use */
  function keepPic(next, old) { if (old) { if (!next.img && old.img) next.img = old.img; if (old.noImg) next.noImg = true; } return next; }

  /* Every code sent to a stream slot is also noted in kv/live_overlay_shown (code → first/last/n),
     so Live Log's End live can include it in the live record that VHM Inventory reads. */
  function recordShown(code) {
    var url = API + 'live_overlay_shown' + AK;
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      var f = j && j.fields && j.fields.codes && j.fields.codes.mapValue && j.fields.codes.mapValue.fields;
      var cur = f && f[code] && f[code].mapValue && f[code].mapValue.fields;
      var now = new Date().toISOString();
      var first = cur && cur.first && cur.first.stringValue ? cur.first.stringValue : now;
      var n = cur && cur.n ? Number(cur.n.integerValue || 0) : 0;
      var body = { fields: { codes: { mapValue: { fields: {} } } } };
      body.fields.codes.mapValue.fields[code] = { mapValue: { fields: { first: { stringValue: first }, last: { stringValue: now }, n: { integerValue: String(n + 1) } } } };
      var mask = 'updateMask.fieldPaths=' + encodeURIComponent('codes.`' + code.replace(/`/g, '') + '`');
      return fetch(url + '&' + mask, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }).catch(function () { /* the stream still updates; only the Inventory list misses this one */ });
  }
  function put(slot, payload) {
    return fetch(API + 'live_overlay_' + slot + AK, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { data: { stringValue: payload ? JSON.stringify(payload) : '' }, updatedAt: { timestampValue: new Date().toISOString() } } })
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
  }
  function getSlot(slot) {
    return fetch(API + 'live_overlay_' + slot + AK).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      try { var s = j && j.fields && j.fields.data && j.fields.data.stringValue; return s ? JSON.parse(s) : null; } catch (x) { return null; }
    }).catch(function () { return null; });
  }
  function payloadFor(code) { var e = codes[code], p = { code: e.code, price: e.price, type: e.type || '', colors: e.colors, at: new Date().toISOString() }; if (e.img) p.img = e.img; return p; }
  /* Live Log entry check (read only) */
  function dec(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = dec(f[k]); return o; }
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
    return null;
  }
  var ORD = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
  function skey(s) { var i = ORD.indexOf(s); if (i >= 0) return i; var n = parseFloat(s); return isNaN(n) ? 999 : 100 + n; }
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function checkWeights(e) {
    var key = 'live_log:' + e.code.trim().toUpperCase().replace(/\//g, '-');
    return fetch(API + encodeURIComponent(key) + AK).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var d = j && j.fields && j.fields.data ? dec(j.fields.data) : null;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { d = null; } }
      if (!d) return { bad: true, html: '⚠ <b>' + esc(e.code) + '</b> is not in Live Log yet — no price, fit or weights on stream. Add it in Live Log.' };
      var w = d.weights || {}, issues = [];
      var inStock = {};
      e.colors.forEach(function (c) { c.sizes.forEach(function (z) { if (z.remain > 0) inStock[z.z] = 1; }); });
      var sizes = Object.keys(inStock).sort(function (a, b) { return skey(a) - skey(b); });
      var missing = sizes.filter(function (s) { return !String(w[s] || '').trim(); });
      if (missing.length) issues.push('No weight for <b>' + esc(missing.join(', ')) + '</b>');
      var prev = null;
      Object.keys(w).sort(function (a, b) { return skey(a) - skey(b); }).forEach(function (s) {
        var v = String(w[s] || '').trim(); if (!v) return;
        var m2 = v.match(/(\d+(?:\.\d+)?)\s*(?:kg)?\s*[-–~]\s*(\d+(?:\.\d+)?)/i);
        if (!m2) { issues.push(esc(s) + ': "' + esc(v) + '" is not a range like 60-70'); return; }
        var a = parseFloat(m2[1]), b2 = parseFloat(m2[2]);
        if (a >= b2) issues.push(esc(s) + ': ' + esc(v) + ' is backwards');
        if (prev && v.replace(/\s|kg/gi, '') === prev.v.replace(/\s|kg/gi, '')) issues.push(esc(s) + ' has the same range as ' + esc(prev.s) + ' (' + esc(v) + ')');
        else if (prev && a < prev.a) issues.push(esc(s) + ' (' + esc(v) + ') starts lower than ' + esc(prev.s) + ' (' + esc(prev.v) + ')');
        prev = { s: s, v: v, a: a };
      });
      if (!issues.length) return { bad: false, html: '✓ Weights OK' + (d.fit ? ' · ' + esc(d.fit) : ' · no fit set') };
      return { bad: true, html: '⚠ Check weights in Live Log:<br>' + issues.join('<br>') };
    }).catch(function () { return { bad: true, html: '⚠ Could not read Live Log — check the connection' }; });
  }
  var DEF = { textSize: 20, minText: 12, width: 2, mode: 'cards', pops: true, style: 'solid' };
  function getSettings() { return getSlot('settings').then(function (d) { var o = {}; for (var k in DEF) o[k] = d && d[k] != null ? d[k] : DEF[k]; return o; }); }
  function setSettings(o) { return put('settings', o); }

  /* 3. Panel */
  var picked = order.length === 1 ? order[0] : null;
  var P = document.createElement('div');
  P.id = 'vhm-ov-panel';
  P.style.cssText = 'position:fixed;top:12px;right:12px;width:300px;max-height:86vh;overflow:auto;background:#151816;color:#fff;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);z-index:999999;font:14px/1.4 system-ui,sans-serif;padding:12px';
  document.body.appendChild(P);

  function btn(label, bg, fn, fg) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.style.cssText = 'display:block;width:100%;margin:4px 0;padding:9px 10px;border:0;border-radius:8px;font:600 14px system-ui,sans-serif;cursor:pointer;text-align:left;background:' + bg + ';color:' + (fg || '#fff');
    b.onclick = fn; return b;
  }
  function busy(b, txt) { b.disabled = true; b.style.opacity = .6; b.textContent = txt; }

  function render() {
    P.innerHTML = '';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px';
    head.innerHTML = '<b>📺 Stream overlay</b>';
    var x = document.createElement('button');
    x.textContent = '✕'; x.title = 'Close';
    x.style.cssText = 'background:none;border:0;color:#aaa;font-size:18px;cursor:pointer';
    x.onclick = function () { P.remove(); };
    head.appendChild(x); P.appendChild(head);

    if (!picked) {
      var note = document.createElement('div');
      note.style.cssText = 'color:#bbb;font-size:12px;margin-bottom:6px';
      note.textContent = order.length + ' codes on this page — pick one (or search it in Vrich first):';
      P.appendChild(note);
      var q = document.createElement('input');
      q.placeholder = 'Type code…';
      q.style.cssText = 'width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:0;margin-bottom:6px;font-size:14px';
      P.appendChild(q);
      var list = document.createElement('div'); P.appendChild(list);
      function fill() {
        list.innerHTML = '';
        var t = q.value.trim().toUpperCase();
        order.filter(function (c) { return !t || c.toUpperCase().indexOf(t) >= 0; }).slice(0, 40).forEach(function (c) {
          list.appendChild(btn(c + '  ·  ' + codes[c].colors.length + ' colours', '#2A302C', function () { picked = c; render(); }));
        });
      }
      q.oninput = fill; fill(); setTimeout(function () { q.focus(); }, 50);
    } else {
      var e = codes[picked];
      var info = document.createElement('div');
      info.style.cssText = 'background:#232824;border-radius:8px;padding:8px;margin-bottom:8px';
      var avail = e.colors.map(function (c) {
        var s = c.sizes.filter(function (z) { return z.remain > 0; }).map(function (z) { return z.z; }).join(' ');
        return (c.c || '—') + ': ' + (s || 'អស់');
      }).join('<br>');
      info.innerHTML = '<div style="font-size:18px;font-weight:700">' + e.code + ' <span style="color:#F1D88E">' + e.price + '</span></div><div style="font-size:12px;color:#ccc">' + avail + '</div>';
      P.appendChild(info);
      var pb = document.createElement('div');
      pb.style.cssText = 'display:flex;gap:10px;align-items:center;background:#232824;border-radius:8px;padding:8px;margin-bottom:8px;font-size:12px;color:#ccc';
      if (e.img) {
        var im = document.createElement('img'); im.src = '/product/img/' + e.img; im.alt = 'Vrich picture of ' + e.code;
        im.style.cssText = 'width:84px;height:104px;object-fit:cover;object-position:right center;border-radius:6px;background:#111;flex:none' + (noPic[picked] ? ';opacity:.25' : '');
        var pr = document.createElement('div'); pr.style.cssText = 'flex:1;min-width:0';
        pr.textContent = noPic[picked] ? 'Picture will not be used.' : 'Is this the right product?';
        pr.appendChild(btn(noPic[picked] ? 'Use picture' : 'Not this picture', '#2A302C', function () { noPic[picked] = !noPic[picked]; render(); }));
        pb.appendChild(im); pb.appendChild(pr);
      } else pb.textContent = 'No picture in Vrich for this code. The big card shows a plain drawing.';
      P.appendChild(pb);
      var warn = document.createElement('div');
      warn.style.cssText = 'font-size:12px;margin:-2px 0 8px;padding:6px 8px;border-radius:8px;background:#232824;color:#bbb';
      warn.textContent = 'Checking Live Log weights…';
      P.appendChild(warn);
      checkWeights(e).then(function (r) {
        warn.innerHTML = r.html;
        warn.style.background = r.bad ? '#4A3A12' : '#173A2B';
        warn.style.color = r.bad ? '#FFD98A' : '#BFE8D2';
      });
      var lab = document.createElement('div');
      lab.style.cssText = 'font-size:12px;color:#bbb';
      lab.textContent = 'Put on stream as:';
      P.appendChild(lab);
      SLOTS.forEach(function (s) {
        var b = btn('→ ' + s.km + '  (' + s.en + ')', '#1D6E52', function () {
          busy(b, 'Sending…');
          var pl = payloadFor(picked); if (noPic[picked]) pl.noImg = true;
          put(s.id, pl).then(function () { recordShown(picked); toast('✅ ' + picked + ' → ' + s.km); P.remove(); })
            .catch(function (err) { toast('❌ ' + err.message, '#E24B4A'); render(); });
        });
        P.appendChild(b);
      });
      if (order.length > 1) P.appendChild(btn('← Choose another code', '#2A302C', function () { picked = null; render(); }));
    }

    var sep = document.createElement('div');
    sep.style.cssText = 'border-top:1px solid #333;margin:10px 0 6px;font-size:12px;color:#bbb;padding-top:8px';
    sep.textContent = 'Slots on stream:';
    P.appendChild(sep);
    var slotBox = document.createElement('div'); P.appendChild(slotBox);
    var refresh = btn('🔄 Refresh stock of everything on stream', '#3A3F6B', function () {
      busy(refresh, 'Refreshing…');
      Promise.all(SLOTS.map(function (s) { return getSlot(s.id).then(function (d) { return { s: s, d: d }; }); })).then(function (rows) {
        var jobs = rows.filter(function (r) { return r.d && r.d.code && !r.d.manual && codes[r.d.code]; }).map(function (r) { var pl = payloadFor(r.d.code); if (r.d.label) pl.label = r.d.label; keepPic(pl, r.d); return put(r.s.id, pl); });
        return Promise.all(jobs).then(function () { var hand = rows.filter(function (r) { return r.d && r.d.manual; }).length; toast((jobs.length ? '✅ Refreshed ' + jobs.length + ' slot(s)' : 'Nothing on stream is on this page') + (hand ? ' · ✋ ' + hand + ' edited by hand kept' : ''), jobs.length ? '#1D9E75' : '#B07A1E'); render(); });
      }).catch(function (err) { toast('❌ ' + err.message, '#E24B4A'); render(); });
    });
    P.appendChild(refresh);
    SLOTS.forEach(function (s) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 0;font-size:13px';
      row.innerHTML = '<span>' + s.km + ': <b class="v">…</b></span>';
      var c = document.createElement('button');
      c.textContent = '×'; c.title = 'Clear ' + s.en; c.setAttribute('aria-label', 'Clear ' + s.en + ' from live');
      c.style.cssText = 'background:#3A2424;color:#fff;border:0;border-radius:6px;width:40px;height:32px;padding:0;cursor:pointer;font-size:20px;line-height:1';
      c.onclick = function () {
        c.disabled = true; c.textContent = '…';
        put(s.id, null).then(function () { toast('Cleared ' + s.km); render(); }).catch(function (err) { toast('❌ ' + err.message, '#E24B4A'); render(); });
      };
      row.appendChild(c); slotBox.appendChild(row);
      getSlot(s.id).then(function (d) { if (d && d.noImg && codes[d.code] && noPic[d.code] == null) { noPic[d.code] = true; if (picked === d.code) { render(); return; } } row.querySelector('.v').textContent = d && d.code ? d.code + (d.manual ? ' ✋' : '') : '—'; });
    });

    var sep2 = document.createElement('div');
    sep2.style.cssText = 'border-top:1px solid #333;margin:10px 0 6px;font-size:12px;color:#bbb;padding-top:8px';
    sep2.textContent = 'Overlay look (applies within ~1s):';
    P.appendChild(sep2);
    var box = document.createElement('div');
    box.style.cssText = 'display:grid;grid-template-columns:1fr auto auto auto;gap:4px 6px;align-items:center;font-size:13px';
    P.appendChild(box);
    function small(label, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.style.cssText = 'background:#2A302C;color:#fff;border:0;border-radius:6px;padding:5px 9px;cursor:pointer;font:600 13px system-ui,sans-serif';
      b.onclick = fn; return b;
    }
    getSettings().then(function (st) {
      function change(patch) {
        for (var k in patch) st[k] = patch[k];
        setSettings(st).then(function () { render(); }).catch(function (err) { toast('❌ ' + err.message, '#E24B4A'); });
      }
      function rowOf(name, value, minus, plus) {
        var l = document.createElement('span'); l.textContent = name;
        var v = document.createElement('b'); v.textContent = value; v.style.cssText = 'text-align:center;min-width:44px';
        box.appendChild(l); box.appendChild(minus); box.appendChild(v); box.appendChild(plus);
      }
      rowOf('Text size', st.textSize,
        small('−', function () { change({ textSize: Math.max(12, st.textSize - 1) }); }),
        small('+', function () { change({ textSize: Math.min(30, st.textSize + 1) }); }));
      rowOf('Smallest allowed', st.minText,
        small('−', function () { change({ minText: Math.max(8, st.minText - 1) }); }),
        small('+', function () { change({ minText: Math.min(st.textSize, st.minText + 1) }); }));
      rowOf('Width', st.width + '/6',
        small('−', function () { change({ width: Math.max(1, st.width - 1) }); }),
        small('+', function () { change({ width: Math.min(3, st.width + 1) }); }));
      var mode = small(st.mode === 'text' ? '🅰 Text mode (safe) — tap for Cards' : '🃏 Cards — tap for safe Text mode', function () { change({ mode: st.mode === 'text' ? 'cards' : 'text' }); });
      mode.style.cssText += ';grid-column:1 / -1;margin-top:4px;background:' + (st.mode === 'text' ? '#6B4A1E' : '#2A302C');
      box.appendChild(mode);
    });
  }
  render();
})();
