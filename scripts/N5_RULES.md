# N5 SCOUTING 判定ルール一式（引き継ぎ用）

## このルールの使い方（AIへの指示）
- フットボールの選手紹介で、保持ロール・非保持ロール・特性・ポテンシャルを、この文書の基準だけで判定する
- 数値はScoutingStatsのものを使う。同じ判定の中で他サイトの数値を混ぜない
- 数値がない項目は推測せず「該当なし」とする。ScoutingStatsを読めない場合は、選手ページの画像かテキストを私に求める
- ロール名と特性名は英語で表記し、本文は日本語の「だ・である調」
- ポジションはScoutingStatsの表記に合わせる

## 1. ロールの判定方法
- 比較の対象：同じリーグ・同じポジションで900分以上
- 数値：90分あたり（率はそのまま）。PAdj＝ボール保持率で調整した数値
- パーセンタイル P＝100×（自分より下の人数＋同値の人数÷2）÷全人数
- ロールの点数＝使う指標のPを均等に平均
- 一番高いロールを1つ付ける。2位との差が2点以内で、2位が50以上のときだけ2つ併記する
- 非保持の1位が50未満なら、ロール名は残すが「強み」とは書かない
- Complete：GK以外で、独立した保持の軸がすべて70以上（SBはHoldingを除く）
- WBはSB＋WBの中で、SHはWG＋SHの中で比較する

## 2. 保持ロール（In Possession）

| ポジション | ロール | 使う指標 |
|---|---|---|
| CB | Ball-Playing | ロングボール数、ロングボール成功率 |
| CB | Circulating | パス成功率、パス関与率 |
| CB | Ball-Carrying | ドリブル成功数、成功率（試行10回以上の場合） |
| SB | Overlapping | クロス数、タッチあたりのクロス |
| SB | Penetrating | 「PKを除くxGとシュート数」の平均と「ドリブル成功数」の高いほう（その値をもう一度順位化） |
| SB | Inverted | パス成功率、パス関与率 |
| SB | Holding | 100－（OverlappingとPenetratingの高いほう） |
| DM | Deep-Lying Playmaker | ロングボール数、ロングボール成功率 |
| DM | Ball Carrier | ドリブル成功数、成功率（試行10回以上の場合） |
| DM | Recycler | パス成功率、パス関与率 |
| CM | Controller | パス成功率、パス関与率 |
| CM | Ball Carrier | ドリブル成功数、成功率（試行10回以上の場合） |
| CM | Creator | キーパス、決定機創出、アシスト |
| CM | Box Crasher | PKを除くxG、シュート数 |
| AM | Creator | キーパス、決定機創出、アシスト |
| AM | Orchestrator | パス関与率、ファイナルサードへのパス、パス成功率 |
| AM | Box Crasher | PKを除くxG、シュート数 |
| AM | Ball Carrier | ドリブル成功数、成功率 |
| WG | Traditional Winger | 成功クロス数、クロス成功率 |
| WG | Inside Forward | PKを除くxG、シュート数 |
| WG | Wide Playmaker | キーパス、アシスト、ファイナルサードへのパス |
| WG | Ball-Carrying Winger | ドリブル成功数、成功率 |
| WB・SH | Crossing Wide Player | 成功クロス数、クロス成功率 |
| WB・SH | Ball-Carrying | ドリブル成功数、成功率 |
| WB・SH | Linking | パス成功率、パス関与率 |
| WB・SH | Box-Running | PKを除くxG、PKを除くシュート数 |
| CF | Target Forward | 空中戦勝利数、空中戦勝率、被ファウル数 |
| CF | Linking Forward | パス数、キーパス |
| CF | Finisher | PKを除くxG、シュート数 |

### GKの保持ロール
パス全体に占めるロングボールの割合を、同リーグのGK内で順位化する。

| ロール | 条件 |
|---|---|
| Ball-Playing | P35未満（ロングボールが少ない） |
| Balanced | P35〜65 |
| Direct | P65超（ロングボールが多い） |

## 3. 非保持ロール（Out of Possession）

指標は保持率補正（PAdj）の90分あたり。ただし地上戦勝利数は補正なし。GKには付けない。

| ポジション | ロール | 意味 | 使う指標 |
|---|---|---|---|
| CB | Stopper | 前に出て潰す | タックル |
| CB | Covering | 読んで拾う | インターセプト |
| CB | Box Defender | ゴール前を守る | クリア、ブロック |
| SB | Pressing | 寄せて奪う | タックル |
| SB | Covering | 読んで拾う | インターセプト |
| DM | Anchor | 中盤の底で守る | インターセプト、クリア、ブロック |
| DM | Ball Winner | 奪い取る | タックル、地上戦勝利数 |
| CM | Screening | コースを消す | インターセプト、ブロック |
| CM | Ball Winner | 奪い取る | タックル、地上戦勝利数 |
| AM・WG・CF・WB・SH | Pressing | 寄せて奪う | タックル |
| AM・WG・CF・WB・SH | Screening | コースを消す | インターセプト |

## 4. 特性（Traits）
ロールとは母集団が違う（300分以上）。紹介する選手は900分以上が対象。

### 判定の基準
- **75以上**：ScoutingStatsの選手ページ「Stats」タブのパーセンタイル（同リーグ・同ポジション、300分以上）。上位およそ4分の1
- **A＋B**：AとBの両方が75以上
- **A or B**：どちらか一方が75以上
- **少ないほど良い項目**（Dispossessed、Dribbled past、Fouls per defensive action）：パーセンタイルが高いほど良いとして扱う
- **回数の条件**：90分あたりの数値 × 出場分 ÷ 90 で計算。試行数は 成功数 ÷ 成功率
- PAdj＝ボール保持率で調整した守備の数値

### 表示の順番
1. 総称を優先する
2. 残りは、使う指標の平均が高い順（or の特性は高いほうの数値）
3. 投稿では最大3つ。総称は1つで1枠。同点は一覧で上にある特性
4. 総称に含まれる特性と、その似た特性は重ねて表示しない
5. Durabilityは3枠に数えず、該当すれば別に表示する

#### 総称（6）
全部そろった時だけ付く。

| 総称 | 条件 |
|---|---|
| Defensive Wall | Hard to Beat ＋ Last-Line Defender |
| Ball Hunter | Tackling ＋ Interceptions ＋ Ball Recovery |
| Dominant Force | Ground Duel Winner ＋ Aerial Dominance |
| Master Passer | Long Passing ＋ Final-Third Passer |
| Chief Creator | Chance Creator ＋ Assist Provider |
| Deadly Finisher | Elite Finisher ＋ Shot Placement |

### フィールド選手（27）

### 守備（12）
| 特性 | 意味 | 基準 |
|---|---|---|
| 1v1 Defender | 対人守備 | Challenges won, share ＋ Ground duels won, share |
| Tackling | タックル | Tackles（PAdj） ＋ Tackles won, share |
| Interceptions | パスカット | Interceptions（PAdj） |
| Ball Recovery | こぼれ球回収 | Ball recoveries（PAdj） |
| Hard to Beat | 抜かれにくい | Dribbled past（PAdj） |
| Last-Line Defender | 最後の砦 | Blocks（PAdj） or Last-man tackles（3回以上の場合のみ） |
| Clearances | 跳ね返し | Clearances（PAdj） |
| Offside Trap | ライン操作 | Offsides provoked |
| Disciplined Defender | ファウルが少ない | Fouls per defensive action |
| Defensive Work Rate | 守備の量 | Defensive actions（PAdj） |
| Ground Duel Winner | 地上戦の競り合い | Ground duels won ＋ Ground duels won, share |
| Aerial Dominance | 空中戦 | Aerials won ＋ Aerials won, share、空中戦20回以上 |

### パス・組み立て（7）
| 特性 | 意味 | 基準 |
|---|---|---|
| Long Passing | ロングパス | Long balls ＋ Long ball accuracy、20本以上 |
| Final-Third Passer | 敵陣深くへの配球 | Passes in the final third |
| Ball Retention | 失わない | Pass accuracy ＋ Dispossessed |
| High Involvement | 関与の多さ | Touches |
| Chance Creator | 好機の演出 | Key passes ＋ Big chances created（ページにない場合は該当なし） |
| Assist Provider | アシスト | Assists、3回以上 |
| Accurate Crosser | クロス精度 | Accurate crosses ＋ Cross accuracy、クロス20本以上 |

### 攻撃（7）
| 特性 | 意味 | 基準 |
|---|---|---|
| Dribbler | 仕掛ける | 試行数が同ポジション上位25%、10回以上 |
| Elite Dribbler | 仕掛けて抜ける | Dribblerの条件 ＋ 成功率も上位25% |
| Draws Fouls | ファウル獲得 | Fouls drawn |
| Goal Threat | 得点の脅威 | Non-penalty xG ＋ Shots |
| Finisher | 決定力 | シュート15本以上、Goals minus xGがプラス、Goal conversion 11%以上 |
| Elite Finisher | 一流の決定力 | Finisherの条件 ＋ Goals minus xG ＋ Goal conversion が75以上 |
| Shot Placement | コースの良さ | xGOT minus xG、15本以上 |

### コンディション（1）
| 特性 | 意味 | 基準 |
|---|---|---|
| Durability | 出続ける力 | Share of minutes ＋ Share of starts |

### GK（5）
| 特性 | 意味 | 基準 |
|---|---|---|
| Shot Stopper | セーブ力 | Save rate ＋ Goals prevented |
| Close-Range Saves | 至近距離 | Saves inside the box, share |
| High Claims | ハイボール処理 | High claims |
| Long Passing | ロングパス | Long balls ＋ Long ball accuracy、20本以上 |
| Accurate Passer | パス精度 | Pass accuracy |

### 似た特性（投稿では片方だけ）
- 1v1 Defender ／ Tackling ／ Hard to Beat
- 1v1 Defender ／ Ground Duel Winner
- Clearances ／ Last-Line Defender（同点はClearances）
- Dribbler ／ Elite Dribbler
- Finisher ／ Elite Finisher

### 注意
- DribblerとElite Dribblerは、ページに試行数がないため検索一覧の数値（同ポジション、900分以上）で判定する
- Goal ThreatのShotsはPKを含む
- ページの項目は選手ごとに少し違う。ない項目を使う特性は該当なし
- 特性の順位は同じリーグ内の比較なので、ポテンシャル（★8段階）の判定には使わない

## ポテンシャル（★8段階）の判断
リーグ内の順位は使わず、次の5つの視点で決める。
1. 年齢と到達点
2. 上の舞台での実績
3. 成長の速さ
4. 武器の持ち運びやすさ
5. 課題の直しやすさ

| 星 | 到達像 |
|---|---|
| ★★★★★★★★ | 歴史的・世界最高峰候補 |
| ★★★★★★★☆ | 世界トップ10級まで到達可能 |
| ★★★★★★☆☆ | 欧州最高水準の主力級まで到達可能 |
| ★★★★★☆☆☆ | 五大リーグ上位クラブ主力級 |
| ★★★★☆☆☆☆ | 五大リーグ安定主力級 |
| ★★★☆☆☆☆☆ | 五大リーグ・欧州主要リーグ戦力級 |
| ★★☆☆☆☆☆☆ | トップカテゴリー到達に大きな成長が必要 |
| ★☆☆☆☆☆☆☆ | 現時点では上位レベルへの投影が困難 |

★ごとに「その星にした理由」と「一段上にしない理由」を記録する。

## 前のシーズンを考慮する条件
- データ不足：今季のリーグ戦が900分未満
- 極端な低下：前季より、ScoutingStatsのレーティングが0.3以上下がった、または出場時間の割合が半分未満になった

### 使い方
- ★：どちらかに当てはまれば、前季も合わせて判断する
- 特性・役割：データ不足なら前季（900分以上）の数値で判定し、投稿にシーズンを書く
- 特性・役割：低下の場合は今季の数値のまま。前季の強みは本文で「前季は」と分けて書く
- 2つのシーズンの数値は足したり混ぜたりしない
- 前季も900分未満なら特性は付けず、★は5つの視点で判断して「確信度：低」と記録する


## 例：デクラン・ライス（CM、プレミアリーグ 2026/27）
- 保持：Controller（94）
- 非保持：Screening（88）
- 特性：Chief Creator / Final-Third Passer / Last-Line Defender ＋ Durability
