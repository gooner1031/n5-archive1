/* Premier League 2026/27: every player's stats and role type (view-league).
   league.js        window.N5_LEAGUE (FPL roster and this season's stats, updated daily by .github/workflows/pl-stats.yml)
   league-names.js  window.N5_LEAGUE_NAMES (Japanese names, keyed by FPL code; edited by hand)
   league-types.js  window.N5_LEAGUE_TYPES (role types from the table, scripts/import_league.py), keyed by FPL code
   league-history.json  past Premier League seasons, loaded when a player page opens
   players.js       window.PLAYERS (players N5 introduced on X). Matched to the roster by `fpl` code or by name; the others
                    (outside the Premier League) join the list as "ext" players with their ROLE & TRAITS but no stats.
   Addresses: #premier (list), #premier/<player id> (player page; n5-<slug> for an ext player). Uses N5 (index.html) for the role dictionary. */
(function () {
  var L = window.N5_LEAGUE, N5 = window.N5, T = (window.N5_LEAGUE_TYPES || {}).types || {}, NM = (window.N5_LEAGUE_NAMES || {}).names || {};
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
  function int(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function fold(s) { return String(s || '').normalize('NFKC').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function opt(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function per90(v, min) { return min >= 90 ? (Math.round(v / min * 90 * 100) / 100).toFixed(2) : '–'; }
  function slug(x) { return String(x).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  /* Address of a role or trait in glossary.html (the glossary opens the matching card). */
  function glRole(group, ph, name) { return 'glossary.html#role-' + slug(group + ' ' + (ph === 'inPos' ? 'in possession' : 'out of possession') + ' ' + name); }
  function glTrait(name) { return 'glossary.html#trait-' + slug(name); }
  function dec(v) { return (Math.round(int(v) * 10) / 10).toFixed(1); }
  function fmtDate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[1] + '.' + m[2] + '.' + m[3] : ''; }

  var POS = ['GK', 'DF', 'MF', 'FW'], POS_JA = { GK: 'GK', DF: 'DF', MF: 'MF', FW: 'FW' };
  var clubs = (L.clubs || []).filter(function (c) { return c && c.key; });
  var clubBy = {}, clubIdx = {};
  clubs.forEach(function (c, i) { clubBy[c.key] = c; clubIdx[c.key] = i; });
  function clubColor(key) { var c = clubBy[key]; return c ? N5.clubColor({ club: c.en + ' ' + c.ja }) : ''; }

  /* Players: stats from league.js, plus the role type (and Japanese name) from league-types.js. */
  var all = (L.players || []).filter(function (d) { return d && typeof d === 'object' && clubBy[d.club] && d.id; }).map(function (d) {
    var t = T[String(d.fpl)] || {}, now = d.now || {};
    var shell = t.profile ? N5.normalize('x', { en: str(d.en), positions: Array.isArray(t.positions) ? t.positions : [], profile: t.profile }) : null;
    var p = {
      id: str(d.id, 80), fpl: String(d.fpl || ''), en: str(d.en), short: str(d.short), ja: str(NM[String(d.fpl)]) || str(t.ja), club: d.club,
      pos: POS.indexOf(d.pos) >= 0 ? d.pos : '', no: typeof d.no === 'number' ? d.no : null,
      born: /^\d{4}-\d{2}-\d{2}$/.test(d.born || '') ? d.born : '', joined: str(d.joined, 10),
      roles: Array.isArray(t.positions) ? t.positions.slice(0, 4) : [],
      now: { ap: int(now.ap), st: int(now.st), min: int(now.min), g: int(now.g), a: int(now.a), xg: int(now.xg), xa: int(now.xa),
        cs: int(now.cs), tk: opt(now.tk), rec: opt(now.rec), cbi: opt(now.cbi), gc: int(now.gc), sv: int(now.sv), yc: int(now.yc), rc: int(now.rc) },
      profile: shell ? shell.profile : null,
      conf: t.conf && typeof t.conf === 'object' ? { inPos: str(t.conf.inPos, 8), outPos: str(t.conf.outPos, 8) } : {},
      traitCand: Array.isArray(t.traitCand) ? t.traitCand.map(function (x) { return str(x, 40); }).filter(Boolean).slice(0, 3) : [],
      typeAsof: str(t.asof, 10)
    };
    p.group = p.profile ? p.profile.group : '';
    var pr = p.profile || {};
    p.hay = fold([p.en, p.short, p.ja, clubBy[p.club].en, clubBy[p.club].ja, clubBy[p.club].short, p.pos, p.roles.join(' '),
      pr.inPos && [pr.inPos.role, pr.inPos.secondary, N5.roleJa(N5.phaseGroup(pr, 'inPos'), 'inPos', pr.inPos.role)].join(' '),
      pr.outPos && [pr.outPos.role, pr.outPos.secondary, N5.roleJa(N5.phaseGroup(pr, 'outPos'), 'outPos', pr.outPos.role)].join(' '),
      (pr.traits || []).concat(p.traitCand).join(' ')].join(' '));
    return p;
  });
  /* ---------- players N5 introduced (players.js) ----------
     A Premier League player is matched by `fpl` (FPL player code, optional in players.js) or by a name only one roster player has.
     The introduced player's Japanese name and ROLE & TRAITS fill in what the type table lacks. Everyone else joins as an ext player. */
  var GROUP_JA = { 'GK': 'GK', 'CB': 'センターバック', 'SB': 'サイドバック', 'DM': '守備的MF', 'CM': 'セントラルMF', 'IH/AM': '攻撃的MF', 'WB/SH': 'ウイングバック', 'WG': 'ウイング', 'CF': 'センターフォワード' };
  var GROUP_POS = { 'GK': 'GK', 'CB': 'DF', 'SB': 'DF', 'DM': 'MF', 'CM': 'MF', 'IH/AM': 'MF', 'WB/SH': 'DF', 'WG': 'FW', 'CF': 'FW' };
  var introRaw = Array.isArray(window.PLAYERS) ? window.PLAYERS : [];
  var intro = introRaw.map(function (d) {
    var p = d && typeof d === 'object' ? N5.normalize(String(d.id || ''), d) : null;
    if (p) p.fpl = d.fpl == null ? '' : String(d.fpl);
    return p;
  }).filter(Boolean);
  var introSlug = N5.assignSlugs ? N5.assignSlugs(intro).byId : {};
  var byFpl = {}, byName = {}, introProf = {};
  function nkey(s) { return fold(s).replace(/[øØ]/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim(); }
  all.forEach(function (p) {
    if (p.fpl) byFpl[p.fpl] = p;
    [p.en, p.short].forEach(function (n) { var k = nkey(n); if (k && k.indexOf(' ') > 0) (byName[k] = byName[k] || []).push(p); });
  });
  function tag(n) { return { slug: introSlug[n.id] || n.id, postedAt: n.postedAt }; }
  intro.forEach(function (n) {
    var hit = n.fpl && byFpl[n.fpl], c = byName[nkey(n.en)];
    if (!hit && c) c = c.filter(function (x, i) { return c.indexOf(x) === i; });
    if (!hit && c && c.length === 1) hit = c[0];
    if (hit) {
      hit.intro = tag(n);
      introProf[n.id] = hit;
      if (n.ja) hit.ja = n.ja;
      /* N5's own ROLE & TRAITS post wins over the type table (which may hold only last season's proxy). */
      if (n.profile) {
        var np = n.profile;
        hit.profile = np; hit.group = np.group; hit.traitCand = [];
        hit.hay += ' ' + fold([np.inPos && [np.inPos.role, np.inPos.secondary, N5.roleJa(N5.phaseGroup(np, 'inPos'), 'inPos', np.inPos.role)].join(' '),
          np.outPos && [np.outPos.role, np.outPos.secondary, N5.roleJa(N5.phaseGroup(np, 'outPos'), 'outPos', np.outPos.role)].join(' '),
          (np.traits || []).join(' ')].join(' '));
      }
      hit.hay += ' ' + fold(n.ja) + ' n5';
      return;
    }
    var pr = n.profile || null, g = pr ? pr.group : N5.roleGroup(n.positions);
    var x = {
      id: 'n5-' + (introSlug[n.id] || n.id), ext: true, fpl: '', en: n.en, short: '', ja: n.ja, club: '', clubJa: n.club, league: n.league,
      pos: GROUP_POS[g] || '', no: null, born: n.born, joined: '', roles: n.positions.slice(0, 4),
      now: { ap: 0, st: 0, min: 0, g: 0, a: 0, xg: 0, xa: 0, cs: 0, tk: null, rec: null, cbi: null, gc: 0, sv: 0, yc: 0, rc: 0 },
      profile: pr, conf: {}, traitCand: [], typeAsof: '', group: pr ? pr.group : '', color: N5.clubColor(n)
    };
    x.intro = tag(n);
    introProf[n.id] = x;
    x.hay = fold([x.en, x.ja, x.clubJa, x.league, x.roles.join(' '), 'n5',
      pr && pr.inPos && [pr.inPos.role, pr.inPos.secondary, N5.roleJa(N5.phaseGroup(pr, 'inPos'), 'inPos', pr.inPos.role)].join(' '),
      pr && pr.outPos && [pr.outPos.role, pr.outPos.secondary, N5.roleJa(N5.phaseGroup(pr, 'outPos'), 'outPos', pr.outPos.role)].join(' '),
      pr && (pr.traits || []).join(' ')].join(' '));
    all.push(x);
  });
  var byId = {}; all.forEach(function (p) { byId[p.id] = p; });
  var introCount = all.filter(function (p) { return p.intro; }).length;
  function clubJa(p) { return p.ext ? p.clubJa : clubBy[p.club].ja; }
  function colorOf(p) { return p.ext ? p.color : clubColor(p.club); }
  function href(p) { return '#premier/' + encodeURIComponent(p.id); }
  /* For index.html: the type page of a player N5 introduced (players.js id), or ''. */
  /* For index.html's filters: the ROLE & TRAITS of a player N5 introduced (from the type table when players.js has none). */
  window.N5_TYPE_PROFILE = function (id) { var q = introProf[id]; return q && q.profile ? q.profile : null; };
  window.N5_TYPE_LINK = function (id) {
    var s = introSlug[id]; if (!s) return '';
    for (var i = 0; i < all.length; i++) if (all[i].intro && all[i].intro.slug === s) return href(all[i]);
    return '';
  };

  var SORTS = {
    club: { label: 'クラブ順', v: null },
    recent: { label: 'N5紹介が新しい順', v: null },
    g: { label: 'ゴール', v: function (p) { return p.now.g; } },
    a: { label: 'アシスト', v: function (p) { return p.now.a; } },
    ga: { label: 'G+A', v: function (p) { return p.now.g + p.now.a; } },
    min: { label: '出場時間', v: function (p) { return p.now.min; } },
    xg: { label: 'xG', v: function (p) { return p.now.xg; } },
    xa: { label: 'xA', v: function (p) { return p.now.xa; } }
  };
  function fresh() { return { q: '', club: '', pos: '', group: '', inPos: '', outPos: '', traits: [], typed: false, intro: false, sort: 'club' }; }
  var f = fresh();

  /* The role in that phase, as main or secondary. */
  function hasRole(p, ph, key) {
    var i = key.indexOf('|'), g = key.slice(0, i), r = key.slice(i + 1), x = (p.profile || {})[ph];
    return N5.phaseGroup(p.profile, ph) === g && !!x && (x.role === r || x.secondary === r);
  }
  function filtered() {
    var q = fold(f.q).split(/\s+/).filter(Boolean);
    return all.filter(function (p) {
      if (f.club && p.club !== f.club) return false;
      if (f.pos && p.pos !== f.pos) return false;
      if ((f.group || f.inPos || f.outPos || f.traits.length) && !(p.profile && typeMatch(p))) return false;
      if (f.typed && !p.profile) return false;
      if (f.intro && !p.intro) return false;
      if (f.club && p.ext) return false;
      for (var i = 0; i < q.length; i++) if (p.hay.indexOf(q[i]) < 0) return false;
      return true;
    });
  }
  /* Japanese name from the type table first; a long FPL full name gives way to the FPL display name ("Evanilson"). */
  function isFormal(p) { var pr = p.profile || {}; return ['inPos', 'outPos'].some(function (ph) { return pr[ph] && pr[ph].status === 'confirmed'; }) || !!(pr.traits && pr.traits.length); }
  function name(p) { return p.ja || (p.en.length > 22 && p.short ? p.short : p.en); }
  function sub(p) { return name(p) !== p.en ? p.en : ''; }
  function age(p) { return N5.age(p.born); }

  /* ---------- list ---------- */
  function typeLine(p) {
    var pr = p.profile; if (!pr) return null;
    var parts = [];
    ['inPos', 'outPos'].forEach(function (ph) {
      var x = pr[ph]; if (!x || !x.role) return;
      var jr = N5.roleJa(N5.phaseGroup(pr, ph), ph, x.role) || x.role, fg = N5.phaseGroup(pr, ph);
      if (fg && fg !== p.group) jr = (GROUP_JA[fg] || fg) + 'の' + jr;
      if (parts.length) parts.push(' ／ ');
      parts.push(x.status === 'proxy_candidate' ? el('span', { class: 'prov', text: jr }) : jr);
    });
    if (!parts.length) return null;
    var cand = ['inPos', 'outPos'].some(function (ph) { return pr[ph] && pr[ph].role && pr[ph].status === 'proxy_candidate'; });
    var line = el('span', { class: 'lg-type' }, parts);
    if (cand) line.appendChild(el('i', { text: '暫定' }));
    return line;
  }
  function n5pill() { return el('span', { class: 'lg-n5', title: 'N5がXで紹介した選手', text: 'N5紹介' }); }
  function row(p, rank) {
    var a = age(p), s = SORTS[f.sort], n = p.now;
    var val = p.ext ? null : s.v ? el('span', { class: 'lg-val' }, el('b', { text: f.sort === 'xg' || f.sort === 'xa' ? dec(s.v(p)) : String(s.v(p)) }), el('small', { text: s.label }))
      : el('span', { class: 'lg-val' }, el('b', { text: n.g + ' / ' + n.a }), el('small', { text: 'G / A' }));
    var meta = p.ext ? [sub(p), clubJa(p), p.league, a == null ? '' : a + '歳'] : [sub(p), clubJa(p), a == null ? '' : a + '歳', n.ap + '試合'];
    var b = el('a', { class: 'lg-row', href: href(p) },
      rank ? el('span', { class: 'lg-rank', text: String(rank) }) : null,
      el('span', { class: 'lg-pos', text: p.pos || '—' }),
      el('span', { class: 'lg-name' }, el('b', null, el('span', { text: name(p) }), p.intro ? n5pill() : null),
        el('small', { text: meta.filter(Boolean).join('・') }), typeLine(p)),
      val);
    b.style.setProperty('--club', colorOf(p));
    return el('li', null, b);
  }
  function renderClubs() {
    var n = {}; all.forEach(function (p) { if (!p.ext) n[p.club] = (n[p.club] || 0) + 1; });
    $('lgClubs').replaceChildren.apply($('lgClubs'), clubs.map(function (c) {
      var b = el('button', { type: 'button', class: 'lg-club', 'aria-pressed': f.club === c.key ? 'true' : 'false', onclick: function () { f.club = f.club === c.key ? '' : c.key; $('lgClub').value = f.club; renderList(); } },
        el('span', { class: 'lg-club-n', text: c.ja }), el('b', { text: String(n[c.key] || 0) }));
      b.style.setProperty('--club', clubColor(c.key));
      return b;
    }));
  }
  /* "Find by type": four filters, each usable alone or with any of the others, in any order:
     position group, role in possession, role out of possession, traits (several = all of them).
     A count is how many players would match if that chip were picked, given the other picks. */
    function typeMatch(p, skip) {
    var pr = p.profile;
    if (skip !== 'group' && f.group && p.group !== f.group) return false;
    if (skip !== 'inPos' && f.inPos && !hasRole(p, 'inPos', f.inPos)) return false;
    if (skip !== 'outPos' && f.outPos && !hasRole(p, 'outPos', f.outPos)) return false;
    if (skip !== 'traits') for (var i = 0; i < f.traits.length; i++) if (traitsOf(p).indexOf(f.traits[i]) < 0) return false;
    return true;
  }
  function traitsOf(p) { return ((p.profile || {}).traits || []).concat(p.traitCand); }
  function rolesOf(p, ph) { var x = (p.profile || {})[ph], g = N5.phaseGroup(p.profile, ph); return x && x.role && g ? [x.role, x.secondary].filter(Boolean).map(function (r) { return g + '|' + r; }) : []; }
  /* A role key is "group|English role". */
  function roleLabel(ph, key) { var i = key.indexOf('|'), g = key.slice(0, i), r = key.slice(i + 1); return (N5.roleJa(g, ph, r) || r); }
  function roleGrp(key) { return GROUP_JA[key.slice(0, key.indexOf('|'))] || ''; }
  /* Each facet is a button that opens the wheel picker (window.N5Wheel, index.html). */
  function facet(key, title, values, labelOf, picked, onPick, grpOf) {
    var typed = all.filter(function (p) { return p.profile && typeMatch(p, key); }), n = {};
    typed.forEach(function (p) { values(p).forEach(function (v, i, a) { if (a.indexOf(v) === i) n[v] = (n[v] || 0) + 1; }); });
    var keys = Object.keys(n);
    if (key === 'group') keys.sort(function (a, b) { return N5.ROLE_GROUPS.indexOf(a) - N5.ROLE_GROUPS.indexOf(b); });
    else if (key === 'traits') keys.sort(function (a, b) { return a.localeCompare(b); });
    else keys.sort(function (a, b) {
      var ga = N5.ROLE_GROUPS.indexOf(a.slice(0, a.indexOf('|'))), gb = N5.ROLE_GROUPS.indexOf(b.slice(0, b.indexOf('|')));
      return ga - gb || (n[b] || 0) - (n[a] || 0) || labelOf(a).localeCompare(labelOf(b), 'ja');
    });
    var v = picked[0] || '';
    return el('button', { type: 'button', class: 'pk' + (v ? ' on' : '') + (key === 'traits' ? ' wide' : ''), onclick: function () {
      window.N5Wheel.pick({ title: title, total: typed.length, value: v, onPick: function (x) { onPick(x, !x); renderList(); },
        items: keys.map(function (k) { return { value: k, label: labelOf(k), grp: grpOf ? grpOf(k) : '', sub: grpOf ? k.slice(k.indexOf('|') + 1) : (labelOf(k) !== k ? k : ''), n: n[k] }; }) });
    } }, el('small', { text: title }), el('b', { text: v ? (grpOf ? grpOf(v) + '：' : '') + labelOf(v) : 'すべて' }));
  }
  function renderTypes() {
    var any = f.group || f.inPos || f.outPos || f.traits.length;
    var out = [
      el('div', { class: 'lg-pks' },
        facet('group', 'ポジション', function (p) { return p.group ? [p.group] : []; }, function (g) { return GROUP_JA[g] || g; }, f.group ? [f.group] : [],
          function (v) { f.group = v; }),
        facet('inPos', '保持ロール', function (p) { return rolesOf(p, 'inPos'); }, function (r) { return roleLabel('inPos', r); }, f.inPos ? [f.inPos] : [],
          function (v) { f.inPos = v; }, roleGrp),
        facet('outPos', '非保持ロール', function (p) { return rolesOf(p, 'outPos'); }, function (r) { return roleLabel('outPos', r); }, f.outPos ? [f.outPos] : [],
          function (v) { f.outPos = v; }, roleGrp),
        facet('traits', '特性', traitsOf, function (t) { return t; }, f.traits, function (v) { f.traits = v ? [v] : []; })),
      el('p', { class: 'lg-hint', text: 'どれか1つだけでも、組み合わせても絞り込めます。回して選ぶと、その人数が出ます。' }),
      any ? el('div', { class: 'lg-types-foot' },
        el('p', { class: 'lg-sel', text: typeLabel() }),
        el('button', { type: 'button', class: 'btn primary', text: filtered().length + '人を見る',
          onclick: function () { $('lgCount').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }),
        el('button', { type: 'button', class: 'lg-clear', text: 'タイプの条件をすべて解除', onclick: function () { f.group = f.inPos = f.outPos = ''; f.traits = []; renderList(); } })) : null,
      el('a', { class: 'lg-guide-link', href: 'glossary.html', text: 'それぞれのタイプの意味（用語集）→' })
    ];
    $('lgTypes').replaceChildren.apply($('lgTypes'), out.filter(Boolean));
  }
  function typeLabel() {
    var l = [];
    if (f.group) l.push(GROUP_JA[f.group] || f.group);
    if (f.inPos) l.push(roleGrp(f.inPos) + ' ' + roleLabel('inPos', f.inPos) + '（保持）');
    if (f.outPos) l.push(roleGrp(f.outPos) + ' ' + roleLabel('outPos', f.outPos) + '（非保持）');
    return l.concat(f.traits).join(' × ');
  }
  /* The three things this page is for. The example for "similar players" is the latest introduced player with a type. */
  function renderUses() {
    var ex = all.filter(function (p) { return p.intro && p.profile; }).sort(function (a, b) { return a.intro.postedAt < b.intro.postedAt ? 1 : -1; })[0]
      || all.filter(isFormal).sort(function (a, b) { return b.now.min - a.now.min; })[0];
    function use(n, title, text, attrs) {
      return el(attrs.href ? 'a' : 'button', Object.assign({ class: 'lg-use' }, attrs.href ? {} : { type: 'button' }, attrs),
        el('span', { class: 'lg-use-n', text: n }), el('span', null, el('b', { text: title }), el('small', { text: text })));
    }
    $('lgUses').replaceChildren(
      use('1', 'タイプから探す', 'ポジション・ロール・特性を、どれからでも組み合わせて絞り込み', { onclick: function () { $('lgTypes').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }),
      ex ? use('2', '似た選手を見つける', '選手ページの下に近いタイプの選手。例：' + name(ex), { href: href(ex) }) : null,
      introCount ? use('3', 'N5が紹介した選手', 'Xで紹介した' + introCount + '人に印。毎日増えます', { 'aria-pressed': f.intro ? 'true' : 'false', onclick: function () { setIntro(!f.intro); } }) : null);
  }
  function setIntro(on) {
    f.intro = on;
    if (on && f.sort === 'club') f.sort = 'recent';
    if (!on && f.sort === 'recent') f.sort = 'club';
    $('lgSort').value = f.sort;
    renderList();
  }
  function fill(id, label, opts) {
    var s = $(id), cur = s.value;
    s.replaceChildren.apply(s, (label ? [el('option', { value: '', text: label })] : []).concat(opts.map(function (o) { return el('option', { value: o[0], text: o[1] }); })));
    s.value = cur || (label ? '' : opts[0][0]);
  }
  function renderSelects() {
    fill('lgClub', 'クラブ：すべて', clubs.map(function (c) { return [c.key, c.ja]; }));
    fill('lgPos', 'ポジション：すべて', POS.map(function (g) { return [g, POS_JA[g]]; }));
    fill('lgSort', '', Object.keys(SORTS).map(function (k) { return [k, '並び：' + SORTS[k].label]; }));
  }
  function renderList() {
    renderUses(); renderTypes(); renderClubs();
    ['lgClub', 'lgPos'].forEach(function (id) { $(id).classList.toggle('on', !!$(id).value); });
    $('lgSort').value = f.sort;
    $('lgTyped').setAttribute('aria-pressed', f.typed ? 'true' : 'false');
    $('lgIntro').setAttribute('aria-pressed', f.intro ? 'true' : 'false');
    var pl = all.filter(function (p) { return !p.ext; }), typed = all.filter(function (p) { return p.profile; }).length;
    $('lgStat').textContent = pl.length ? 'プレミア ' + pl.length + '人・タイプ分け済み ' + typed + '人・N5紹介 ' + introCount + '人' + (L.asof ? '（' + L.asof + '時点）' : '') : '';
    var list = filtered(), s = SORTS[f.sort], items = [], last = null;
    if (s.v) list = list.filter(function (p) { return !p.ext; });
    function cidx(p) { return p.ext ? 999 : clubIdx[p.club]; }
    function byClub(a, b) { return cidx(a) - cidx(b) || POS.indexOf(a.pos) - POS.indexOf(b.pos) || a.en.localeCompare(b.en); }
    if (s.v) list.sort(function (a, b) { return s.v(b) - s.v(a) || b.now.min - a.now.min || a.en.localeCompare(b.en); });
    else if (f.sort === 'recent') list.sort(function (a, b) { var x = a.intro ? a.intro.postedAt : '', y = b.intro ? b.intro.postedAt : ''; return x === y ? byClub(a, b) : (x < y ? 1 : -1); });
    else list.sort(byClub);
    var shown = list.slice(0, s.v ? 100 : 1000);
    shown.forEach(function (p, i) {
      if (f.sort === 'club') {
        var k = p.ext ? '~ext' : p.club;
        if (k !== last) { last = k; items.push(el('li', { class: 'lg-sep', text: p.ext ? 'N5紹介選手（プレミア以外）' : clubBy[p.club].ja + '　' + clubBy[p.club].en })); }
      }
      items.push(row(p, s.v ? i + 1 : 0));
    });
    $('lgList').replaceChildren.apply($('lgList'), items);
    var empty = $('lgEmpty');
    empty.hidden = !!list.length;
    empty.textContent = !all.length ? '選手データを準備中です。毎日の自動更新で、20クラブの全選手が入ります。' : '条件に合う選手がいません。';
    var label = [];
    if (typeLabel()) label.push(typeLabel());
    if (f.intro) label.push('N5紹介');
    $('lgCount').textContent = all.length ? (label.length ? label.join('・') + '：' : '') + list.length + '人' + (s.v && list.length > 100 ? '（上位100人を表示）' : '') : '';
  }

  /* ---------- player page ---------- */
  var hist = null, histLoading = null;
  function loadHistory() {
    if (hist || histLoading) return histLoading;
    histLoading = fetch('league-history.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { hist = d && typeof d === 'object' ? d : { players: {} }; }, function () { hist = { players: {}, failed: true }; });
    return histLoading;
  }
  function tile(v, label, big) { return el('div', { class: 'lg-tile' + (big ? ' big' : '') }, el('b', { text: String(v) }), el('span', { text: label })); }
  function seasonBox(p) {
    var n = p.now, gk = p.pos === 'GK';
    var top = [tile(n.ap, '出場', 1), tile(n.st, '先発', 1), gk ? tile(n.sv, 'セーブ', 1) : tile(n.g, 'ゴール', 1), gk ? tile(n.gc, '失点', 1) : tile(n.a, 'アシスト', 1)];
    var sub = [tile(n.min.toLocaleString('ja-JP'), '出場時間（分）'), gk ? tile(n.g + n.a, 'G+A') : tile(dec(n.xg), 'xG'), tile(dec(n.xa), 'xA'), tile(n.yc + ' / ' + n.rc, '警告 / 退場')];
    if (gk) sub.splice(2, 1);
    var box = el('section', { class: 'lg-box' },
      el('div', { class: 'lg-box-h' }, el('span', { class: 'hl', text: 'SEASON ' + (L.season || '') }), el('small', { text: 'プレミアリーグ' })),
      el('div', { class: 'lg-tiles' }, top), el('div', { class: 'lg-tiles sub' }, sub));
    if (!gk) {
      box.append(el('div', { class: 'lg-sublabel', text: '90分あたり' }),
        el('div', { class: 'lg-tiles sub' }, [tile(per90(n.g, n.min), 'G'), tile(per90(n.a, n.min), 'A'), tile(per90(n.xg, n.min), 'xG'), tile(per90(n.xa, n.min), 'xA')]));
      if (n.tk != null || n.rec != null || n.cbi != null) {
        var d = [];
        if (n.tk != null) d.push(tile(n.tk, 'タックル'));
        if (n.rec != null) d.push(tile(n.rec, 'ボール奪取（リカバリー）'));
        if (n.cbi != null) d.push(tile(n.cbi, 'クリア・ブロック・インターセプト'));
        box.append(el('div', { class: 'lg-sublabel', text: '守備の内訳' }), el('div', { class: 'lg-tiles sub' }, d));
      }
    }
    box.append(el('p', { class: 'lg-fine', text: '90分あたりは出場90分以上の選手だけ表示します。シュート数・キーパス（決定機創出）はFPL公式データにないため載せていません。' }));
    return box;
  }
  function roleBox(p) {
    var pr = p.profile;
    var head = el('div', { class: 'lg-box-h' }, el('span', { class: 'hl', text: 'ROLE & TRAITS' }), el('small', { text: 'タイプ分け' }), el('a', { class: 'lg-guide-link', href: 'glossary.html', text: '分類の見方 →' }));
    if (!pr) return el('section', { class: 'lg-box' }, head, el('p', { class: 'lg-muted', text: 'この選手のタイプ分けはまだ登録されていません。' }));
    function phase(label, x, ph) {
      if (!x) return el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label', text: label }), el('div', { class: 'rt-held', text: '未登録' }));
      if (!x.role) return el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label', text: label }), el('div', { class: 'rt-held', text: x.status === 'not_applicable' ? '対象外' : '判定保留' }));
      var pg = N5.phaseGroup(pr, ph), ja = N5.roleJa(pg, ph, x.role), ja2 = x.secondary ? N5.roleJa(pg, ph, x.secondary) : '';
      var cand = x.status === 'proxy_candidate';
      return el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label' }, label,
          cand ? el('span', { class: 'lg-cand', text: '暫定' + (p.conf[ph] ? '・信頼度 ' + p.conf[ph] : '') }) : null),
        el('div', { class: 'rt-role' + (cand ? ' cand' : '') }, el('a', { class: 'lg-gl', href: glRole(pg, ph, x.role), text: x.role })),
        ja ? el('div', { class: 'rt-ja', text: ja }) : null,
        x.secondary ? el('div', { class: 'rt-sub' }, '＋ ', el('a', { class: 'lg-gl', href: glRole(pg, ph, x.secondary), text: x.secondary }), ja2 ? el('span', { class: 'rt-ja', text: '（' + ja2 + '）' }) : null) : null);
    }
    return el('section', { class: 'lg-box' }, head,
      el('div', { class: 'rt' }, phase('IN POSSESSION', pr.inPos, 'inPos'), phase('OUT OF POSSESSION', pr.outPos, 'outPos'),
        pr.traits.length || p.traitCand.length ? el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label' }, 'TRAITS', !pr.traits.length ? el('span', { class: 'lg-cand', text: '暫定' }) : null),
          el('div', { class: 'tags' }, pr.traits.map(function (t) { return el('a', { class: 'tag lg-gl' + (N5.findTrait(t) ? '' : ' unk'), href: glTrait(t), text: t }); })
            .concat(p.traitCand.map(function (t) { return el('a', { class: 'tag lg-tag-cand lg-gl', href: glTrait(t), title: '暫定', text: t }); })))) : null,
        pr.note ? el('p', { class: 'rt-note', text: pr.note }) : null),
      hasCand(p) ? el('p', { class: 'lg-fine', text: '色の違う「暫定」のロールは、判定の条件（900分以上など）を満たさない数値から出した仮のものです。' + (p.typeAsof ? '（' + fmtDate(p.typeAsof) + '時点）' : '') }) : null);
  }
  function hasCand(p) {
    var pr = p.profile || {};
    return p.traitCand.length || ['inPos', 'outPos'].some(function (ph) { return pr[ph] && pr[ph].status === 'proxy_candidate'; });
  }
  function historyBox(p) {
    var head = el('div', { class: 'lg-box-h' }, el('span', { class: 'hl', text: 'PAST SEASONS' }), el('small', { text: '過去のプレミアリーグ成績' }));
    var box = el('section', { class: 'lg-box' }, head);
    if (!hist) { box.append(el('p', { class: 'lg-muted', text: '読み込み中…' })); return box; }
    var cols = hist.cols || [], rows = ((hist.players || {})[p.fpl] || []).filter(Array.isArray);
    if (!rows.length) { box.append(el('p', { class: 'lg-muted', text: hist.failed ? '過去の成績を読み込めませんでした。' : 'プレミアリーグでの過去の出場記録はありません。' })); return box; }
    function c(r, k) { var i = cols.indexOf(k); return i < 0 ? 0 : r[i]; }
    var gk = p.pos === 'GK';
    var spec = gk ? [['min', '時間'], ['st', '先発'], ['sv', 'セーブ'], ['gc', '失点']]
      : [['min', '時間'], ['st', '先発'], ['g', 'G'], ['a', 'A'], ['xg', 'xG'], ['xa', 'xA']];
    var tot = {};
    function cell(k, v, season) {
      if (k === 'xg' || k === 'xa') return season && season < '2022/23' ? '–' : dec(v);
      if (k === 'min') return Number(v || 0).toLocaleString('ja-JP');
      if (k === 'st' && season && season < '2022/23' && !v) return '–';
      return String(v || 0);
    }
    var per = false;
    function pcell(k, r, season) {
      var m = +c(r, 'min') || 0;
      if (k === 'xg' || k === 'xa') return season && season < '2022/23' ? '–' : per90(+c(r, k) || 0, m);
      return per90(+c(r, k) || 0, m);
    }
    var P90 = { g: 1, a: 1, xg: 1, xa: 1 };
    var wrap = el('div', { class: 'lg-tablewrap' });
    var modeBtns = [['合計', false], ['90分あたり', true]].map(function (m) {
      var b = el('button', { type: 'button', class: 'lg-mode', text: m[0] });
      b.addEventListener('click', function () { per = m[1]; draw(); });
      return b;
    });
    function draw() {
      tot = {};
      modeBtns.forEach(function (b, i) { b.classList.toggle('is-on', (i === 1) === per); b.setAttribute('aria-pressed', String((i === 1) === per)); });
      var body = rows.slice().reverse().map(function (r) {
        var season = String(c(r, 'season') || '');
        spec.forEach(function (s) { tot[s[0]] = (tot[s[0]] || 0) + (+c(r, s[0]) || 0); });
        return el('tr', null, el('th', { text: season }), spec.map(function (s) {
          return el('td', { text: per && P90[s[0]] ? pcell(s[0], r, season) : cell(s[0], c(r, s[0]), season) });
        }));
      });
      var foot = el('tr', { class: 'tot' }, el('th', { text: '通算' }), spec.map(function (s) {
        var k = s[0];
        if (per && P90[k]) return el('td', { text: per90(tot[k], tot.min) });
        return el('td', { text: k === 'xg' || k === 'xa' ? dec(tot[k]) : k === 'min' ? tot.min.toLocaleString('ja-JP') : String(tot[k]) });
      }));
      wrap.replaceChildren(el('table', { class: 'lg-table' },
        el('thead', null, el('tr', null, el('th', { text: 'シーズン' }), spec.map(function (s) { return el('th', { text: per && P90[s[0]] ? s[1] + '/90' : s[1] }); }))),
        el('tbody', null, body), el('tfoot', null, foot)));
    }
    draw();
    if (!gk) box.append(el('div', { class: 'lg-modes' }, modeBtns));
    box.append(wrap,
      el('p', { class: 'lg-fine', text: 'プレミアリーグの成績だけです（他リーグ・カップ戦は含みません）。xG・xAと先発数は2022/23以降のみ。クラブ名はFPL公式データにないため載せていません。' }));
    return box;
  }
  /* Players of a similar type, sharing a role in possession or out of possession.
     Score: same main role in possession 3, out of possession 2, a secondary role in common 1, each trait in common 1. */
  function similar(p, max) {
    var pr = p.profile; if (!pr) return [];
    var tr = (pr.traits || []).concat(p.traitCand);
    return all.filter(function (q) { return q !== p && q.profile; }).map(function (q) {
      var qp = q.profile, sc = 0, why = [];
      [['inPos', 3, '保持'], ['outPos', 2, '非保持']].forEach(function (ph) {
        var a = rolesOf(p, ph[0]), b = rolesOf(q, ph[0]);
        if (a.length && b.length && a[0] === b[0]) { sc += ph[1]; why.push(ph[2] + 'が同じ'); }
        else if (a.some(function (r) { return b.indexOf(r) >= 0; })) { sc += 1; why.push(ph[2] + 'が近い'); }
      });
      var common = (qp.traits || []).concat(q.traitCand).filter(function (t, i, arr) { return tr.indexOf(t) >= 0 && arr.indexOf(t) === i; });
      if (common.length) { sc += common.length; why.push('特性 ' + common.join('・')); }
      return { q: q, sc: sc, why: why };
    }).filter(function (x) { return x.sc >= 2 && x.why.some(function (w) { return /同じ|近い/.test(w); }); })
      .sort(function (a, b) { return b.sc - a.sc || (b.q.intro ? 1 : 0) - (a.q.intro ? 1 : 0) || isFormal(b.q) - isFormal(a.q) || b.q.now.min - a.q.now.min; })
      .slice(0, max || 8);
  }
  function similarBox(p) {
    if (!p.profile) return null;
    var list = similar(p, 8);
    var head = el('div', { class: 'lg-box-h' }, el('span', { class: 'hl', text: 'SIMILAR' }), el('small', { text: '似たタイプの選手' }));
    if (!list.length) return el('section', { class: 'lg-box' }, head, el('p', { class: 'lg-muted', text: '同じタイプの選手はまだ見つかっていません。' }));
    return el('section', { class: 'lg-box' }, head,
      el('ul', { class: 'lg-list lg-sim' }, list.map(function (x) {
        var q = x.q, b = el('a', { class: 'lg-row', href: href(q) },
          el('span', { class: 'lg-pos', text: q.pos || '—' }),
          el('span', { class: 'lg-name' }, el('b', null, el('span', { text: name(q) }), q.intro ? n5pill() : null),
            el('small', { text: [clubJa(q), q.ext ? q.league : ''].filter(Boolean).join('・') }), typeLine(q),
            el('span', { class: 'lg-why', text: x.why.join('・') })));
        b.style.setProperty('--club', colorOf(q));
        return el('li', null, b);
      })),
      el('p', { class: 'lg-fine', text: '同じ区分のロール（ポジション別）と特性が重なる選手です。' }));
  }
  function introBox(p) {
    if (!p.intro) return null;
    return el('a', { class: 'lg-intro', href: '#' + encodeURIComponent(p.intro.slug) },
      el('span', { class: 'lg-n5', text: 'N5紹介' }),
      el('span', null, el('b', { text: 'N5が紹介した選手' }), el('small', { text: (p.intro.postedAt ? fmtDate(p.intro.postedAt.slice(0, 10)) + '・' : '') + 'スカウトノートと市場価値を見る' })),
      el('i', { 'aria-hidden': 'true', text: '›' }));
  }
  function renderPlayer(p) {
    var a = age(p), c = p.ext ? null : clubBy[p.club];
    var facts = [
      ['クラブ', clubJa(p)], ['リーグ', p.ext ? p.league : ''], ['ポジション', p.pos + (p.roles.length ? '（' + p.roles.join('・') + '）' : '')],
      ['背番号', p.no == null ? '' : String(p.no)], ['年齢', a == null ? '' : a + '歳（' + fmtDate(p.born) + '）'], ['加入', fmtDate(p.joined)]
    ].filter(function (x) { return x[1]; });
    var top = p.ext ? [p.league, p.group ? GROUP_JA[p.group] : ''] : [c.en, p.pos, p.no != null ? '#' + p.no : ''];
    var page = el('div', { class: 'lg-player' },
      el('a', { class: 'lg-back', href: '#premier' }, '← 一覧に戻る'),
      el('header', { class: 'lg-ph-head' },
        el('div', { class: 'lg-ph-grp', text: top.filter(Boolean).join(' · ').toUpperCase() }),
        el('h1', { text: name(p) }), sub(p) ? el('div', { class: 'lg-ph-en', text: p.en }) : null),
      introBox(p),
      el('dl', { class: 'ftable' }, facts.map(function (x) { return el('div', null, el('dt', { text: x[0] }), el('dd', { text: x[1] })); })),
      roleBox(p), similarBox(p),
      p.ext ? null : seasonBox(p), p.ext ? null : historyBox(p),
      p.ext ? el('p', { class: 'lg-fine', text: 'プレミアリーグ以外の選手なので、スタッツは載せていません。' })
        : el('p', { class: 'lg-fine', text: 'データ：Fantasy Premier League（プレミアリーグ公式）' + (L.asof ? '・' + L.asof + '時点' : '') }));
    page.style.setProperty('--club', colorOf(p));
    $('lgPage').replaceChildren(page);
  }

  /* ---------- show / hide, addresses ---------- */
  function others() { return Array.prototype.slice.call(document.querySelectorAll('.view')).filter(function (v) { return v !== view; }); }
  function show() {
    others().forEach(function (v) { v.hidden = true; });
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.remove('is-on'); b.removeAttribute('aria-current'); });
    view.hidden = false;
  }
  function route() {
    var h = decodeURIComponent(location.hash || '');
    var m = /^#premier(?:\/(.+))?$/.exec(h);
    if (!m) return false;
    show();
    var p = m[1] ? byId[m[1]] : null;
    $('lgListWrap').hidden = !!p; $('lgPage').hidden = !p;
    if (p) {
      renderPlayer(p);
      if (!hist) loadHistory().then(function () { if (location.hash === '#premier/' + encodeURIComponent(p.id) || decodeURIComponent(location.hash) === '#premier/' + p.id) renderPlayer(p); });
      try { window.scrollTo(0, 0); } catch (e) {}
    } else renderList();
    return true;
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-goto]') : null;
    if (t && !view.hidden) { view.hidden = true; try { if (/^#premier/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch (e2) {} }
    var o = e.target.closest ? e.target.closest('[data-open="premier"]') : null;
    if (o) { if (location.hash === '#premier') route(); else location.hash = 'premier'; try { window.scrollTo(0, 0); } catch (e3) {} }
  });
  $('lgQ').addEventListener('input', function () { f.q = this.value; renderList(); });
  $('lgClub').addEventListener('change', function () { f.club = this.value; renderList(); });
  $('lgPos').addEventListener('change', function () { f.pos = this.value; renderList(); });
  $('lgSort').addEventListener('change', function () { f.sort = this.value; renderList(); });
  $('lgTyped').addEventListener('click', function () { f.typed = !f.typed; renderList(); });
  $('lgIntro').addEventListener('click', function () { setIntro(!f.intro); });
  $('lgReset').addEventListener('click', function () {
    f = fresh();
    $('lgQ').value = ''; ['lgClub', 'lgPos'].forEach(function (id) { $(id).value = ''; }); $('lgSort').value = 'club';
    renderList();
  });
  var src = $('lgSrc');
  if (src) src.replaceChildren.apply(src, (L.sources || []).map(function (s) {
    return el('li', null, /^https:\/\//.test(s.url || '') ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.label || s.url }) : s.label);
  }));
  $('lgSeason').textContent = 'Premier League ' + (L.season || '');
  renderSelects();
  route();
  try { window.dispatchEvent(new Event('n5-types')); } catch (e) {}
})();
