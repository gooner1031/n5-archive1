/* Premier League 2026/27: every player's stats and role type (view-league).
   league.js        window.N5_LEAGUE (FPL roster and this season's stats, updated daily by .github/workflows/pl-stats.yml)
   league-types.js  window.N5_LEAGUE_TYPES (role types from the table, scripts/import_league.py), keyed by FPL code
   league-history.json  past Premier League seasons, loaded when a player page opens
   Addresses: #premier (list), #premier/<player id> (player page). Uses N5 (index.html) for the role dictionary. */
(function () {
  var L = window.N5_LEAGUE, N5 = window.N5, T = (window.N5_LEAGUE_TYPES || {}).types || {};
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
      id: str(d.id, 80), fpl: String(d.fpl || ''), en: str(d.en), short: str(d.short), ja: str(t.ja), club: d.club,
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
      pr.inPos && [pr.inPos.role, pr.inPos.secondary, N5.roleJa(p.group, 'inPos', pr.inPos.role)].join(' '),
      pr.outPos && [pr.outPos.role, pr.outPos.secondary, N5.roleJa(p.group, 'outPos', pr.outPos.role)].join(' '),
      (pr.traits || []).concat(p.traitCand).join(' ')].join(' '));
    return p;
  });
  var byId = {}; all.forEach(function (p) { byId[p.id] = p; });

  var SORTS = {
    club: { label: 'クラブ順', v: null },
    g: { label: 'ゴール', v: function (p) { return p.now.g; } },
    a: { label: 'アシスト', v: function (p) { return p.now.a; } },
    ga: { label: 'G+A', v: function (p) { return p.now.g + p.now.a; } },
    min: { label: '出場時間', v: function (p) { return p.now.min; } },
    xg: { label: 'xG', v: function (p) { return p.now.xg; } },
    xa: { label: 'xA', v: function (p) { return p.now.xa; } }
  };
  var f = { q: '', club: '', pos: '', role: '', typed: false, sort: 'club' };

  function roles(p) {
    var pr = p.profile || {}, r = [];
    ['inPos', 'outPos'].forEach(function (ph) { var x = pr[ph]; if (x && x.role) { r.push(x.role); if (x.secondary) r.push(x.secondary); } });
    return r;
  }
  function filtered() {
    var q = fold(f.q).split(/\s+/).filter(Boolean);
    return all.filter(function (p) {
      if (f.club && p.club !== f.club) return false;
      if (f.pos && p.pos !== f.pos) return false;
      if (f.role && roles(p).indexOf(f.role) < 0) return false;
      if (f.typed && !p.profile) return false;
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
  function row(p, rank) {
    var a = age(p), s = SORTS[f.sort], n = p.now;
    var val = s.v ? el('span', { class: 'lg-val' }, el('b', { text: f.sort === 'xg' || f.sort === 'xa' ? dec(s.v(p)) : String(s.v(p)) }), el('small', { text: s.label }))
      : el('span', { class: 'lg-val' }, el('b', { text: n.g + ' / ' + n.a }), el('small', { text: 'G / A' }));
    var b = el('a', { class: 'lg-row', href: '#premier/' + encodeURIComponent(p.id) },
      rank ? el('span', { class: 'lg-rank', text: String(rank) }) : null,
      el('span', { class: 'lg-pos', text: p.pos || '—' }),
      el('span', { class: 'lg-name' }, el('b', { text: name(p) }),
        el('small', { text: [sub(p), clubBy[p.club].ja, a == null ? '' : a + '歳', n.ap + '試合'].filter(Boolean).join('・') })),
      p.profile ? el('span', { class: 'lg-typed' + (hasCand(p) && !isFormal(p) ? ' cand' : ''), title: isFormal(p) ? 'タイプ分けあり' : 'タイプ分け候補あり', text: isFormal(p) ? 'TYPE' : '候補' }) : null,
      val);
    b.style.setProperty('--club', clubColor(p.club));
    return el('li', null, b);
  }
  function renderClubs() {
    var n = {}; all.forEach(function (p) { n[p.club] = (n[p.club] || 0) + 1; });
    $('lgClubs').replaceChildren.apply($('lgClubs'), clubs.map(function (c) {
      var b = el('button', { type: 'button', class: 'lg-club', 'aria-pressed': f.club === c.key ? 'true' : 'false', onclick: function () { f.club = f.club === c.key ? '' : c.key; $('lgClub').value = f.club; renderList(); } },
        el('span', { class: 'lg-club-n', text: c.ja }), el('b', { text: String(n[c.key] || 0) }));
      b.style.setProperty('--club', clubColor(c.key));
      return b;
    }));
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
    var seen = {}, opts = [];
    N5.ROLE_GROUPS.forEach(function (g) {
      ['inPos', 'outPos'].forEach(function (ph) { N5.ROLES[g][ph].forEach(function (r) { if (!seen[r[0]]) { seen[r[0]] = 1; opts.push([r[0], r[0] + '（' + r[1] + '）']); } }); });
    });
    fill('lgRole', 'ロール：すべて', opts);
  }
  function renderList() {
    renderClubs();
    ['lgClub', 'lgPos', 'lgRole'].forEach(function (id) { $(id).classList.toggle('on', !!$(id).value); });
    $('lgTyped').setAttribute('aria-pressed', f.typed ? 'true' : 'false');
    var typed = all.filter(function (p) { return p.profile; }).length;
    $('lgStat').textContent = all.length ? '登録 ' + all.length + '人・タイプ分け済み ' + typed + '人' + (L.asof ? '（' + L.asof + '時点）' : '') : '';
    var list = filtered(), s = SORTS[f.sort], items = [], last = '';
    if (s.v) list.sort(function (a, b) { return s.v(b) - s.v(a) || b.now.min - a.now.min || a.en.localeCompare(b.en); });
    else list.sort(function (a, b) { return clubIdx[a.club] - clubIdx[b.club] || POS.indexOf(a.pos) - POS.indexOf(b.pos) || a.en.localeCompare(b.en); });
    var shown = list.slice(0, s.v ? 100 : 1000);
    shown.forEach(function (p, i) {
      if (!s.v && p.club !== last) { last = p.club; items.push(el('li', { class: 'lg-sep', text: clubBy[p.club].ja + '　' + clubBy[p.club].en })); }
      items.push(row(p, s.v ? i + 1 : 0));
    });
    $('lgList').replaceChildren.apply($('lgList'), items);
    var empty = $('lgEmpty');
    empty.hidden = !!list.length;
    empty.textContent = !all.length ? '選手データを準備中です。毎日の自動更新で、20クラブの全選手が入ります。' : '条件に合う選手がいません。';
    $('lgCount').textContent = all.length ? list.length + '人' + (s.v && list.length > 100 ? '（上位100人を表示）' : '') : '';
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
      var ja = N5.roleJa(pr.group, ph, x.role), ja2 = x.secondary ? N5.roleJa(pr.group, ph, x.secondary) : '';
      var cand = x.status === 'proxy_candidate';
      return el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label' }, label,
          cand ? el('span', { class: 'lg-cand', text: '候補' + (p.conf[ph] ? '・信頼度 ' + p.conf[ph] : '') }) : null),
        el('div', { class: 'rt-role' + (cand ? ' cand' : '') }, el('a', { class: 'lg-gl', href: glRole(pr.group, ph, x.role), text: x.role })),
        ja ? el('div', { class: 'rt-ja', text: ja }) : null,
        x.secondary ? el('div', { class: 'rt-sub' }, '＋ ', el('a', { class: 'lg-gl', href: glRole(pr.group, ph, x.secondary), text: x.secondary }), ja2 ? el('span', { class: 'rt-ja', text: '（' + ja2 + '）' }) : null) : null);
    }
    return el('section', { class: 'lg-box' }, head,
      el('div', { class: 'rt' }, phase('IN POSSESSION', pr.inPos, 'inPos'), phase('OUT OF POSSESSION', pr.outPos, 'outPos'),
        pr.traits.length || p.traitCand.length ? el('div', { class: 'rt-sec' }, el('div', { class: 'rt-label' }, 'TRAITS', !pr.traits.length ? el('span', { class: 'lg-cand', text: '候補' }) : null),
          el('div', { class: 'tags' }, pr.traits.map(function (t) { return el('a', { class: 'tag lg-gl' + (N5.findTrait(t) ? '' : ' unk'), href: glTrait(t), text: t }); })
            .concat(p.traitCand.map(function (t) { return el('a', { class: 'tag lg-tag-cand lg-gl', href: glTrait(t), title: '候補', text: t }); })))) : null,
        pr.note ? el('p', { class: 'rt-note', text: pr.note }) : null),
      hasCand(p) ? el('p', { class: 'lg-fine', text: '「候補」はスタッツからの暫定的な判定です。信頼度は判定の確かさの目安です。' + (p.typeAsof ? '（' + fmtDate(p.typeAsof) + '時点）' : '') }) : null);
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
  function renderPlayer(p) {
    var c = clubBy[p.club], a = age(p);
    var facts = [
      ['クラブ', c.ja], ['ポジション', p.pos + (p.roles.length ? '（' + p.roles.join('・') + '）' : '')],
      ['背番号', p.no == null ? '' : String(p.no)], ['年齢', a == null ? '' : a + '歳（' + fmtDate(p.born) + '）'], ['加入', fmtDate(p.joined)]
    ].filter(function (x) { return x[1]; });
    var page = el('div', { class: 'lg-player' },
      el('a', { class: 'lg-back', href: '#premier' }, '← 一覧に戻る'),
      el('header', { class: 'lg-ph-head' },
        el('div', { class: 'lg-ph-grp', text: (c.en + (p.pos ? ' · ' + p.pos : '') + (p.no != null ? ' · #' + p.no : '')).toUpperCase() }),
        el('h1', { text: name(p) }), sub(p) ? el('div', { class: 'lg-ph-en', text: p.en }) : null),
      el('dl', { class: 'ftable' }, facts.map(function (x) { return el('div', null, el('dt', { text: x[0] }), el('dd', { text: x[1] })); })),
      seasonBox(p), roleBox(p), historyBox(p),
      el('p', { class: 'lg-fine', text: 'データ：Fantasy Premier League（プレミアリーグ公式）' + (L.asof ? '・' + L.asof + '時点' : '') }));
    page.style.setProperty('--club', clubColor(p.club));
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
  $('lgRole').addEventListener('change', function () { f.role = this.value; renderList(); });
  $('lgSort').addEventListener('change', function () { f.sort = this.value; renderList(); });
  $('lgTyped').addEventListener('click', function () { f.typed = !f.typed; renderList(); });
  $('lgReset').addEventListener('click', function () {
    f = { q: '', club: '', pos: '', role: '', typed: false, sort: 'club' };
    $('lgQ').value = ''; ['lgClub', 'lgPos', 'lgRole'].forEach(function (id) { $(id).value = ''; }); $('lgSort').value = 'club';
    renderList();
  });
  var src = $('lgSrc');
  if (src) src.replaceChildren.apply(src, (L.sources || []).map(function (s) {
    return el('li', null, /^https:\/\//.test(s.url || '') ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.label || s.url }) : s.label);
  }));
  $('lgSeason').textContent = 'Premier League ' + (L.season || '');
  renderSelects();
  route();
})();
