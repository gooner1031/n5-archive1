/* アクセス数の記録（Google アナリティクス）。
   MEASUREMENT_ID に Firebase（n5-board）の「測定 ID」（G- で始まる値）を入れると記録が始まります。
   null のままなら何もしません。手元（localhost・ファイル）で開いたときも記録しません。
   記録するもの：開いた画面（ホーム・探す・保存・掲示板・その他・選手ページ・選手タイプ図鑑）。
   結果は Firebase コンソールの「Analytics」または analytics.google.com で見られます。 */
(function () {
  'use strict';
  var MEASUREMENT_ID = null;

  if (!MEASUREMENT_ID || !/^https:$/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(MEASUREMENT_ID);
  document.head.appendChild(s);
  gtag('js', new Date());
  // 画面の切り替えはこちらで送るので、自動のページビューは止めます。
  gtag('config', MEASUREMENT_ID, { send_page_view: false });

  var TAB_NAMES = { home: 'ホーム', find: '探す', saved: '保存', board: '掲示板', more: 'その他' };
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  var isGlossary = /glossary\.html$/.test(location.pathname);
  var last = '', tab = 'ホーム';

  function hashKey() { try { return decodeURIComponent(location.hash.replace(/^#/, '')); } catch (e) { return ''; } }
  function send(title, path) {
    if (title === last) return;
    last = title;
    gtag('event', 'page_view', {
      page_title: title,
      page_location: location.origin + location.pathname + (path ? '#' + path : ''),
      app_mode: standalone ? 'ホーム画面アプリ' : 'ブラウザ'
    });
  }
  function fromHash() {
    if (isGlossary) { send('用語集', ''); return; }
    var k = hashKey();
    if (!k) { send(tab, ''); return; }
    if (k === 'premier') send('選手タイプ図鑑', k);
    else if (/^premier\//.test(k)) send('選手タイプ図鑑：' + k.slice(8), k);
    else send('選手ページ：' + k, k);
  }

  fromHash();
  window.addEventListener('hashchange', function () { fromHash(); });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-tab],[data-goto]') : null;
    if (!t) return;
    var name = TAB_NAMES[t.getAttribute('data-tab') || t.getAttribute('data-goto')];
    if (!name) return;
    tab = name;
    setTimeout(function () { if (!hashKey()) send(name, ''); }, 0);
  });
})();
