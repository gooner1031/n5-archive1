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
