"""Fetch every Premier League player's name, this season's stats and past Premier League seasons from the
official Fantasy Premier League (FPL) API, and write league.js and league-history.json.

Run from the repository root:  python3 scripts/fetch_pl_stats.py
Runs every day in .github/workflows/pl-stats.yml. Needs network access to fantasy.premierleague.com.

league.js            window.N5_LEAGUE: clubs, players (name, club, position, birth date, shirt number, this season's stats)
league-history.json  past Premier League seasons per player (loaded when a player page opens)
Role types are not touched here: they live in league-types.js (scripts/import_league.py).
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from datetime import datetime, timezone, timedelta

API = os.environ.get("FPL_API", "https://fantasy.premierleague.com/api/")  # FPL_API: a local copy for testing
LEAGUE_JS = "league.js"
HISTORY_JSON = "league-history.json"
SEASON = "2026/27"
UA = "Mozilla/5.0 (compatible; n5-archive stats bot; +https://github.com/gooner1031/n5-archive1)"

# The 20 clubs of 2026/27 (sources in N5_LEAGUE.sources). key, English, Japanese, FPL short name.
CLUBS = [
    ("arsenal", "Arsenal", "アーセナル", "ARS"),
    ("aston-villa", "Aston Villa", "アストン・ヴィラ", "AVL"),
    ("bournemouth", "Bournemouth", "ボーンマス", "BOU"),
    ("brentford", "Brentford", "ブレントフォード", "BRE"),
    ("brighton", "Brighton & Hove Albion", "ブライトン", "BHA"),
    ("chelsea", "Chelsea", "チェルシー", "CHE"),
    ("coventry", "Coventry City", "コヴェントリー", "COV"),
    ("crystal-palace", "Crystal Palace", "クリスタル・パレス", "CRY"),
    ("everton", "Everton", "エヴァートン", "EVE"),
    ("fulham", "Fulham", "フラム", "FUL"),
    ("hull", "Hull City", "ハル・シティ", "HUL"),
    ("ipswich", "Ipswich Town", "イプスウィッチ", "IPS"),
    ("leeds", "Leeds United", "リーズ", "LEE"),
    ("liverpool", "Liverpool", "リヴァプール", "LIV"),
    ("man-city", "Manchester City", "マンチェスター・シティ", "MCI"),
    ("man-united", "Manchester United", "マンチェスター・ユナイテッド", "MUN"),
    ("newcastle", "Newcastle United", "ニューカッスル", "NEW"),
    ("nottingham-forest", "Nottingham Forest", "ノッティンガム・フォレスト", "NFO"),
    ("sunderland", "Sunderland", "サンダーランド", "SUN"),
    ("tottenham", "Tottenham Hotspur", "トッテナム", "TOT"),
]
SOURCES = [
    {"label": "Fantasy Premier League（プレミアリーグ公式）：選手名簿・スタッツ", "url": "https://fantasy.premierleague.com/"},
    {"label": "Premier League：The 2026/27 Premier League season officially starts（クラブ構成）",
     "url": "https://www.premierleague.com/en/news/4673099/the-202627-premier-league-season-officially-starts"},
]
POS = {1: "GK", 2: "DF", 3: "MF", 4: "FW"}
# Past seasons: one array per season, in this column order (kept short so the file stays small).
HIST_COLS = ["season", "min", "st", "g", "a", "xg", "xa", "cs", "gc", "sv", "yc", "rc"]
FOLD = {"ø": "o", "Ø": "o", "æ": "ae", "Æ": "ae", "ß": "ss", "đ": "d", "Đ": "d", "ł": "l", "Ł": "l", "ı": "i", "œ": "oe", "þ": "th", "ð": "d"}


def slugify(s):
    """Same as slugify() in index.html."""
    s = "".join(FOLD.get(c, c) for c in str(s or ""))
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60].rstrip("-")


def get(path, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(API + path, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # network hiccup or rate limit: wait and retry
            if i == tries - 1:
                raise
            print("retry %s (%s)" % (path, e), file=sys.stderr)
            time.sleep(2 * (i + 1))


def num(v, places=None):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return 0
    if places is None:
        return int(round(f))
    return round(f, places)


def num_opt(v):
    """Like num(), but None when FPL does not give the field (so the page can leave it out)."""
    if v is None or v == "":
        return None
    return num(v)


def main():
    boot = get("bootstrap-static/")
    by_short = {c[3]: c for c in CLUBS}
    teams = {}
    for t in boot["teams"]:
        c = by_short.get(t.get("short_name"))
        if not c:
            sys.exit("FPLのクラブ %s（%s）が26/27の20クラブにありません。CLUBS を確認してください" % (t.get("name"), t.get("short_name")))
        teams[t["id"]] = c[0]
    if len(set(teams.values())) != 20:
        sys.exit("FPLのクラブが20になりません：%s" % sorted(set(teams.values())))

    players, history, names = [], {}, {}
    elements = [e for e in boot["elements"] if not e.get("removed") and e.get("team") in teams]
    for n, e in enumerate(elements):
        summ = get("element-summary/%d/" % e["id"])
        time.sleep(0.15)
        played = [h for h in summ.get("history", []) if num(h.get("minutes")) > 0]
        en = (str(e.get("first_name") or "") + " " + str(e.get("second_name") or "")).strip()
        p = {
            "id": "",
            "fpl": e["code"],
            "en": en,
            "short": e.get("known_name") or e.get("web_name") or "",
            "club": teams[e["team"]],
            "pos": POS.get(e.get("element_type"), ""),
            "no": e.get("squad_number"),
            "born": e.get("birth_date") or "",
            "joined": e.get("team_join_date") or "",
            "now": {
                "ap": len(played), "st": num(e.get("starts")), "min": num(e.get("minutes")),
                "g": num(e.get("goals_scored")), "a": num(e.get("assists")),
                "xg": num(e.get("expected_goals"), 2), "xa": num(e.get("expected_assists"), 2),
                "cs": num(e.get("clean_sheets")), "gc": num(e.get("goals_conceded")), "sv": num(e.get("saves")),
                "yc": num(e.get("yellow_cards")), "rc": num(e.get("red_cards")),
                # Defensive actions FPL counts (tackles, ball recoveries, clearances+blocks+interceptions). FPL has no shots or key passes.
                "tk": num_opt(e.get("tackles")), "rec": num_opt(e.get("recoveries")), "cbi": num_opt(e.get("clearances_blocks_interceptions")),
            },
        }
        players.append(p)
        past = []
        for h in summ.get("history_past", []):
            past.append([h.get("season_name", ""), num(h.get("minutes")), num(h.get("starts")), num(h.get("goals_scored")),
                         num(h.get("assists")), num(h.get("expected_goals"), 2), num(h.get("expected_assists"), 2),
                         num(h.get("clean_sheets")), num(h.get("goals_conceded")), num(h.get("saves")),
                         num(h.get("yellow_cards")), num(h.get("red_cards"))])
        if past:
            history[str(e["code"])] = past
        if (n + 1) % 100 == 0:
            print("%d / %d" % (n + 1, len(elements)), file=sys.stderr)

    # Stable ids from the name; add the club when two players share a name.
    for p in players:
        names[slugify(p["en"])] = names.get(slugify(p["en"]), 0) + 1
    for p in players:
        base = slugify(p["en"]) or str(p["fpl"])
        p["id"] = base if names[base] == 1 else base + "-" + p["club"]
    order = {c[0]: i for i, c in enumerate(CLUBS)}
    players.sort(key=lambda p: (order[p["club"]], p["en"].lower()))

    jst = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    head = ("// Premier League 2026/27: every player's name, club and this season's stats, from the official\n"
            "// Fantasy Premier League API. Written by scripts/fetch_pl_stats.py (daily, .github/workflows/pl-stats.yml).\n"
            "// Do not edit by hand. Role types are in league-types.js; past seasons in league-history.json.\n")
    clubs = [{"key": c[0], "en": c[1], "ja": c[2], "short": c[3]} for c in CLUBS]
    lines = ["window.N5_LEAGUE = {",
             '  "season": %s,' % json.dumps(SEASON),
             '  "league": "プレミアリーグ",',
             '  "asof": %s,' % json.dumps(jst + " JST"),
             '  "sources": ' + json.dumps(SOURCES, ensure_ascii=False) + ",",
             '  "clubs": [', ",\n".join("    " + json.dumps(c, ensure_ascii=False) for c in clubs), "  ],",
             '  "players": [', ",\n".join("    " + json.dumps(p, ensure_ascii=False) for p in players), "  ]",
             "};"]
    open(LEAGUE_JS, "w", encoding="utf-8").write(head + "\n".join(lines) + "\n")
    out = {"asof": jst + " JST", "cols": HIST_COLS, "players": history}
    open(HISTORY_JSON, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("%d players, %d with past seasons" % (len(players), len(history)))


if __name__ == "__main__":
    main()
