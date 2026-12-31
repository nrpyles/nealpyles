/* Site search for nealpyles.com — client-side, loads /assets/search-index.json */
(function () {
  var input = document.getElementById('search-input');
  var form = document.getElementById('search-form');
  var resultsEl = document.getElementById('search-results');
  var statusEl = document.getElementById('search-status');
  if (!input || !resultsEl) return;

  var INDEX = null;
  var DEFAULTS = [
    '/home-loan-process/',
    '/frisco/',
    '/texas-dscr-loan-terms/',
    '/texas-heloc-home-equity/',
    '/rates/',
    '/programs/'
  ];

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

  function render(list, query) {
    resultsEl.innerHTML = '';
    if (!list.length) {
      statusEl.textContent = query ? 'No matches for "' + query + '".' : '';
      var empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.innerHTML = 'Nothing matched that search. Try a loan type like <strong>HELOC</strong> or <strong>DSCR</strong>, a city like <strong>Frisco</strong>, or call or text Neal at <a href="tel:+14697346352">469-734-6352</a> and ask directly.';
      resultsEl.appendChild(empty);
      return;
    }
    statusEl.textContent = query
      ? list.length + (list.length === 1 ? ' result' : ' results') + ' for "' + query + '"'
      : 'Start with these popular pages:';
    list.forEach(function (e) {
      var a = document.createElement('a');
      a.className = 'result-card';
      a.href = e.url;
      var u = document.createElement('div');
      u.className = 'rurl';
      u.textContent = 'nealpyles.com' + e.url;
      var h = document.createElement('h2');
      h.textContent = e.title;
      var p = document.createElement('p');
      p.textContent = e.description || '';
      a.appendChild(u); a.appendChild(h); a.appendChild(p);
      resultsEl.appendChild(a);
    });
  }

  function run(q) {
    q = (q || '').trim();
    if (!INDEX) return;
    if (!q) {
      var defs = DEFAULTS.map(function (u) {
        return INDEX.find(function (e) { return e.url === u; });
      }).filter(Boolean);
      render(defs, '');
      return;
    }
    var tokens = norm(q).split(' ').filter(function (t) { return t.length > 1; });
    if (!tokens.length) tokens = norm(q).split(' ');
    var phrase = norm(q);
    var scored = INDEX.map(function (e) { return { e: e, s: score(e, tokens, phrase) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, 12)
      .map(function (r) { return r.e; });
    render(scored, q);
  }

  fetch('/assets/search-index.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      INDEX = data;
      var q = new URLSearchParams(window.location.search).get('q') || '';
      if (q) input.value = q;
      run(input.value);
      input.focus();
    })
    .catch(function () {
      statusEl.textContent = 'Search is having trouble loading. Call or text 469-734-6352 and I will point you to the right page.';
    });

  var debounce;
  input.addEventListener('input', function () {
    clearTimeout(debounce);
    debounce = setTimeout(function () { run(input.value); }, 120);
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    run(input.value);
    var url = new URL(window.location.href);
    if (input.value.trim()) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  });
  document.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      input.value = chip.getAttribute('data-q') || chip.textContent;
      run(input.value);
      input.focus();
    });
  });
})();
