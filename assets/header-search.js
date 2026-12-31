/* Header search for nealpyles.com — live dropdown in the site header,
   powered by /assets/search-index.json (same scoring as /search/). */
(function () {
  'use strict';

  function norm(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function score(entry, tokens, phrase) {
    var title = norm(entry.title);
    var heads = norm((entry.headings || []).join(' '));
    var keys = norm(entry.keywords || '');
    var desc = norm(entry.description || '');
    var url = norm(entry.url.replace(/\//g, ' '));
    var s = 0;
    if (phrase && title.indexOf(phrase) !== -1) s += 40;
    if (phrase && entry.url === '/' + phrase.replace(/\s+/g, '-') + '/') s += 25;
    tokens.forEach(function (t) {
      if (!t) return;
      if (title.split(' ').indexOf(t) !== -1) s += 12;
      else if (title.indexOf(t) !== -1) s += 8;
      if (keys.split(' ').indexOf(t) !== -1) s += 7;
      if (heads.indexOf(t) !== -1) s += 5;
      if (url.split(' ').indexOf(t) !== -1) s += 6;
      if (desc.indexOf(t) !== -1) s += 2;
    });
    return s;
  }

  function searchIndex(index, q, limit) {
    q = (q || '').trim();
    if (!index || !q) return [];
    var tokens = norm(q).split(' ').filter(function (t) { return t.length > 1; });
    if (!tokens.length) tokens = norm(q).split(' ');
    var phrase = norm(q);
    return index
      .map(function (e) { return { e: e, s: score(e, tokens, phrase) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, limit || 8)
      .map(function (r) { return r.e; });
  }

  var api = { norm: norm, score: score, search: searchIndex };
  if (typeof window !== 'undefined') window.NealHeaderSearch = api;
  if (typeof document === 'undefined' || !document.querySelectorAll) return;

  var forms = document.querySelectorAll('form.site-search');
  if (!forms.length) return;

  var indexPromise = null;
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch('/assets/search-index.json')
        .then(function (r) { return r.json(); })
        .catch(function () { return null; });
    }
    return indexPromise;
  }

  forms.forEach(function (form, fi) {
    var input = form.querySelector('.site-search-input');
    var box = form.querySelector('.site-search-results');
    if (!input || !box) return;

    var boxId = 'site-search-results-' + fi;
    box.id = boxId;
    box.setAttribute('role', 'listbox');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', boxId);
    input.setAttribute('aria-expanded', 'false');

    var INDEX = null;
    var items = [];
    var active = -1;

    function close() {
      box.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      active = -1;
    }
    function open() {
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
    function setActive(i) {
      active = i;
      items.forEach(function (el, j) {
        el.classList.toggle('hsr-active', j === i);
        el.setAttribute('aria-selected', j === i ? 'true' : 'false');
      });
      if (i >= 0 && items[i]) items[i].scrollIntoView({ block: 'nearest' });
    }

    function render(q) {
      var list = searchIndex(INDEX, q, 8);
      box.innerHTML = '';
      items = [];
      active = -1;
      if (!list.length) {
        var empty = document.createElement('div');
        empty.className = 'hsr-empty';
        empty.textContent = 'No matches for "' + q + '". Try HELOC, DSCR, or a city like Frisco.';
        box.appendChild(empty);
      } else {
        list.forEach(function (e) {
          var a = document.createElement('a');
          a.className = 'hsr-item';
          a.href = e.url;
          a.setAttribute('role', 'option');
          a.setAttribute('aria-selected', 'false');
          var t = document.createElement('span');
          t.className = 'hsr-title';
          t.textContent = e.title;
          var d = document.createElement('span');
          d.className = 'hsr-desc';
          d.textContent = e.description || '';
          a.appendChild(t);
          a.appendChild(d);
          box.appendChild(a);
          items.push(a);
        });
        var all = document.createElement('a');
        all.className = 'hsr-all';
        all.href = '/search/?q=' + encodeURIComponent(q);
        all.setAttribute('role', 'option');
        all.setAttribute('aria-selected', 'false');
        all.textContent = 'See all results \u2192';
        box.appendChild(all);
        items.push(all);
      }
      open();
    }

    function run() {
      var q = input.value.trim();
      if (!q) { close(); return; }
      if (!INDEX) {
        loadIndex().then(function (data) {
          INDEX = data;
          if (INDEX && input.value.trim() === q) render(q);
        });
        return;
      }
      render(q);
    }

    var debounce;
    input.addEventListener('input', function () {
      clearTimeout(debounce);
      debounce = setTimeout(run, 120);
    });
    input.addEventListener('focus', function () {
      loadIndex().then(function (data) { INDEX = data; });
      if (input.value.trim()) run();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!box.hidden) { close(); e.stopPropagation(); }
        return;
      }
      if (box.hidden) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(Math.min(active + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(Math.max(active - 1, -1));
      } else if (e.key === 'Enter') {
        if (active >= 0 && items[active]) {
          e.preventDefault();
          window.location.href = items[active].getAttribute('href');
        }
        /* otherwise the form submits natively to /search/?q=<term> */
      }
    });
    document.addEventListener('mousedown', function (e) {
      if (!form.contains(e.target)) close();
    });
    form.addEventListener('submit', function () { close(); });
  });
})();
