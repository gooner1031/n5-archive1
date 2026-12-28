"""Fetch the ScoutingStats numbers scripts/judge.py needs.

Usage:  python3 scripts/fetch_scoutingstats.py OUT.json

Reads only endpoints that scoutingstats.ai's robots.txt allows (/api/scatterplot-data and
/api/v4/player/<id>/overview), one request at a time with a pause. The pages behind the site's bot
check are not read. The free data covers the Premier League: every player with minutes this season
(the player page's numbers and percentiles), the list numbers of last season, and the pages of the
players N5 introduced from other leagues (scripts/ss_ids.json).
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://scoutingstats.ai/api/"
UA = "n5-stats-fetch/1.0"
PAUSE = 1.5
POSITIONS = "Defender,Midfielder,Attacker,Goalkeeper"
LAST_SEASON = "2025/2026"
# List columns for last season, two per request.
LIST_STATS = ["Goals", "Assists", "Tackles", "Interceptions", "Clearances", "Blocks", "Key Passes", "Accurate Passes",
              "Passes Total", "Long Balls", "Dribble Attempts", "Dribbles Completed", "Crosses Total", "Crosses Accurate",
              "Aerials Won", "Duels Won", "Fouls Committed", "Fouls Drawn", "Touches", "Big Chances Created",
              "Shots Total", "Dispossessed", "Dribbled Past", "Ball Recovery", "Offsides Provoked", "Last Man Tackle",
              "Saves", "xG", "xGOT", "Good High Claims", "Saves Inside Box", "Minutes Played"]


def get(path, params=None):
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    for attempt in range(3):
        time.sleep(PAUSE * (1 + 4 * attempt))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                sys.exit("ScoutingStats が %d を返したので中止します：%s" % (e.code, url))
            if e.code == 404:
                return None
        except (OSError, ValueError):
            pass
    print("取得できませんでした：" + url, file=sys.stderr)
    return None


def season_list(season=None):
    """player_id -> row with every LIST_STATS column."""
    rows = {}
    for i in range(0, len(LIST_STATS), 2):
        a, b = LIST_STATS[i], LIST_STATS[i + 1]
        params = {"leagues": 8, "positions": POSITIONS, "stat1": a, "stat2": b}
        if season:
            params["season"] = season
        for x in get("scatterplot-data", params) or []:
            r = rows.setdefault(str(x["player_id"]), {k: x.get(k) for k in
                                ("name", "teamname", "detailed_position", "minutes", "age")})
            r[a], r[b] = x.get("value1"), x.get("value2")
    return rows


def main(out):
    current = {str(x["player_id"]): x for x in get("scatterplot-data", {"leagues": 8, "positions": POSITIONS}) or []}
    extra = json.load(open("scripts/ss_ids.json", encoding="utf-8"))
    print("今季 %d人 + N5紹介 %d人" % (len(current), len(extra)), flush=True)
    pages = {}
    for n, pid in enumerate(list(current) + [str(v) for v in extra.values() if str(v) not in current], start=1):
        d = get("v4/player/%s/overview" % pid)
        if d:
            pages[pid] = {"stats": d.get("current_stats") or {},
                          "position": (d.get("fm_ratings") or {}).get("detailed_position")}
        if n % 50 == 0:
            print(n, flush=True)
    last = season_list(LAST_SEASON)
    json.dump({"fetched": time.strftime("%Y-%m-%d", time.gmtime()), "current": current, "pages": pages,
               "last": last, "extra": extra}, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    print("完了：選手ページ %d、前季 %d" % (len(pages), len(last)))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
