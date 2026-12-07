"""Read and write players.js (window.PLAYERS = [ ...JSON... ];)."""
import json

PLAYERS_JS = "players.js"
HEADER = ("// N5 players. The app shows these.\n"
          "// Added and edited from the app (その他 → 編集モード), or by hand. One object per player.\n"
          "// value / valueM: market value on the day N5 introduced the player. valueNow / valueNowM: latest value, typed by hand (optional).\n")


def load():
    src = open(PLAYERS_JS, encoding="utf-8").read()
    start = src.index("[", src.index("window.PLAYERS"))
    end = src.rindex("]")
    return json.loads(src[start:end + 1])


def save(players):
    players = sorted(players, key=lambda p: p.get("postedAt") or "", reverse=True)
    text = HEADER + "window.PLAYERS = " + json.dumps(players, ensure_ascii=False, indent=2) + ";\n"
    open(PLAYERS_JS, "w", encoding="utf-8").write(text)
