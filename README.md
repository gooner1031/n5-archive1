# n5-archive1

N5 Scouting（@N5Scouting）の若手選手データベース。GitHub Pages で公開している PWA です。

## 画面
下タブ5つ：ホーム / 探す / 保存 / 掲示板（準備中） / その他

## 選手データ（players.js）
1人ぶんの主な項目：

| 項目 | 意味 |
| --- | --- |
| `marketValueNum` | 最新の市場価値（百万ユーロ）。Transfermarkt を見て手で更新する |
| `valueAtPostNum` | N5 が紹介した日の市場価値（百万ユーロ）。一度入れたら変えない |
| `postedAt` | N5 が紹介した日（YYYY-MM-DD） |
| `potential` | N5 独自の8段階評価 |

「紹介後の値上がり」は `valueAtPostNum` から `marketValueNum` への変化率です。
市場価値が変わったら `marketValueNum`（と表示用の `marketValue`）だけを書き換えると、ホームの実績と「探す」の並び替えに反映されます。
`valueAtPostNum` が無い選手は「—」と表示され、値上がり順では最後に並びます。

X の投稿URLから選手を追加する仕組み（Issue → Actions）は、追加時に `valueAtPostNum` を自動で入れます。

## デザイン
「スカウトノート」風のライトテーマ。色は `index.html` 冒頭の `:root` にまとめています。

| 役割 | 値 |
| --- | --- |
| 紙（背景） | `#f4f1ea` |
| カード | `#fffdf8` |
| インク（文字・選択中） | `#15171a` |
| ライム（ボタン・現在のタブ・蛍光ペン `.hl`） | `#c6f432` |
| 値上がり | `#3d7a0c` |

文字は Noto Sans JP（本文）と Barlow Condensed（名前・数字）の2種類。クラブカラーはカード上端や左端の細い線だけに使います。
