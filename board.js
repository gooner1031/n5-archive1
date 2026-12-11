/* N5 掲示板。誰でもニックネームだけで書き込めます（裏では Firebase の匿名ログインを使い、連投制限に使います）。
   保存先は Firebase Firestore。設定は board-config.js、書き込みのルールは firestore.rules。
   設定がまだ無いときは、index.html にある「準備中」の案内をそのまま出します。 */
(function () {
  'use strict';
  var CONF = window.N5_BOARD || {};
  var SDK = 'https://www.gstatic.com/firebasejs/13.5.0/';
  var MAX_BODY = 500, MAX_NAME = 20, WAIT_SEC = 30, LIMIT = 100;
  var NAME_KEY = 'n5.board.name';
  var KINDS = { talk: '語り合う', request: '紹介リクエスト' };

  var view = document.getElementById('view-board');
  if (!view) return;

  /* ---------- 保存先（Firebase）。テストでは window.N5_BOARD_BACKEND で差し替えられます ---------- */
  function firebaseBackend(cfg) {
    var fs, au, db, auth;
    return {
      start: function (onPosts, onUser, onError) {
        return Promise.all([
          import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js'), import(SDK + 'firebase-auth.js')
        ]).then(function (m) {
          var app = m[0].initializeApp(cfg);
          fs = m[1]; au = m[2];
          db = fs.getFirestore(app); auth = au.getAuth(app);
          au.onAuthStateChanged(auth, function (u) {
            if (!u) { au.signInAnonymously(auth).catch(onError); onUser(null); return; }
            onUser({ uid: u.uid, anon: u.isAnonymous });
          });
          var q = fs.query(fs.collection(db, 'posts'), fs.orderBy('createdAt', 'desc'), fs.limit(LIMIT));
          fs.onSnapshot(q, function (snap) {
            var list = [];
            snap.forEach(function (d) {
              var x = d.data(), t = x.createdAt && x.createdAt.toDate ? x.createdAt.toDate() : new Date();
              list.push({ id: d.id, name: x.name, body: x.body, kind: x.kind, at: t });
            });
            onPosts(list);
          }, onError);
        });
      },
      post: function (p) {
        var u = auth.currentUser;
        if (!u) return Promise.reject(new Error('auth'));
        var b = fs.writeBatch(db), now = fs.serverTimestamp();
        b.set(fs.doc(db, 'rate', u.uid), { last: now });
        b.set(fs.doc(fs.collection(db, 'posts')), { name: p.name, body: p.body, kind: p.kind, uid: u.uid, createdAt: now });
        return b.commit();
      },
      remove: function (id) { return fs.deleteDoc(fs.doc(db, 'posts', id)); },
      login: function () { return au.signInWithPopup(auth, new au.GoogleAuthProvider()); },
      logout: function () { return au.signOut(auth); }
    };
  }

  var backend = window.N5_BOARD_BACKEND || (CONF.firebase ? firebaseBackend(CONF.firebase) : null);
  if (!backend) return; // 準備中の案内のまま

  /* ---------- 画面 ---------- */
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var css = document.createElement('style');
  css.textContent = [
    '.bd-form{display:flex;flex-direction:column;gap:10px}',
    '.bd-form input,.bd-form textarea{width:100%;border:1px solid var(--line-2);border-radius:var(--r-sm);background:var(--bg);padding:11px 12px;font-size:16px;line-height:1.6}',
    '.bd-form textarea{min-height:110px;resize:vertical}',
    '.bd-form label{font:700 12px/1 var(--sans);color:var(--text-2)}',
    '.bd-row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.bd-count{font:600 13px/1 var(--num);color:var(--text-3)}',
    '.bd-count.over{color:var(--red)}',
    '.bd-msg{margin:0;font-size:13px;color:var(--text-2);min-height:1em}',
    '.bd-msg.err{color:var(--red)}',
    '.bd-kinds{display:flex;gap:6px;flex-wrap:wrap}',
    '.bd-list{display:flex;flex-direction:column;gap:8px}',
    '.bd-post{background:var(--surface);border-radius:var(--r-md);box-shadow:var(--edge);padding:14px 16px}',
    '.bd-head{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-3)}',
    '.bd-name{font:700 14px/1.3 var(--sans);color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50%}',
    '.bd-kind{padding:2px 8px;border-radius:99px;background:var(--surface-2);color:var(--text-2);font:700 11px/1.5 var(--sans)}',
    '.bd-kind.request{background:var(--lime-soft);color:var(--ink)}',
    '.bd-time{margin-left:auto;white-space:nowrap}',
    '.bd-body{margin:8px 0 0;white-space:pre-wrap;word-break:break-word;font-size:15px;line-height:1.7}',
    '.bd-del{margin-top:8px;border:0;background:none;color:var(--red);font:700 12px/1 var(--sans);padding:6px 0}',
    '.bd-foot{display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px 0 10px;font-size:12px;color:var(--text-3)}',
    '.bd-link{border:0;background:none;color:var(--text-3);text-decoration:underline;font-size:12px;padding:6px}',
    '.bd-uid{font:500 11px/1.4 ui-monospace,monospace;user-select:all;word-break:break-all;color:var(--text-2)}'
  ].join('\n');
  document.head.appendChild(css);

  var savedName = '';
  try { savedName = localStorage.getItem(NAME_KEY) || ''; } catch (e) {}
  var kindButtons = function (attr, sel, withAll) {
    var keys = (withAll ? ['all'] : []).concat(Object.keys(KINDS));
    return keys.map(function (k) {
      return '<button class="chip" type="button" ' + attr + '="' + k + '" aria-pressed="' + (k === sel) + '">' + (k === 'all' ? 'すべて' : KINDS[k]) + '</button>';
    }).join('');
  };
  view.innerHTML =
    '<div class="page-head"><small>Board</small><h1>掲示板</h1><p>ニックネームだけで、誰でも書き込めます。紹介してほしい選手のリクエストもどうぞ。</p></div>' +
    '<form class="panel bd-form" id="bdForm" novalidate>' +
      '<div class="bd-kinds" role="group" aria-label="投稿の種類">' + kindButtons('data-bd-kind', 'talk') + '</div>' +
      '<label for="bdName">ニックネーム</label>' +
      '<input id="bdName" maxlength="' + MAX_NAME + '" autocomplete="nickname" placeholder="例：週末スカウト" value="' + esc(savedName) + '">' +
      '<label for="bdBody">本文</label>' +
      '<textarea id="bdBody" placeholder="選手の話、試合の感想、紹介してほしい選手など"></textarea>' +
      '<div class="bd-row"><span class="bd-count" id="bdCount">0 / ' + MAX_BODY + '</span>' +
        '<button class="btn primary" id="bdSend" type="submit">書き込む</button></div>' +
      '<p class="bd-msg" id="bdMsg" aria-live="polite"></p>' +
    '</form>' +
    '<div class="chips" role="group" aria-label="表示する種類">' + kindButtons('data-bd-filter', 'all', true) + '</div>' +
    '<div class="bd-list" id="bdList" aria-live="polite"><div class="empty">読み込み中…</div></div>' +
    '<p class="bd-msg" style="text-align:center;font-size:12px;color:var(--text-3)">悪口・個人情報・宣伝の書き込みは運営が削除します。最新' + LIMIT + '件を表示しています。</p>' +
    '<div class="bd-foot" id="bdFoot"></div>';

  var $ = function (id) { return document.getElementById(id); };
  var st = { kind: 'talk', filter: 'all', posts: null, user: null, lastSent: 0, error: '' };
  var isAdmin = function () { return !!(st.user && !st.user.anon && (CONF.adminUids || []).indexOf(st.user.uid) >= 0); };

  function ago(d) {
    var s = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (s < 60) return 'たった今';
    if (s < 3600) return Math.floor(s / 60) + '分前';
    if (s < 86400) return Math.floor(s / 3600) + '時間前';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '日前';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function renderList() {
    var box = $('bdList');
    if (st.posts === null) { box.innerHTML = '<div class="empty">' + (st.error ? esc(st.error) : '読み込み中…') + '</div>'; return; }
    var list = st.posts.filter(function (p) { return st.filter === 'all' || p.kind === st.filter; });
    if (!list.length) { box.innerHTML = '<div class="empty">まだ書き込みはありません。最初の一言をどうぞ。</div>'; return; }
    var admin = isAdmin();
    box.innerHTML = list.map(function (p) {
      var k = KINDS[p.kind] ? p.kind : 'talk';
      return '<article class="bd-post">' +
        '<div class="bd-head"><span class="bd-name">' + esc(p.name) + '</span><span class="bd-kind ' + k + '">' + KINDS[k] + '</span>' +
        '<time class="bd-time" datetime="' + p.at.toISOString() + '">' + ago(p.at) + '</time></div>' +
        '<p class="bd-body">' + esc(p.body) + '</p>' +
        (admin ? '<button class="bd-del" type="button" data-bd-del="' + esc(p.id) + '">この投稿を削除</button>' : '') +
        '</article>';
    }).join('');
  }
  function renderFoot() {
    var f = $('bdFoot'), u = st.user;
    if (u && !u.anon) {
      f.innerHTML = (isAdmin() ? '<span>運営者としてログイン中（各投稿に削除ボタンが出ます）</span>'
        : '<span>このアカウントはまだ運営者に登録されていません。下のIDを board-config.js と firestore.rules に入れてください。</span><span class="bd-uid">' + esc(u.uid) + '</span>') +
        '<button class="bd-link" type="button" id="bdLogout">ログアウト</button>';
    } else f.innerHTML = '<button class="bd-link" type="button" id="bdLogin">運営者ログイン</button>';
  }
  function setMsg(text, err) { var m = $('bdMsg'); m.textContent = text || ''; m.classList.toggle('err', !!err); }
  function updateCount() {
    var n = $('bdBody').value.trim().length, c = $('bdCount');
    c.textContent = n + ' / ' + MAX_BODY; c.classList.toggle('over', n > MAX_BODY);
  }

  view.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-bd-kind')) {
      st.kind = t.getAttribute('data-bd-kind');
      view.querySelectorAll('[data-bd-kind]').forEach(function (b) { b.setAttribute('aria-pressed', b === t ? 'true' : 'false'); });
      $('bdBody').placeholder = st.kind === 'request' ? '紹介してほしい選手名（クラブ）と、推しポイント' : '選手の話、試合の感想、紹介してほしい選手など';
    } else if (t.hasAttribute('data-bd-filter')) {
      st.filter = t.getAttribute('data-bd-filter');
      view.querySelectorAll('[data-bd-filter]').forEach(function (b) { b.setAttribute('aria-pressed', b === t ? 'true' : 'false'); });
      renderList();
    } else if (t.hasAttribute('data-bd-del')) {
      if (!t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'もう一度押すと削除します'; return; }
      t.disabled = true;
      backend.remove(t.getAttribute('data-bd-del')).catch(function () { t.disabled = false; alertMsg('削除できませんでした。運営者として登録されているか確認してください。'); });
    } else if (t.id === 'bdLogin') {
      backend.login().catch(function (er) { if (er && er.code !== 'auth/popup-closed-by-user') alertMsg('ログインできませんでした。'); });
    } else if (t.id === 'bdLogout') {
      backend.logout();
    }
  });
  function alertMsg(text) { setMsg(text, true); $('bdForm').scrollIntoView({ block: 'nearest' }); }
  $('bdBody').addEventListener('input', updateCount);
  $('bdForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('bdName').value.trim(), body = $('bdBody').value.trim().replace(/\n{3,}/g, '\n\n');
    if (!name) return setMsg('ニックネームを入れてください。', true);
    if (name.length > MAX_NAME) return setMsg('ニックネームは' + MAX_NAME + '文字までです。', true);
    if (!body) return setMsg('本文を入れてください。', true);
    if (body.length > MAX_BODY) return setMsg('本文は' + MAX_BODY + '文字までです。', true);
    var wait = Math.ceil(WAIT_SEC - (Date.now() - st.lastSent) / 1000);
    if (wait > 0) return setMsg('連続の書き込みは' + WAIT_SEC + '秒あけてください（あと' + wait + '秒）。', true);
    var btn = $('bdSend'); btn.disabled = true; setMsg('送信中…');
    try { localStorage.setItem(NAME_KEY, name); } catch (e2) {}
    backend.post({ name: name, body: body, kind: st.kind }).then(function () {
      st.lastSent = Date.now(); $('bdBody').value = ''; updateCount(); setMsg('書き込みました。');
      if (st.filter !== 'all' && st.filter !== st.kind) view.querySelector('[data-bd-filter="all"]').click();
    }, function (er) {
      var denied = er && /permission/i.test(er.code || er.message || '');
      setMsg(denied ? '書き込めませんでした。連続の書き込みは' + WAIT_SEC + '秒あけてください。' : '書き込めませんでした。通信を確かめて、もう一度お試しください。', true);
    }).then(function () { btn.disabled = false; });
  });

  /* 掲示板タブを初めて開いたときに読み込みます（他のタブを開く人に Firebase を読ませないため） */
  var started = false;
  function start() {
    if (started || view.hidden) return;
    started = true;
    backend.start(function (list) { st.posts = list; st.error = ''; renderList(); },
      function (u) { st.user = u; renderFoot(); renderList(); },
      function () { if (st.posts === null) { st.error = '掲示板を読み込めませんでした。通信を確かめてください。'; renderList(); } }
    ).catch(function () { st.error = '掲示板を読み込めませんでした。通信を確かめてください。'; renderList(); });
  }
  renderFoot();
  new MutationObserver(start).observe(view, { attributes: true, attributeFilter: ['hidden'] });
  start();
  setInterval(function () { if (!view.hidden && st.posts) renderList(); }, 60000);
})();
