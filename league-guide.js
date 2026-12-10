/* 「分類の見方」ページ (#premier/guide): Position / Role / Trait の考え方と、ロール・特性ごとの説明。
   説明文は N5 の仕様書（Role / Trait 共通体系、WB/SH 非保持ロール判定基準 v1.1）と、取り込んだタイプ分けデータの指標名から書いている。
   仕様書に定義がないものは「判定基準は確認中」と出し、推測で書かない。人数は league-types.js から数える。 */
(function () {
  var N5 = window.N5, T = (window.N5_LEAGUE_TYPES || {}).types || {};
  if (!N5) return;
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

  var GROUP_NAME = { 'GK': 'GK（ゴールキーパー）', 'CB': 'CB（センターバック）', 'SB': 'SB（サイドバック）', 'DM': 'DM（守備的MF）', 'CM': 'CM（中盤）',
    'IH/AM': 'IH / AM（インサイドハーフ・攻撃的MF）', 'WB/SH': 'WB / SH（ウイングバック・サイドハーフ）', 'WG': 'WG（ウインガー）', 'CF': 'CF（センターフォワード）' };

  /* role English name -> one plain-language line. Keyed by group|phase|name. Only what the spec writes down. */
  var DESC = {
    'GK|inPos|Ball-Playing Goalkeeper': 'ロングパスを選ぶ割合が低く、足元でつなぐ。',
    'GK|inPos|Direct Goalkeeper': 'ロングパスを選ぶ割合が高く、前線へ直接つなぐ。',
    'GK|inPos|Balanced Goalkeeper': '上の2つの中間。ロングパスの選択率が真ん中あたり。',
    'GK|outPos|Traditional Goalkeeper': 'ゴール前を中心に守る従来型。スイーパーとしての行動は少ない。',
    'GK|outPos|Sweeper Keeper': '最終ラインの背後まで出て守る。スイーパーとしての行動が多い。',
    'CB|inPos|Ball-Playing Centre-Back': '前進パスで攻撃を進める。',
    'CB|inPos|Ball-Carrying Centre-Back': 'ボールを持ち運んで前進する。',
    'CB|inPos|Circulating Centre-Back': '後方でパスを回し、組み立ての循環を担う。',
    'CB|inPos|Complete Centre-Back': '上の3つの機能がすべて高い（各70以上）。',
    'CB|outPos|Stopper': '守備ラインより前に出て、ボックスの外で素早くタックル・地上戦に行く。',
    'CB|outPos|Covering Centre-Back': '相手にラインを越えられたあと、ライン後方でカバーし、遮断・回収する。',
    'CB|outPos|Box Defender': '相手がボックスに入ってから、ボックス内でクリア・ブロック・空中戦をする。',
    'SB|inPos|Overlapping Full-Back': '外側を追い越して攻撃に加わる。',
    'SB|inPos|Penetrating Full-Back': '突破やボックスへの侵入で、攻撃の最前線に絡む。',
    'SB|inPos|Inverted Full-Back': '内側に入って組み立てに加わる。',
    'SB|inPos|Holding Full-Back': '後方に残って、攻撃時もバランスを保つ。',
    'SB|inPos|Complete Full-Back': '上の4つの機能がすべて高い（各70以上）。',
    'SB|outPos|Pressing Full-Back': '人に出ていき、受け手やボール保持者に圧力をかける。',
    'SB|outPos|Covering Full-Back': '空間を管理し、カバーと遮断で守る。',
    'SB|outPos|Balanced Full-Back': '2つの機能に中位以上で関与し、突出した機能がない。',
    'SB|outPos|Defensive Versatility': '人への対応と空間の管理が、どちらも高い。',
    'WG|inPos|Traditional Winger': 'クロスが主な武器。',
    'WG|inPos|Inside Forward': 'シュート、xG、ボックス内のタッチが多く、内側に入って得点を狙う。',
    'WG|inPos|Wide Playmaker': 'キーパス、xA、前進パスで、チャンスをつくる。',
    'WG|inPos|Ball-Carrying Winger': 'ドリブルと前進キャリーで運ぶ。',
    'WG|inPos|Complete Winger': '上の4つの機能がすべて高い（各70以上）。',
    'WG|outPos|Outlet Winger': '守備のブロックの出口として、前に残る機能。',
    'CF|inPos|Finisher': 'シュート、xG、ボックス内のタッチで、得点に直結する。',
    'CF|inPos|Target Forward': '空中戦、ロングボールの受け手、被ファウルで、前線の起点になる。',
    'CF|inPos|Linking Forward': 'パス、キーパス、ボックス外のタッチで、味方とつなぐ。',
    'CF|inPos|Complete Forward': '上の3つの機能がすべて高い（各70以上）。',
    'CF|outPos|Outlet Forward': '守備のブロックの出口として、前に残る機能。',
    'WB/SH|inPos|Crossing Wide Player': 'クロスが主な武器（クロス試行とクロス比率）。',
    'WB/SH|inPos|Ball-Carrying Wide Player': '前進キャリー、ドリブル、キャリーでのファイナルサード進入。',
    'WB/SH|inPos|Linking Wide Player': 'ボックス外の内側で受け、中央へ向けた前進パスでつなぐ。',
    'WB/SH|inPos|Box-Running Wide Player': 'ボックス内で受け、シュートに絡む。',
    'WB/SH|inPos|Complete Wide Player': '上の4つの機能がすべて高い（各70以上）。',
    'WB/SH|outPos|Pressing Wide Player': '前に出て、受け手やボール保持者に圧力をかける（担当サイド前方での、相手の受球機会あたりのプレッシャー）。',
    'WB/SH|outPos|Tracking Wide Player': '担当サイドのランナーを追い、自陣への侵入に対応する（追走できたランのうち、実際に追走した割合）。',
    'WB/SH|outPos|Screening Wide Player': '外から内へのパスコースやハーフスペースを管理する（内向きのパスコースを守る局面で、実際にコースを消した割合）。',
    'WB/SH|outPos|Balanced Wide Player': '3つの機能に中位以上で関与し、突出した機能がない。',
    'WB/SH|outPos|Defensive Versatility': '人への対応と空間の管理が、どちらも高い（Screeningが高く、PressingまたはTrackingも高い）。'
  };
  /* groups whose role definitions are not written down yet */

  var GROUP_NOTE = {
    'GK': '保持は「ロングパス選択率」のパーセンタイルで分ける検証用の代理です（35未満＝Ball-Playing、35〜65＝Balanced、65超＝Direct）。非保持は守備範囲・飛び出しで分け、セーブ率では分けません。GKにCompleteはありません。',
    'CB': '保持は前進パス、前進キャリー、後方での循環の3機能。非保持は、守備ラインの位置を基準に「どの局面で、どんな守備行動をしたか」で分けます。ラインの位置データがないときは正式な非保持ロールを確定しません（候補になります）。複数の機能が高いCBは、具体的なロールを併記します。',
    'SB': '保持は4機能（Overlapping、Penetrating、Inverted、Holding）。非保持は「人へ出るPressing」と「空間を守るCovering」の2機能で、拮抗するとBalanced、両方が高いとDefensive Versatilityです。レーンや追い越しの位置データがないときは、正式判定ではなく候補になります。',
    'DM': '非保持は Anchor と Ball Winner。保持は Deep-Lying Playmaker、Ball Carrier、Recycler。名前の通りの機能分けですが、各ロールの判定基準（採点の配点）はまだ確定していません。',
    'CM': '非保持は Screening Midfielder と Ball Winner。保持は Controller、Ball Carrier、Creator、Box Crasher。各ロールの判定基準（採点の配点）はまだ確定していません。',
    'IH/AM': '非保持は Pressing Midfielder と Screening Midfielder。保持は Creator、Orchestrator、Box Crasher、Ball Carrier。各ロールの判定基準（採点の配点）はまだ確定していません。',
    'WB/SH': 'WBとSHは、機能の定義と判定式を共有し、比較は配置ごとに行います。非保持は Pressing（P）、Tracking（T）、Screening（S）の3軸で、Sが80以上かつPまたはTが80以上ならDefensive Versatility、最上位が50以上で次点と15点超の差があればその機能、3軸が50以上で差が15点以内ならBalanced、それ以外は判定保留です。',
    'WG': '保持は4機能。非保持の Pressing、Tracking、Screening、Outlet は、判定に必要な直接データがまだ取れていません。',
    'CF': '保持は3機能。非保持の Pressing、Screening、Outlet は、判定に必要な直接データがまだ取れていません。'
  };

  /* Traits by theme (the dictionary), and how each one is measured in the current data (main metric / supporting metric). */
  var TRAIT_GROUPS = [
    ['ゴールキーパー', ['Shot Stopper', 'Goal Preventer', 'Close-range Saver', 'Penalty Saver', 'Cross Commander', 'Aerial Command', 'Sweeping', 'Distribution Accuracy', 'Long Distribution', 'Chance Initiator', '1v1 Specialist', 'High Save Rate', 'Short Distribution', 'Direct Distribution', 'Accurate Long Passing', 'Penalty Stopper']],
    ['守備・フィジカル', ['Aerial Dominance', 'Ground Duel Specialist', 'Ground Duel', '1v1 Defender', 'Tackling', 'Aggressive', 'Anticipation', 'Ball Recovery', 'Interception', 'Shot Blocking', 'Clearance', 'Recovery Pace', 'Defensive Discipline', 'Defensive Intensity', 'Pressing Intensity', 'Speed', 'Defends the Box']],
    ['配球', ['Ball Security', 'Ball Retention', 'Progressive Passing', 'Progressive Passer', 'Long Pass Specialist', 'Press Resistance', 'Creative Passing', 'Line Breaker', 'Chance Creation', 'Chance Creator', 'Crosser', 'Accurate Crosser', 'Crossing Specialist', 'Early Crosser', 'Cutback Delivery']],
    ['キャリー・ドリブル', ['Ball Carrying', 'Progressive Carrying', 'Progressive Carrier', 'Dribbler', 'High Dribble Success', 'Box-to-Box']],
    ['得点', ['Goal Threat', 'Box Threat', 'Elite Finisher', 'Long Shot', 'Long-Range Shooting', 'Frequent Box Reception', 'Set-Piece Threat']]
  ];
  /* trait -> [main metric, supporting metric] in plain words (metric names from the imported data) */
  var MEASURE = {
    'Shot Stopper': ['阻止ゴール数/90', 'セーブ率'],
    'Sweeping': ['スイーパー行動/90', '（同じ指標）'],
    'Accurate Long Passing': ['ロングパス成功率', 'ロングパス試行/90'],
    'Distribution Accuracy': ['パス成功率', 'ロング以外のパス成功率、またはパス試行/90'],
    'Aerial Dominance': ['空中戦の勝率', '空中戦の試行/90'],
    'Ground Duel Specialist': ['地上戦の勝率', '地上戦/90'],
    'Tackling': ['保持率補正タックル/90', 'タックル/90'],
    'Interception': ['保持率補正インターセプト/90', 'インターセプト/90、またはファウル/守備アクション'],
    'Clearance': ['チーム補正クリア/90', 'クリア/90'],
    'Ball Security': ['タッチあたりのボールロスト（少ないほど高評価）', 'パス成功率'],
    'Long Pass Specialist': ['ロングパス成功率', 'ロングパス試行/90'],
    'Chance Creator': ['補正キーパス', 'タッチあたりキーパス'],
    'Crosser': ['補正クロス試行', 'クロス成功/90'],
    'Accurate Crosser': ['クロス成功率', '補正クロス試行'],
    'Dribbler': ['補正ドリブル試行', 'ドリブル成功/90'],
    'High Dribble Success': ['ドリブル成功率', '補正ドリブル試行'],
    'Goal Threat': ['xG/90', 'シュート/90']
  };

  function counts() {
    var c = { role: {}, trait: {}, cand: {}, total: 0 };
    Object.keys(T).forEach(function (k) {
      var t = T[k], pr = t && t.profile; if (!pr) return;
      c.total++;
      ['inPos', 'outPos'].forEach(function (ph) {
        var x = pr[ph]; if (!x || !x.role) return;
        var key = (pr.group || '') + '|' + ph + '|' + x.role;
        c.role[key] = (c.role[key] || 0) + 1;
        if (x.status === 'proxy_candidate') c.cand[key] = (c.cand[key] || 0) + 1;
      });
      (pr.traits || []).forEach(function (n) { c.trait[n] = (c.trait[n] || 0) + 1; });
      (t.traitCand || []).forEach(function (n) { c.trait[n] = (c.trait[n] || 0) + 1; });
    });
    return c;
  }
  function box(id, head, sub) {
    var b = el('section', { class: 'lg-box', id: id }, el('div', { class: 'lg-box-h' }, el('span', { class: 'hl', text: head }), sub ? el('small', { text: sub }) : null));
    for (var i = 3; i < arguments.length; i++) if (arguments[i]) b.append(arguments[i]);
    return b;
  }
  function p(text, cls) { return el('p', { class: cls || 'gd-p', text: text }); }
  function dl(rows) {
    return el('dl', { class: 'gd-dl' }, rows.map(function (r) { return el('div', null, el('dt', { text: r[0] }), el('dd', { text: r[1] })); }));
  }

  /* Balanced / Defensive Versatility / Complete mean the same in every position (see METHOD). */
  function generic(name, phase) {
    if (/^Balanced /.test(name)) return '機能がどれも中位以上で拮抗し、突出した機能がない。';
    if (name === 'Defensive Versatility') return '人への対応と空間の管理が、どちらも高い。';
    if (/^Complete /.test(name) && phase === 'inPos') return 'その配置の機能がすべて高い（各70以上）。';
    return '';
  }
  function roleList(group, c) {
    var R = N5.ROLES[group], out = [];
    [['inPos', 'IN POSSESSION（ボールを持っているとき）'], ['outPos', 'OUT OF POSSESSION（相手がボールを持っているとき）']].forEach(function (ph) {
      out.push(el('div', { class: 'gd-phase', text: ph[1] }));
      R[ph[0]].forEach(function (r) {
        var key = group + '|' + ph[0] + '|' + r[0], n = c.role[key] || 0, cand = c.cand[key] || 0, d = DESC[key] || generic(r[0], ph[0]);
        out.push(el('div', { class: 'gd-role' },
          el('div', { class: 'gd-role-h' }, el('b', { text: r[0] }), el('span', { text: r[1] }),
            n ? el('em', { text: n + '人' + (cand ? '（うち候補 ' + cand + '）' : '') }) : null),
          el('p', { class: d ? 'gd-role-d' : 'gd-role-d pending', text: d || '判定基準は確認中です。' })));
      });
    });
    return out;
  }

  function render(host) {
    var c = counts();
    var page = el('div', { class: 'lg-player gd' });
    page.append(el('a', { class: 'lg-back', href: '#premier' }, '← 一覧に戻る'),
      el('header', { class: 'lg-ph-head' }, el('div', { class: 'lg-ph-grp', text: 'PREMIER LEAGUE 2026/27' }), el('h1', { text: '分類の見方' }),
        el('div', { class: 'lg-ph-en', text: 'Position · Role · Traits' })),
      el('nav', { class: 'gd-jump', 'aria-label': 'ページ内の移動' },
        [['gd-basic', '基本'], ['gd-method', '判定のしかた'], ['gd-roles', 'ロール'], ['gd-traits', '特性（Traits）'], ['gd-status', '表示の意味']].map(function (j) {
          return el('button', { type: 'button', class: 'chip', onclick: function () { var t = document.getElementById(j[0]); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, j[1]);
        })));

    page.append(box('gd-basic', 'BASICS', '基本の考え方',
      p('ひとりの選手を、次の4つで表します。'),
      dl([['Position', '実際の配置です。左右や兼任もそのまま残します（例：LB、CB）。'],
        ['IN POSSESSION', '自分のチームがボールを持っているときの機能（保持ロール）。'],
        ['OUT OF POSSESSION', '相手がボールを持っているときの機能（非保持ロール）。保持と非保持は別々に判定します。'],
        ['TRAITS', '突出した、具体的な観測行動や結果。英字で、最大3つまで。該当がなければ付けません。']]),
      p('ロールは能力のランキングではありません。「どんな機能を担っているか」を表すもので、上手い下手を示すものではありません。', 'gd-p strong'),
      p('ロールは英語の正式名を大きく、日本語名を補助として小さく出します。特性は英字のみです。')));

    page.append(box('gd-method', 'METHOD', '判定のしかた',
      dl([['比べる相手', '同じリーグ・シーズン・配置・データ提供元・対象期間の選手どうしで比べます。今回は2026/27のプレミアリーグです。'],
        ['最低出場時間', 'ロールを実測で見るのは300分から。比較グラフや特性は、原則450分から使います。'],
        ['パーセンタイル（P）', '同じ配置の選手の中で何番目か（0〜100）。向きと単位をそろえ、頻度は90分あたりで比べます。欠測はゼロにせず、欠測として扱います。'],
        ['機能軸のスコア', '各ロールは「機能軸」ごとに、いくつかの指標のPを配点（合計100%）で加重平均して0〜100で表します。'],
        ['Complete', 'GK以外の保持だけにある判定。その配置の全部の独立した機能軸が70以上のとき（暫定基準）。平均が70や、上位2軸だけでは該当しません。'],
        ['Balanced', '機能がどれも中位以上で拮抗し、突出した機能がない。目安は、全軸50以上かつ差が15点以内です。'],
        ['Defensive Versatility', '非保持で、人への対応と空間の管理のどちらも高い（原則、両方80以上）。'],
        ['優位な機能', '最上位が50以上で、次点との差が15点を超えると、その機能のロールになります。サブのロールは、十分な根拠があり、上位2機能の差が10以内のときの目安です。'],
        ['特性（Traits）', '原則P75以上で付与。P90以上は顕著。最大3つで、専用の条件があるものはそれを優先します。']]),
      p('根拠が足りないときは、タックルやインターセプトの数で戦術ロールを代わりに確定することはしません。それらで出した判定は「候補」にとどめ、根拠がそろわなければ「判定保留」にします。')));

    var rolesBox = box('gd-roles', 'ROLES', 'ポジション別のロール');
    rolesBox.append(p('人数は、いまアプリに入っているタイプ分けの人数です（確定と候補の合計。候補の内数も表示）。説明は、仕様書に書かれている範囲だけを載せています。'));
    N5.ROLE_GROUPS.forEach(function (g) {
      var det = el('details', { class: 'gd-det' }, el('summary', { text: GROUP_NAME[g] || g }),
        GROUP_NOTE[g] ? p(GROUP_NOTE[g], 'gd-p note') : null, roleList(g, c));
      rolesBox.append(det);
    });
    page.append(rolesBox);

    var tb = box('gd-traits', 'TRAITS', '特性の一覧と測りかた',
      p('特性は「突出した具体的な行動や結果」です。辞書にある特性は下の通りです。人数は、いまアプリに入っているタイプ分けの人数（確定と候補の合計）です。'),
      p('タグの色が濃いものは、いまのデータで測れている特性です。', 'gd-p note'));
    TRAIT_GROUPS.forEach(function (g) {
      tb.append(el('div', { class: 'gd-phase', text: g[0] }),
        el('div', { class: 'tags' }, g[1].map(function (t) {
          var n = c.trait[t];
          return el('span', { class: 'tag' + (MEASURE[t] ? ' gd-on' : ''), text: t + (n ? '　' + n : '') });
        })));
    });
    tb.append(el('div', { class: 'gd-phase', text: 'いま測れている特性と、その測りかた' }),
      el('div', { class: 'gd-measure' }, Object.keys(MEASURE).map(function (t) {
        return el('div', { class: 'gd-m' }, el('b', { text: t }), el('span', { text: '主：' + MEASURE[t][0] }), el('span', { text: '補：' + MEASURE[t][1] }));
      })),
      p('主の指標がP75以上、補の指標がP50以上のとき、特性の候補になります。速度など、直接のデータがないものは付けません。「補正」は、保持率やチームの状況をならした値、「/90」は90分あたりの値です。', 'gd-p note'));
    page.append(tb);

    page.append(box('gd-status', 'LABELS', '表示の意味',
      dl([['確定', 'レビューを終えた判定。ロール名を大きく表示します。'],
        ['候補', 'スタッツから出した暫定の判定。守備位置・追走・遮断などの必要なデータが足りないときは、タックルやインターセプトなどの代わりの指標で出しています。レビューで確定するまで「候補」と表示します。'],
        ['信頼度', '候補につく目安（高・中・低・極低）。判定の確かさを示します。細かい基準は、まだ文書化されていません。'],
        ['判定保留', 'データ不足、基準を満たさない、または根拠がポジションの一般的な傾向だけのとき。無理に当てはめず、保留にします。'],
        ['未登録', 'まだタイプ分けを入れていない選手です。']]),
      p('このページの説明は、N5の仕様書と取り込んだデータに基づいています。確認中と書いたロールの基準は、決まりしだい追記します。', 'gd-p note')));
    host.replaceChildren(page);
  }
  window.N5_GUIDE = { render: render };
})();
