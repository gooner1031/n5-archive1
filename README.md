# n5-archive1

N5 Scouting（@N5Scouting）の若手選手データベース。GitHub Pages で公開している PWA です。

## 画面
下タブ5つ：ホーム / 探す / 保存 / 掲示板 / その他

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
| `profile` | 第2ポスト（📋 ROLE & TRAITS）の内容（任意）。`group`（ロール区分）、`inPos` / `outPos`（`status`・`role`・`secondary`）、`traits`（英字・最大3＋Durability）、`note`（判定根拠）、`url` |

ロール名の辞書は `index.html` 内の `ROLES` / `TRAITS`（判定ルールは `scripts/N5_RULES.md`）。英語の正式名を保存し、日本語は表示時に辞書から引きます。ロールが未確認の選手は `profile` を入れません（推定で埋めない）。

## 選手タイプ図鑑（league.js・league-view.js）
「この選手はどんなタイプか」「同じタイプは誰か」が分かる画面です。26/27プレミアリーグ全20クラブの選手（今季・過去のスタッツつき）と、N5がXで紹介した選手（players.js）を、保持・非保持ロールと特性で並べます。入口は「探す」タブの一番上、ホーム、その他（`#premier`、選手ページは `#premier/<id>`）。

- **探す**タブの「絞り込み」：国籍・リーグ・クラブ・ポジション・年齢・ポテンシャル・保持ロール・非保持ロール（ポジション別に「センターバック／ボールキャリーCB」の形で並ぶ）・特性を、下に回して選ぶホイール式で絞り込めます（どれか1つだけでも、組み合わせても可。数字はそれを選んだときの人数）。ロールと特性は、players.js に ROLE & TRAITS がなければプレミアのタイプ表のものを使います。
- **タイプから探す**（図鑑）：ポジション・保持ロール・非保持ロール・特性を、同じホイール式で、順不同・単独でも絞り込めます。紹介選手のイメージをつかむ比較材料です。
- **似たタイプの選手**：選手ページに、同じポジション区分でロールと特性が重なる選手を最大8人出します（保持ロールが同じ 3点、非保持ロールが同じ 2点、サブロールの一致 1点、共通の特性 1点ずつ。2点以上）。
- **N5紹介**：players.js の選手に「N5紹介」の印がつき、「N5紹介だけ」で絞り込めます（並びは紹介が新しい順）。

### 紹介した選手を毎日加える
今まで通り、編集モードで選手を追加するとき 📋 ROLE & TRAITS のポストも貼れば、その日のうちに図鑑へ入ります（別の作業は要りません）。
- プレミアの選手は名簿と自動で結びつきます（名前がプレミア全体で1人だけのとき）。同名がいて結びつかないときは、players.js のその選手に `"fpl": <FPLの選手コード>` を足します。
- 結びついた選手は、ROLE & TRAITS が表にまだなければ紹介時のものを使い、日本語名も紹介時のものを使います。
- プレミア以外の選手は一覧の最後の「N5紹介選手（プレミア以外）」に入り、スタッツなしの選手ページ（`#premier/n5-<slug>`）でタイプと似た選手を見られます。
- 紹介ページ（選手詳細）からは「選手タイプ図鑑で似た選手を見る」で行き来できます。

| ファイル | 中身 | 更新のしかた |
| --- | --- | --- |
| `league.js` | 20クラブ、全選手の名前・クラブ・ポジション・生年月日・背番号・今季スタッツ | `scripts/fetch_pl_stats.py`。`.github/workflows/pl-stats.yml` が毎日 5:00（日本時間）に Fantasy Premier League（公式）から取り直します。手で編集しない |
| `league-history.json` | 過去のプレミアリーグ成績（シーズンごと）。選手ページを開いたときに読みます | 同上 |
| `league-names.js` | 全選手のカナ表記（FPLの選手コードごと）。一覧・選手ページ・検索で英字名の代わりに出ます（英字は小さく添えます）。N5紹介済みの選手は players.js の名前が優先 | 手で編集。載っていない選手は英字名のまま |
| `league-types.js` | タイプ分け（FPLの選手コードごと。`profile` は players.js と同じ形）とカナ表記 | `python3 scripts/import_league.py 表.csv`（.tsv / .xlsx も可。`--dry-run` で確認だけ、`--replace` で入れ直し） |

N5のタイプ分けJSON（`n5-big6-types-v1`）もそのまま取り込めます：`python3 scripts/import_league.py N5_BIG6_202627_traits.json`。`in_role` / `out_role` / `traits` が確定、`in_possession_assigned` などの候補は「候補」（`proxy_candidate`、信頼度つき）として入ります。ポジションだけから出した候補（`position_prior`）は判定保留にします。今季の出場がなく昨季のプレーから出したロール（`role_basis_seasons` が昨季の局面）は「候補」に、`role_basis_annotation`（昨季実績ベース・ロール根拠不足など）は根拠の一行として選手ページのメモに入ります。

改訂版CSV（`選手, クラブ, 表示ポジション, ロール判定グループ, 保持Role, 非保持Role, 保持採用方法, 保持根拠ポジション群 …`）も取り込めます：`python3 scripts/import_league.py N5_..._role_assignments.csv`。取り込み済みの選手のポジション・ロールを入れ替えます（`特性` 列がある版では特性も入れ替え。今季の記録が根拠なら特性、昨季の記録が根拠なら特性候補、根拠不足の「—」は空）。昨季の記録が根拠のロール（採用方法が「昨季…」）は「候補」、今季の起用が根拠のロールは確定として入ります。ロールの根拠ポジション群が選手の正規ポジションと違う場合（例：CMの選手に守備的MFのロール）は、そのロール側に `group` を持たせ、図鑑では「守備的MFのディーププレイメーカー」のようにポジション付きで出します。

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

### ロールと特性の判定し直し
ScoutingStats の数値（`n5-big6-types-v1` の `raw`）から `scripts/N5_RULES.md` の基準で判定します。

```
python3 scripts/judge.py ScoutingStatsのデータ.json -o 判定.json
python3 scripts/import_league.py 判定.json --replace
```

検索一覧にない数値（Challenges won、Ball recoveries、Offsides provoked、Last-man tackles、High claims、Saves inside the box）を使う特性は付きません。

## 掲示板（board.js・board-config.js・firestore.rules）
ニックネームだけで誰でも書き込める掲示板です。種類は「語り合う」と「紹介リクエスト」。保存先は Firebase Firestore（無料の Spark プラン）。`board-config.js` の `firebase` が `null` のあいだは「準備中」の案内が出ます。

- 書き込み：ログイン不要（裏で Firebase の匿名ログインを使い、連投制限に使う）。ニックネーム20文字・本文500文字まで、1端末30秒に1回まで。編集はできません。
- 削除：運営者だけ。掲示板の一番下「運営者ログイン」（Google）でログインすると各投稿に削除ボタンが出ます。
- 表示：新しい順に最新100件。掲示板タブを開いたときだけ Firebase を読み込みます。

### はじめの設定（1回だけ）
1. https://console.firebase.google.com でプロジェクトを作る（Google アナリティクスはオフで可）。
2. 「Firestore Database」→ データベースを作成（本番環境モード、場所は `asia-northeast1`（東京））。
3. 「Authentication」→ はじめる → ログイン方法で「匿名」と「Google」を有効にする。設定 → 承認済みドメインに `gooner1031.github.io` を追加。
4. プロジェクトの設定 → 「マイアプリ」でウェブアプリ（`</>`）を追加し、表示された `firebaseConfig` の中身を `board-config.js` の `firebase` に入れる。
5. Firestore Database → ルール に `firestore.rules` を貼って公開。
6. アプリの掲示板で「運営者ログイン」すると ID が出るので、`board-config.js` の `adminUids` と `firestore.rules` の `ADMIN_UID` に入れ、ルールを公開し直す。
