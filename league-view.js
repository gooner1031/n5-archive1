/* Premier League 2026/27 role-type list (view-league).
   Data: league.js (window.N5_LEAGUE) for every player with a type, plus players.js for players N5 has introduced.
   A player in both is marked 紹介済み and opens the usual detail sheet. Uses N5 (index.html) for the role dictionary. */
(function () {
  var L = window.N5_LEAGUE, N5 = window.N5;
  var view = document.getElementById('view-league');
  if (!L || !N5 || !view) return;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs) {
    var n = document.createElement(tag), k, v, i, c;
    if (attrs) for (k in attrs) {
      v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) {
      c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) n.append(x); });
      else n.append(c);
    }
    return n;
  }
  function str(v, max) { return (typeof v === 'string' ? v : '').trim().slice(0, max || 80); }
  function ckey(s) { return String(s || '').normalize('NFKC').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s.\-・･＝=&'’()（）]/g, ''); }
  function fold(s) { return String(s || '').normalize('NFKC').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  var GROUPS = N5.ROLE_GROUPS;
  var clubs = (L.clubs || []).filter(function (c) { return c && c.key; });
  var clubBy = {}, aliasTo = {};
  clubs.forEach(function (c) {
    clubBy[c.key] = c;
    [c.key, c.en, c.ja].concat(c.aliases || []).forEach(function (a) { aliasTo[ckey(a)] = c.key; });
  });
  function clubColor(c) { return N5.clubColor({ club: c.ja, en: '' }) || ''; }

  /* Build the list: league.js players, then introduced Premier League players not already in it. */
  function build() {
    var intro = (window.PLAYERS || []).map(function (d) { return d && typeof d === 'object' ? N5.normalize(String(d.id || ''), d) : null; }).filter(Boolean);
    var slugs = N5.assignSlugs(intro), introById = {}, introBySlug = {};
    intro.forEach(function (p) { introById[p.id] = p; if (p.en) introBySlug[N5.slugify(p.en)] = p; });
    var out = [], used = {};
    (L.players || []).forEach(function (d) {
      if (!d || typeof d !== 'object' || !clubBy[d.club]) return;
      var shell = N5.normalize('x', { en: str(d.en), ja: str(d.ja), positions: Array.isArray(d.positions) ? d.positions : [], profile: d.profile });
      if (!shell) return;
      var n5 = introById[d.n5Id] || introBySlug[N5.slugify(shell.en)] || null;
      if (n5) used[n5.id] = true;
      out.push(item(shell.en, shell.ja || (n5 && n5.ja) || '', d.club, shell.positions.length ? shell.positions : (n5 ? n5.positions : []), shell.profile || (n5 && n5.profile) || null, n5, slugs));
    });
    intro.forEach(function (p) {
      var k = aliasTo[ckey(p.club)];
      if (!k || used[p.id] || p.league && !/プレミア|premier/i.test(p.league)) return;
      out.push(item(p.en, p.ja, k, p.positions, p.profile, p, slugs));
    });
    return out;
  }
  function item(en, ja, club, positions, profile, n5, slugs) {
    var group = profile && profile.group || N5.roleGroup(positions);
    var it = { en: en, ja: ja, club: club, positions: positions, group: group, profile: profile, n5: n5, link: n5 ? (slugs.byId[n5.id] || n5.id) : '' };
    var pr = profile || {};
    it.hay = fold([en, ja, clubBy[club].en, clubBy[club].ja, positions.join(' '), group,
      pr.inPos && [pr.inPos.role, pr.inPos.secondary, N5.roleJa(group, 'inPos', pr.inPos.role)].join(' '),
      pr.outPos && [pr.outPos.role, pr.outPos.secondary, N5.roleJa(group, 'outPos', pr.outPos.role)].join(' '),
      (pr.traits || []).join(' ')].join(' '));
    return it;
  }

  var all = build();
  var f = { q: '', club: '', group: '', role: '', intro: false };

  function roles(it) {
    var pr = it.profile || {}, r = [];
    ['inPos', 'outPos'].forEach(function (ph) { var x = pr[ph]; if (x && x.role) { r.push(x.role); if (x.secondary) r.push(x.secondary); } });
    return r;
  }
  function filtered() {
    var q = fold(f.q).split(/\s+/).filter(Boolean);
    return all.filter(function (it) {
      if (f.club && it.club !== f.club) return false;
      if (f.group && it.group !== f.group) return false;
      if (f.role && roles(it).indexOf(f.role) < 0) return false;
      if (f.intro && !it.n5) return false;
      for (var i = 0; i < q.length; i++) if (it.hay.indexOf(q[i]) < 0) return false;
      return true;
    });
  }

  function phaseLine(label, it, ph) {
    var x = it.profile && it.profile[ph];
    if (!x) return el('div', { class: 'lg-ph' }, el('span', { class: 'lg-lbl', text: label }), el('span', { class: 'lg-none', text: '未登録' }));
    if (!x.role) return el('div', { class: 'lg-ph' }, el('span', { class: 'lg-lbl', text: label }), el('span', { class: 'lg-none', text: x.status === 'not_applicable' ? '対象外' : '判定保留' }));
    var ja = N5.roleJa(it.group, ph, x.role);
    return el('div', { class: 'lg-ph' }, el('span', { class: 'lg-lbl', text: label }),
      el('span', { class: 'lg-role' }, el('b', { text: x.role }), ja ? el('small', { text: ja }) : null,
        x.secondary ? el('small', { class: 'lg-sec', text: '＋ ' + x.secondary }) : null));
  }
  function row(it) {
    var c = clubBy[it.club], pr = it.profile;
    var head = el('div', { class: 'lg-head' },
      el('span', { class: 'lg-pos', text: it.positions[0] || it.group || '—' }),
      el('span', { class: 'lg-name' }, el('b', { text: it.ja || it.en }), it.ja && it.en ? el('small', { text: it.en }) : null),
      it.n5 ? el('span', { class: 'lg-badge', text: '紹介済み' }) : null);
    var body = el('div', { class: 'lg-body' }, phaseLine('保持', it, 'inPos'), phaseLine('非保持', it, 'outPos'),
      pr && pr.traits.length ? el('div', { class: 'tags' }, pr.traits.map(function (t) { return el('span', { class: 'tag' + (N5.findTrait(t) ? '' : ' unk'), text: t }); })) : null);
    var li = el('li', { class: 'lg-row' });
    li.style.setProperty('--club', clubColor(c));
    if (it.n5) li.append(el('a', { class: 'lg-card', href: '#' + it.link, 'aria-label': (it.ja || it.en) + 'の紹介を開く' }, head, body));
    else li.append(el('div', { class: 'lg-card' }, head, body, pr && pr.note ? el('details', { class: 'lg-note' }, el('summary', { text: '判定根拠' }), el('p', { text: pr.note })) : null));
    return li;
  }

  function counts() {
    var n = {}; all.forEach(function (it) { n[it.club] = (n[it.club] || 0) + 1; }); return n;
  }
  function renderClubs() {
    var n = counts();
    $('lgClubs').replaceChildren.apply($('lgClubs'), clubs.map(function (c) {
      var b = el('button', { type: 'button', class: 'lg-club', 'aria-pressed': f.club === c.key ? 'true' : 'false', onclick: function () { f.club = f.club === c.key ? '' : c.key; $('lgClub').value = f.club; render(); } },
        el('span', { class: 'lg-club-n', text: c.ja }), el('b', { text: String(n[c.key] || 0) }));
      b.style.setProperty('--club', clubColor(c));
      return b;
    }));
  }
  function renderSelects() {
    function fill(id, label, opts) {
      var s = $(id), cur = s.value;
      s.replaceChildren.apply(s, [el('option', { value: '', text: label })].concat(opts.map(function (o) { return el('option', { value: o[0], text: o[1] }); })));
      s.value = cur;
    }
    fill('lgClub', 'クラブ：すべて', clubs.map(function (c) { return [c.key, c.ja]; }));
    fill('lgGroup', 'ポジション：すべて', GROUPS.map(function (g) { return [g, g]; }));
    var seen = {}, opts = [];
    (f.group ? [f.group] : GROUPS).forEach(function (g) {
      ['inPos', 'outPos'].forEach(function (ph) {
        N5.ROLES[g][ph].forEach(function (r) { if (!seen[r[0]]) { seen[r[0]] = 1; opts.push([r[0], r[0] + '（' + r[1] + '）']); } });
      });
    });
    fill('lgRole', 'ロール：すべて', opts);
    if (f.role && !seen[f.role]) { f.role = ''; $('lgRole').value = ''; }
  }
  function render() {
    renderClubs();
    ['lgClub', 'lgGroup', 'lgRole'].forEach(function (id) { $(id).classList.toggle('on', !!$(id).value); });
    $('lgIntro').setAttribute('aria-pressed', f.intro ? 'true' : 'false');
    var typed = all.filter(function (it) { return it.profile; }).length;
    $('lgStat').textContent = all.length ? '登録 ' + all.length + '人・タイプ分け済み ' + typed + '人（紹介済み ' + all.filter(function (it) { return it.n5; }).length + '人）' : '';
    var list = filtered(), host = $('lgList');
    var order = {}; clubs.forEach(function (c, i) { order[c.key] = i; });
    var pi = function (it) { var i = GROUPS.indexOf(it.group); return i < 0 ? 99 : i; };
    list.sort(function (a, b) { return order[a.club] - order[b.club] || pi(a) - pi(b) || String(a.en).localeCompare(String(b.en)); });
    var items = [], last = '';
    list.forEach(function (it) {
      if (it.club !== last) { last = it.club; items.push(el('li', { class: 'lg-sep', text: clubBy[it.club].ja + '　' + clubBy[it.club].en })); }
      items.push(row(it));
    });
    host.replaceChildren.apply(host, items);
    var empty = $('lgEmpty');
    empty.hidden = !!list.length;
    empty.textContent = !all.length ? 'まだ一覧表が入っていません。入りしだい、20クラブの選手がここに並びます。' : '条件に合う選手がいません。';
    $('lgCount').textContent = all.length ? list.length + '人' : '';
  }

  /* Show / hide. The bottom tabs hide this view on their own (any [data-tab] / [data-goto] click). */
  function others() { return Array.prototype.slice.call(document.querySelectorAll('.view')).filter(function (v) { return v !== view; }); }
  function open() {
    others().forEach(function (v) { v.hidden = true; });
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.remove('is-on'); b.removeAttribute('aria-current'); });
    view.hidden = false;
    try { if (location.hash !== '#premier') history.replaceState(null, '', '#premier'); window.scrollTo(0, 0); } catch (e) {}
    render();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-goto]') : null;
    if (t && !view.hidden) { view.hidden = true; try { if (location.hash === '#premier') history.replaceState(null, '', location.pathname + location.search); } catch (e2) {} }
    var o = e.target.closest ? e.target.closest('[data-open="premier"]') : null;
    if (o) open();
  });
  $('lgQ').addEventListener('input', function () { f.q = this.value; render(); });
  $('lgClub').addEventListener('change', function () { f.club = this.value; render(); });
  $('lgGroup').addEventListener('change', function () { f.group = this.value; renderSelects(); render(); });
  $('lgRole').addEventListener('change', function () { f.role = this.value; render(); });
  $('lgIntro').addEventListener('click', function () { f.intro = !f.intro; render(); });
  $('lgReset').addEventListener('click', function () {
    f = { q: '', club: '', group: '', role: '', intro: false };
    $('lgQ').value = ''; ['lgClub', 'lgGroup', 'lgRole'].forEach(function (id) { $(id).value = ''; });
    renderSelects(); render();
  });
  var src = $('lgSrc');
  if (src) src.replaceChildren.apply(src, (L.sources || []).map(function (s) {
    return el('li', null, /^https:\/\//.test(s.url || '') ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.label || s.url }) : s.label);
  }));
  $('lgSeason').textContent = 'Premier League ' + (L.season || '') + (L.updatedAt ? '・更新 ' + L.updatedAt : '');
  renderSelects();
  if (location.hash === '#premier') open();
})();
