# n5-archive1

N5 Scouting（@N5Scouting）の若手選手データベース。GitHub Pages で公開している PWA です。

## 画面
下タブ5つ：ホーム / 探す / 保存 / 掲示板（準備中） / その他

## 選手データ（players.js）
`window.PLAYERS` に1人1オブジェクトで入っています。主な項目：

| 項目 | 意味 |
| --- | --- |
| `ja` / `en` | 名前（日本語 / 英字） |
| `born` | 生年月日（YYYY-MM-DD） |
| `positions` | ポジションの配列。先頭がメイン |
| `value` / `valueM` | N5 が紹介した日の市場価値（表示用 / 百万ユーロ） |
| `valueNow` / `valueNowM` | 最新の市場価値（任意）。入れると表示と並び替えがこの値になる |
| `potential` | N5 独自の8段階評価 |
| `postedAt` | N5 が紹介した日時 |
| `profile` | 第2ポスト（📋 ROLE & TRAITS）の内容（任意）。`group`（ロール区分）、`inPos` / `outPos`（`status`・`role`・`secondary`）、`traits`（英字・最大3）、`note`（判定根拠）、`url` |

ロール名の辞書は `index.html` 内の `ROLES` / `TRAITS`（role_dictionary.json 2026-12-09 版）。英語の正式名を保存し、日本語は表示時に辞書から引きます。ロールが未確認の選手は `profile` を入れません（推定で埋めない）。

## プレミア全選手（league.js）
26/27プレミアリーグ全20クラブの選手の今季・過去のスタッツと、保持・非保持ロール・特性のタイプ分けを出す画面です。ホームとその他の「プレミア全選手」から開きます（`#premier`、選手ページは `#premier/<id>`）。紹介済みの選手（players.js）とは別のデータです。

| ファイル | 中身 | 更新のしかた |
| --- | --- | --- |
| `league.js` | 20クラブ、全選手の名前・クラブ・ポジション・生年月日・背番号・今季スタッツ | `scripts/fetch_pl_stats.py`。`.github/workflows/pl-stats.yml` が毎日 5:00（日本時間）に Fantasy Premier League（公式）から取り直します。手で編集しない |
| `league-history.json` | 過去のプレミアリーグ成績（シーズンごと）。選手ページを開いたときに読みます | 同上 |
| `league-types.js` | タイプ分け（FPLの選手コードごと。`profile` は players.js と同じ形）とカナ表記 | `python3 scripts/import_league.py 表.csv`（.tsv / .xlsx も可。`--dry-run` で確認だけ、`--replace` で入れ直し） |

N5のタイプ分けJSON（`n5-big6-types-v1`）もそのまま取り込めます：`python3 scripts/import_league.py N5_BIG6_202627_traits.json`。`in_role` / `out_role` / `traits` が確定、`in_possession_assigned` などの候補は「候補」（`proxy_candidate`、信頼度つき）として入ります。ポジションだけから出した候補（`position_prior`）は判定保留にします。今季の出場がなく昨季のプレーから出したロール（`role_basis_seasons` が昨季の局面）は「候補」に、`role_basis_annotation`（昨季実績ベース・ロール根拠不足など）は根拠の一行として選手ページのメモに入ります。

一覧表の列：`クラブ, 選手名(英字), 選手名(カナ), ポジション, 保持ロール, 保持ロール2, 非保持ロール, 非保持ロール2, 特性, メモ`。選手はクラブと名前（フルネーム、FPLの表示名、クラブ内で1人だけの姓）で名簿に結びつけます。見つからない行・20クラブにないクラブの行は取り込まずに報告し、辞書にないロール・特性はそのまま入れて報告します。

## アプリからの追加・編集
「その他」→「編集モード」をオンにすると、右上の＋（追加）と選手詳細の「編集」「削除」が出ます。
保存すると GitHub の Issue 作成画面が開くので「Submit new issue」を押します。
`.github/workflows/edit-player.yml` が内容を players.js に書き込んで main に入れ、1〜2分でサイトに反映されます（リポジトリの持ち主が作った Issue だけが反映されます）。

## デザイン
「スカウトノート」風のライトテーマ。色は `index.html` 冒頭の `:root` にまとめています。

| 役割 | 値 |
| --- | --- |
| 紙（背景） | `#f4f1ea` |
| カード | `#fffdf8` |
| インク（文字・選択中） | `#15171a` |
| ライム（ボタン・現在のタブ・蛍光ペン `.hl`） | `#c6f432` |

文字は Noto Sans JP（本文）と Barlow Condensed（名前・数字）の2種類。クラブカラーはカード上端や左端の細い線だけに使います。
