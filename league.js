// Premier League 2026/27: every player's role type (in possession / out of possession / traits).
// Players N5 has introduced live in players.js; this file also holds players who only have a type.
// Filled by scripts/import_league.py from a table (CSV / TSV / Excel). Do not guess roles: a missing role stays missing.
// profile has the same shape as players.js (group, inPos / outPos {status, role, secondary}, traits, note).
// n5Id: the players.js id when the player has also been introduced (set by the import script).
window.N5_LEAGUE = {
  "season": "2026/27",
  "league": "プレミアリーグ",
  "sources": [
    {
      "label": "Premier League：The 2026/27 Premier League season officially starts",
      "url": "https://www.premierleague.com/en/news/4673099/the-202627-premier-league-season-officially-starts"
    },
    {
      "label": "NBC Sports：Who is in the 2026-27 Premier League?",
      "url": "https://www.nbcsports.com/soccer/news/who-is-in-the-2026-27-premier-league-teams-tables-storylines"
    }
  ],
  "updatedAt": "",
  "clubs": [
    {"key": "arsenal", "en": "Arsenal", "ja": "アーセナル", "aliases": ["arsenal", "アーセナル", "ars"]},
    {"key": "aston-villa", "en": "Aston Villa", "ja": "アストン・ヴィラ", "aliases": ["astonvilla", "villa", "アストンヴィラ", "アストンビラ", "avl"]},
    {"key": "bournemouth", "en": "Bournemouth", "ja": "ボーンマス", "aliases": ["bournemouth", "afcbournemouth", "ボーンマス", "bou"]},
    {"key": "brentford", "en": "Brentford", "ja": "ブレントフォード", "aliases": ["brentford", "ブレントフォード", "bre"]},
    {"key": "brighton", "en": "Brighton & Hove Albion", "ja": "ブライトン", "aliases": ["brighton", "brightonhovealbion", "brightonandhovealbion", "ブライトン", "bha"]},
    {"key": "chelsea", "en": "Chelsea", "ja": "チェルシー", "aliases": ["chelsea", "チェルシー", "che"]},
    {"key": "coventry", "en": "Coventry City", "ja": "コヴェントリー", "aliases": ["coventry", "coventrycity", "コヴェントリー", "コベントリー", "コヴェントリーシティ", "コベントリーシティ", "cov"]},
    {"key": "crystal-palace", "en": "Crystal Palace", "ja": "クリスタル・パレス", "aliases": ["crystalpalace", "palace", "クリスタルパレス", "cry"]},
    {"key": "everton", "en": "Everton", "ja": "エヴァートン", "aliases": ["everton", "エヴァートン", "エバートン", "eve"]},
    {"key": "fulham", "en": "Fulham", "ja": "フラム", "aliases": ["fulham", "フラム", "ful"]},
    {"key": "hull", "en": "Hull City", "ja": "ハル・シティ", "aliases": ["hull", "hullcity", "ハル", "ハルシティ", "hul"]},
    {"key": "ipswich", "en": "Ipswich Town", "ja": "イプスウィッチ", "aliases": ["ipswich", "ipswichtown", "イプスウィッチ", "イプスウィッチタウン", "ips"]},
    {"key": "leeds", "en": "Leeds United", "ja": "リーズ", "aliases": ["leeds", "leedsunited", "リーズ", "リーズユナイテッド", "lee"]},
    {"key": "liverpool", "en": "Liverpool", "ja": "リヴァプール", "aliases": ["liverpool", "リヴァプール", "リバプール", "liv"]},
    {"key": "man-city", "en": "Manchester City", "ja": "マンチェスター・シティ", "aliases": ["manchestercity", "mancity", "マンチェスターシティ", "マンc", "マンシティ", "mci"]},
    {"key": "man-united", "en": "Manchester United", "ja": "マンチェスター・ユナイテッド", "aliases": ["manchesterunited", "manutd", "manunited", "マンチェスターユナイテッド", "マンu", "マンユナイテッド", "mun"]},
    {"key": "newcastle", "en": "Newcastle United", "ja": "ニューカッスル", "aliases": ["newcastle", "newcastleunited", "ニューカッスル", "ニューカッスルユナイテッド", "new"]},
    {"key": "nottingham-forest", "en": "Nottingham Forest", "ja": "ノッティンガム・フォレスト", "aliases": ["nottinghamforest", "forest", "nottmforest", "ノッティンガムフォレスト", "ノッティンガム", "フォレスト", "nfo"]},
    {"key": "sunderland", "en": "Sunderland", "ja": "サンダーランド", "aliases": ["sunderland", "サンダーランド", "sun"]},
    {"key": "tottenham", "en": "Tottenham Hotspur", "ja": "トッテナム", "aliases": ["tottenham", "tottenhamhotspur", "spurs", "トッテナム", "トッテナムホットスパー", "スパーズ", "tot"]}
  ],
  "players": []
};
