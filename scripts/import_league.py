"""Import a Premier League role-type table into league.js.

Usage (from the repository root):
    python3 scripts/import_league.py TABLE [--dry-run] [--replace]

TABLE is a .csv, .tsv or .xlsx file. One row per player. Columns (Japanese or English headings, any order):
    クラブ, 選手名(英字), 選手名(カナ), ポジション, 保持ロール, 保持ロール2, 非保持ロール, 非保持ロール2, 特性, メモ
Only クラブ and 選手名(英字) are required. 特性 is up to 3 traits separated by "/" (or 特性1..特性3 columns).

Role and trait names are matched against the dictionary in index.html (ROLES / TRAITS), English or Japanese.
Nothing is guessed: a name that is not in the dictionary is kept as typed and listed in the report,
a row whose club is not one of the 20 clubs is skipped and listed, and "判定保留" stays as held.

Rows are merged into league.js by (name, club): a row for a player already there replaces that player's data.
--replace starts from an empty list instead. --dry-run prints the report without writing.
"""
import csv
import json
import os
import re
import sys
import unicodedata
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import players_io  # noqa: E402

LEAGUE_JS = "league.js"
INDEX_HTML = "index.html"

POS_GROUP = {"GK": "GK", "CB": "CB", "LCB": "CB", "RCB": "CB", "SB": "SB", "LSB": "SB", "LB": "SB", "RSB": "SB", "RB": "SB",
             "DM": "DM", "CM": "CM", "AM": "IH/AM", "IH": "IH/AM", "WB": "WB/SH", "LWB": "WB/SH", "RWB": "WB/SH",
             "LM": "WB/SH", "RM": "WB/SH", "SH": "WB/SH", "WG": "WG", "LW": "WG", "RW": "WG", "SS": "CF", "CF": "CF", "ST": "CF", "FW": "CF"}
HELD = re.compile(r"判定保留|^N/?A$|保留", re.I)

COLUMNS = {
    "club": ["クラブ", "club", "team", "チーム", "所属"],
    "en": ["選手名英字", "英字", "英語名", "nameen", "name", "player", "playername", "選手名", "en"],
    "ja": ["選手名カナ", "カナ", "日本語名", "選手名日本語", "nameja", "ja"],
    "pos": ["ポジション", "position", "positions", "pos"],
    "in1": ["保持ロール", "保持", "inrole", "inpossession", "inpos"],
    "in2": ["保持ロール2", "保持2", "inrole2", "inpossession2", "inpos2"],
    "out1": ["非保持ロール", "非保持", "outrole", "outofpossession", "outpos"],
    "out2": ["非保持ロール2", "非保持2", "outrole2", "outofpossession2", "outpos2"],
    "traits": ["特性", "traits", "trait"],
    "note": ["メモ", "備考", "note", "notes", "判定根拠"],
}


def rkey(s):
    """Same as rkey() in index.html: NFKC, lower case, letters/digits/Japanese only."""
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    return re.sub(r"[^a-z0-9぀-ヿ㐀-鿿]", "", s)


def club_key(s):
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return re.sub(r"[\s.\-・･＝=&'’()（）]", "", s)


FOLD = {"ø": "o", "Ø": "o", "æ": "ae", "Æ": "ae", "ß": "ss", "đ": "d", "Đ": "d", "ł": "l", "Ł": "l", "ı": "i", "œ": "oe", "þ": "th", "ð": "d"}


def slugify(s):
    """Same as slugify() in index.html."""
    s = "".join(FOLD.get(c, c) for c in str(s or ""))
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:60].rstrip("-")


# ---------- dictionary (read from index.html so there is one copy) ----------
def load_dictionary():
    src = open(INDEX_HTML, encoding="utf-8").read()
    m = re.search(r"var ROLES = (\{.*?\n  \});", src, re.S)
    t = re.search(r"var TRAITS = (\[.*?\]);", src, re.S)
    if not m or not t:
        sys.exit("index.html に ROLES / TRAITS が見つかりません")
    body = m.group(1).replace("'", '"')
    body = re.sub(r"(\s)(inPos|outPos):", r'\1"\2":', body)
    roles = json.loads(body)
    return roles, json.loads(t.group(1))


ROLES, TRAITS = None, None


def find_role(group, phase, name):
    k = rkey(name)
    if not k:
        return None
    groups = list(ROLES)
    order = [group] + [g for g in groups if g != group] if group in ROLES else groups
    for g in order:
        for r in ROLES[g].get(phase, []):
            if rkey(r[0]) == k or rkey(r[1]) == k:
                return {"english": r[0], "group": g}
    return None


def find_trait(name):
    k = rkey(name)
    for t in TRAITS:
        if rkey(t) == k:
            return t
    return None


# ---------- league.js ----------
def load_league():
    src = open(LEAGUE_JS, encoding="utf-8").read()
    i = src.index("window.N5_LEAGUE")
    head = src[:i]
    start = src.index("{", i)
    end = src.rindex("}")
    return head, json.loads(src[start:end + 1])


def save_league(head, data):
    clubs = data["clubs"]
    order = {c["key"]: n for n, c in enumerate(clubs)}
    data["players"] = sorted(data["players"], key=lambda p: (order.get(p.get("club"), 99), p.get("en", "").lower()))
    # One club per line keeps the file readable and diffs small; players are one object each.
    lines = ['window.N5_LEAGUE = {']
    for k in ("season", "league"):
        lines.append('  %s: %s,' % (json.dumps(k), json.dumps(data[k], ensure_ascii=False)))
    lines.append('  "sources": ' + json.dumps(data["sources"], ensure_ascii=False, indent=2).replace("\n", "\n  ") + ",")
    lines.append('  "updatedAt": %s,' % json.dumps(data.get("updatedAt", "")))
    lines.append('  "clubs": [')
    lines.append(",\n".join("    " + json.dumps(c, ensure_ascii=False) for c in clubs))
    lines.append('  ],')
    lines.append('  "players": [' + ("" if data["players"] else "]"))
    if data["players"]:
        lines.append(",\n".join("    " + json.dumps(p, ensure_ascii=False) for p in data["players"]))
        lines.append('  ]')
    lines.append('};')
    open(LEAGUE_JS, "w", encoding="utf-8").write(head + "\n".join(lines) + "\n")


# ---------- table ----------
def read_table(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".xlsx", ".xlsm"):
        import openpyxl
        ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
        rows = [["" if v is None else str(v) for v in r] for r in ws.iter_rows(values_only=True)]
    else:
        raw = open(path, encoding="utf-8-sig").read()
        delim = "\t" if ext == ".tsv" or raw.split("\n", 1)[0].count("\t") > raw.split("\n", 1)[0].count(",") else ","
        rows = list(csv.reader(raw.splitlines(), delimiter=delim))
    rows = [[c.strip() for c in r] for r in rows]
    while rows and not any(rows[0]):
        rows.pop(0)
    if not rows:
        sys.exit("表が空です")
    return rows[0], rows[1:]


def map_columns(header):
    keys = [rkey(h) for h in header]
    found, traits_cols = {}, []
    for field, names in COLUMNS.items():
        if field == "traits":
            continue
        for i, k in enumerate(keys):
            if k in [rkey(n) for n in names] and field not in found and i not in found.values():
                found[field] = i
    for i, k in enumerate(keys):
        if re.fullmatch(r"(特性|traits?)\d?", k) and i not in found.values():
            traits_cols.append(i)
    return found, traits_cols


def parse_positions(s):
    s = re.sub(r"[（(][^）)]*[）)]", " ", unicodedata.normalize("NFKC", s or "")).upper()
    out = []
    for t in re.split(r"[・･/,、\s]+", s):
        t = re.sub(r"[^A-Z]", "", t)
        if 1 <= len(t) <= 3 and t not in out:
            out.append(t)
    return out[:4]


def main(argv):
    global ROLES, TRAITS
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__)
    dry, replace = "--dry-run" in argv, "--replace" in argv
    ROLES, TRAITS = load_dictionary()
    head, data = load_league()
    clubs = {}
    for c in data["clubs"]:
        for a in [c["key"], c["en"], c["ja"]] + c.get("aliases", []):
            clubs[club_key(a)] = c["key"]
    club_ja = {c["key"]: c["ja"] for c in data["clubs"]}

    n5 = players_io.load()
    n5_by_slug = {slugify(p.get("en")): p["id"] for p in n5 if p.get("en")}
    n5_by_ja = {rkey(p.get("ja")): p["id"] for p in n5 if p.get("ja")}

    header, rows = read_table(args[0])
    cols, trait_cols = map_columns(header)
    if "club" not in cols or "en" not in cols:
        sys.exit("「クラブ」と「選手名(英字)」の列が見つかりません。1行目の見出し：" + " / ".join(header))

    players = [] if replace else list(data["players"])
    index = {(slugify(p["en"]), p["club"]): n for n, p in enumerate(players)}
    skipped, warnings, linked, added, updated = [], [], [], 0, 0

    def cell(r, f):
        i = cols.get(f)
        return r[i].strip() if i is not None and i < len(r) else ""

    for line, r in enumerate(rows, start=2):
        if not any(r):
            continue
        en, club_raw = cell(r, "en"), cell(r, "club")
        club = clubs.get(club_key(club_raw))
        if not en:
            skipped.append("%d行目：英字の選手名がありません" % line)
            continue
        if not club:
            skipped.append("%d行目 %s：クラブ「%s」が26/27のプレミア20クラブにありません" % (line, en, club_raw))
            continue
        positions = parse_positions(cell(r, "pos"))
        group = next((POS_GROUP[p] for p in positions if p in POS_GROUP), "")
        who = "%d行目 %s" % (line, en)

        def phase(main, sub, ph):
            names = [x for x in (cell(r, main), cell(r, sub)) if x]
            if not names:
                return None
            if HELD.search(names[0]):
                return {"status": "insufficient_data", "role": "", "secondary": ""}
            got = []
            for n in names[:2]:
                f = find_role(group, ph, n)
                if not f:
                    warnings.append("%s：辞書にないロール「%s」（そのまま入れました）" % (who, n))
                    got.append(n)
                    continue
                if group and f["group"] != group:
                    warnings.append("%s：%s は %s のロールではありません（%s）" % (who, f["english"], group, f["group"]))
                got.append(f["english"])
            return {"status": "confirmed", "role": got[0], "secondary": got[1] if len(got) > 1 else ""}

        raw_traits = []
        for i in ([cols["traits"]] if "traits" in cols else []) + trait_cols:
            if i < len(r) and r[i].strip():
                raw_traits += [t.strip() for t in re.split(r"\s*[/／,、・\n]\s*", r[i]) if t.strip()]
        if len(raw_traits) > 3:
            warnings.append("%s：特性は最大3つです。最初の3つだけ入れました" % who)
        traits = []
        for t in raw_traits[:3]:
            c = find_trait(t)
            if not c:
                warnings.append("%s：辞書にない特性「%s」（そのまま入れました）" % (who, t))
            traits.append(c or t)

        profile = {"group": group, "inPos": phase("in1", "in2", "inPos"), "outPos": phase("out1", "out2", "outPos"),
                   "traits": traits, "note": cell(r, "note")}
        if not group:
            warnings.append("%s：ポジション「%s」からロール区分が決まりません" % (who, cell(r, "pos")))
        entry = {"id": "", "en": en, "ja": cell(r, "ja"), "club": club, "positions": positions,
                 "profile": profile if (profile["inPos"] or profile["outPos"] or traits) else None}
        n5id = n5_by_slug.get(slugify(en)) or (n5_by_ja.get(rkey(entry["ja"])) if entry["ja"] else None)
        if n5id:
            entry["n5Id"] = n5id
            linked.append("%s → 紹介済み（%s）" % (en, n5id))
        k = (slugify(en), club)
        if k in index:
            players[index[k]] = entry
            updated += 1
        else:
            index[k] = len(players)
            players.append(entry)
            added += 1

    # Stable, unique ids: name slug, plus the club when two players share a name.
    seen = {}
    for p in players:
        base = slugify(p["en"]) or "player"
        seen[base] = seen.get(base, 0) + 1
    for p in players:
        base = slugify(p["en"]) or "player"
        p["id"] = base if seen[base] == 1 else base + "-" + p["club"]

    per_club = {}
    for p in players:
        per_club[p["club"]] = per_club.get(p["club"], 0) + 1

    print("追加 %d人・更新 %d人（合計 %d人）" % (added, updated, len(players)))
    print("クラブ別：" + "、".join("%s %d" % (club_ja[c["key"]], per_club.get(c["key"], 0)) for c in data["clubs"]))
    for title, items in (("取り込めなかった行", skipped), ("確認してほしい点", warnings), ("紹介済みの選手とつながった行", linked)):
        if items:
            print("\n%s（%d）" % (title, len(items)))
            for x in items:
                print("- " + x)
    if dry:
        print("\n--dry-run のため league.js は書き換えていません")
        return
    data["players"] = players
    data["updatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    save_league(head, data)
    print("\nleague.js を書き換えました")


if __name__ == "__main__":
    main(sys.argv[1:])
