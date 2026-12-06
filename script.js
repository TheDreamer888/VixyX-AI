(function () {
  var $ = function (id) { return document.getElementById(id); };
  var I = window.VIXYX_I18N, CFG = window.VIXYX_CONFIG || {};
  var log = $('log'), form = $('form'), input = $('q'), langSel = $('lang');
  document.documentElement.classList.add('js');
  $('y').textContent = new Date().getFullYear();

  /* ---------- i18n ---------- */
  var lang = 'en';
  function tr(key) {
    return (I.t[lang] && I.t[lang][key]) || I.t.en[key] || key;
  }
  function pickLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && I.langs[q.toLowerCase()]) return q.toLowerCase();
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < prefs.length; i++) {
      var p = String(prefs[i]).toLowerCase().split('-')[0];
      if (I.langs[p]) return p;
    }
    return 'en';
  }
  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = tr(el.getAttribute('data-i18n'));
    });
    (root || document).querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var kv = pair.split(':');
        el.setAttribute(kv[0], tr(kv[1]));
      });
    });
  }
  function updateJsonLd() {
    var ld = $('ld');
    if (!ld) return;
    try {
      var data = JSON.parse(ld.textContent);
      data['@graph'][0].description = tr('d');
      data['@graph'][1].mainEntity = [1, 2, 3, 4, 5].map(function (n) {
        return { '@type': 'Question', name: tr('f' + n + 'q'), acceptedAnswer: { '@type': 'Answer', text: tr('f' + n + 'a') } };
      });
      ld.textContent = JSON.stringify(data);
    } catch (e) { /* keep static JSON-LD */ }
  }
  function setLang(l, remember) {
    lang = I.langs[l] ? l : 'en';
    var h = document.documentElement;
    h.lang = lang;
    h.dir = I.langs[lang].dir;
    apply();
    updateJsonLd();
    langSel.value = lang;
    if (remember && window.history && history.replaceState) {
      var u = new URL(location.href);
      u.searchParams.set('lang', lang);
      history.replaceState(null, '', u);
    }
  }
  Object.keys(I.langs).forEach(function (k) {
    var o = document.createElement('option');
    o.value = k;
    o.textContent = I.langs[k].name;
    langSel.appendChild(o);
  });
  langSel.addEventListener('change', function () { setLang(langSel.value, true); });

  /* ---------- nav, menu, reveal, pricing ---------- */
  var nav = $('nav'), burger = $('burger'), menu = $('menu');
  window.addEventListener('scroll', function () {
    nav.classList.toggle('stuck', window.scrollY > 10);
  }, { passive: true });
  function closeMenu() {
    menu.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
  }
  burger.addEventListener('click', function () {
    var open = menu.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
  });
  menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  var pro = $('pro');
  document.querySelectorAll('.toggle button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.toggle button').forEach(function (o) {
        var on = o === b;
        o.classList.toggle('on', on);
        o.setAttribute('aria-pressed', String(on));
      });
      pro.textContent = b.getAttribute('data-p') === 'a' ? '15' : '19';
    });
  });

  /* ---------- chat ---------- */
  var apiBase = typeof CFG.apiBase === 'string' ? CFG.apiBase.replace(/\/$/, '') : '/api';
  var apiOff = !apiBase;       // true once we know the API is not configured
  var history_ = [];           // conversation sent to the API (last turns only)
  var note = $('cnote'), modeEl = $('mode');

  function setNote(key) {
    if (!key) { note.hidden = true; return; }
    note.hidden = false;
    note.setAttribute('data-i18n', key);
    note.textContent = tr(key);
  }
  function setMode(live) {
    modeEl.setAttribute('data-i18n', live ? 'live' : 'demo');
    modeEl.textContent = tr(live ? 'live' : 'demo');
  }
  function add(text, who) {
    var d = document.createElement('div');
    d.className = 'msg ' + who;
    d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  function post(path, body, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, ms || 25000);
    return fetch(apiBase + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = null;
        try { data = JSON.parse(txt); } catch (e) { /* not JSON, e.g. static 404 page */ }
        return { status: res.status, data: data };
      });
    });
  }
  function localReply(t) {
    for (var i = 0; i < I.intents.length; i++) {
      if (I.intents[i][1].test(t)) return tr(I.intents[i][0]);
    }
    return tr('r_def');
  }
  function addTranslate(el, text) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tbtn';
    b.textContent = '🌐 ' + tr('tr');
    b.title = tr('trl');
    b.addEventListener('click', function () {
      b.disabled = true;
      post('/translate', { text: text, target: lang }).then(function (r) {
        if (r.status === 200 && r.data && r.data.text) {
          el.textContent = r.data.text;
        } else {
          b.disabled = false;
          setNote('err');
        }
      }).catch(function () { b.disabled = false; setNote('err'); });
    });
    el.appendChild(document.createElement('br'));
    el.appendChild(b);
  }
  function fallback(el, t, key) {
    el.textContent = localReply(t);
    setNote(key);
    setMode(false);
  }

  function send(t) {
    t = t.trim();
    if (!t) return;
    add(t, 'user');
    var tp = add('', 'bot');
    tp.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    log.scrollTop = log.scrollHeight;
    history_.push({ role: 'user', content: t });
    history_ = history_.slice(-12);

    if (apiOff) {
      setTimeout(function () { fallback(tp, t, 'sim'); log.scrollTop = log.scrollHeight; }, 600);
      return;
    }
    post('/chat', { messages: history_, lang: lang }).then(function (r) {
      if (r.status === 200 && r.data && r.data.reply) {
        tp.textContent = r.data.reply;
        history_.push({ role: 'assistant', content: r.data.reply });
        setNote(null);
        setMode(true);
        addTranslate(tp, r.data.reply);
      } else if (r.status === 404 || r.status === 501 || r.status === 405 || !r.data) {
        apiOff = true;
        fallback(tp, t, 'sim');
      } else {
        fallback(tp, t, 'err');
      }
    }).catch(function () {
      fallback(tp, t, 'err');
    }).then(function () { log.scrollTop = log.scrollHeight; });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send(input.value);
    input.value = '';
  });
  $('chips').addEventListener('click', function (e) {
    if (e.target.tagName === 'BUTTON') send(e.target.textContent);
  });

  setLang(pickLang(), false);
})();
