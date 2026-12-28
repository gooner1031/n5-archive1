"""Import a Premier League role-type table into league-types.js.

Usage (from the repository root):
    python3 scripts/import_league.py TABLE [--dry-run] [--replace]

TABLE is a .csv, .tsv or .xlsx file. One row per player. Columns (Japanese or English headings, any order):
    クラブ, 選手名(英字), 選手名(カナ), ポジション, 保持ロール, 保持ロール2, 非保持ロール, 非保持ロール2, 特性, メモ
Only クラブ and 選手名(英字) are required. 特性 is up to 3 traits separated by "/" (or 特性1..特性3 columns).

Role and trait names are matched against the dictionary in index.html (ROLES / TRAITS), English or Japanese.
Nothing is guessed: a name that is not in the dictionary is kept as typed and listed in the report,
a row whose club is not one of the 20 clubs is skipped and listed, and "判定保留" stays as held.

A .csv of the N5 revision format ("改訂版": columns 選手, クラブ, 正規ポジション, 保持Role, 非保持Role, 保持採用方法 ...) is read too.
It revises players that are already typed: position, group, the two roles and (when the 特性 column is there) the traits are replaced (a role taken from another
position group than the player's own, e.g. a CM judged with DM roles, carries that group in its "group" field), while the Japanese name and minutes stay (with no 特性 column the traits stay too). A role whose 採用方法 rests on last season ("昨季…") is stored as a
candidate (proxy_candidate); one that rests on this season's play is stored as confirmed.

A .json in the N5 type format (n5-big6-types-v1) is read too. --only=SB takes only that position group from it
(for a file where only that group was reviewed; its in_role / out_role / traits are then stored as confirmed).
--only-marked=KEY takes only the players that have the field KEY filled in (the reviewer marks the players they reviewed,
for example supplement_retrieved_jst), whatever their group; they are stored as confirmed in the same way.

Each row is matched to a player in league.js (the FPL roster, scripts/fetch_pl_stats.py) by club and name
(full name, FPL short name, or a surname that only one player at the club has). A row that matches nobody is
skipped and listed. A row for a player already typed replaces that player's type.
--replace starts from an empty list instead. --dry-run prints the report without writing.
"""
import csv
import json
import os
import re
import sys
import unicodedata
from datetime import datetime, timezone


LEAGUE_JS = "league.js"
TYPES_JS = "league-types.js"
TYPES_HEAD = ("// Premier League 2026/27 role types (in possession / out of possession / traits), keyed by FPL player code.\n"
              "// Written by scripts/import_league.py from a table. Do not guess roles: a missing role stays missing.\n")
INDEX_HTML = "index.html"

ALIASES = {
    "arsenal": ["ars"], "aston-villa": ["villa", "アストンビラ"], "bournemouth": ["afcbournemouth"],
    "brighton": ["brightonhovealbion", "brightonandhovealbion"], "coventry": ["coventry", "コベントリー", "コヴェントリーシティ", "コベントリーシティ"],
    "crystal-palace": ["palace"], "everton": ["エバートン"], "hull": ["hull", "ハル"], "ipswich": ["ipswich", "イプスウィッチタウン"],
    "leeds": ["leeds", "リーズユナイテッド"], "liverpool": ["リバプール"],
    "man-city": ["mancity", "マンc", "マンシティ"], "man-united": ["manutd", "manunited", "マンu", "マンユナイテッド"],
    "newcastle": ["newcastle", "ニューカッスルユナイテッド"], "nottingham-forest": ["forest", "nottmforest", "ノッティンガム", "フォレスト"],
    "tottenham": ["spurs", "tottenham", "スパーズ", "トッテナムホットスパー"],
}
# Spellings a table uses that FPL spells differently (slugified table name -> FPL name).
NAME_ALIASES = {"savinho": "Sávio", "yegor-yarmolyuk": "Yehor Yarmoliuk"}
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


def cap_traits(names):
    """At most 3 traits, plus Durability."""
    return [t for t in names if t != "Durability"][:3] + (["Durability"] if "Durability" in names else [])


# ---------- league.js (read) / league-types.js (write) ----------
def load_js(path, var):
    src = open(path, encoding="utf-8").read()
    i = src.index(var)
    return json.loads(src[src.index("{", i):src.rindex("}") + 1])


def save_types(types, updated):
    keys = sorted(types, key=lambda k: (types[k]["club"], types[k]["en"].lower()))
    lines = ["window.N5_LEAGUE_TYPES = {", '  "updatedAt": %s,' % json.dumps(updated), '  "types": {' + ("" if keys else "}")]
    if keys:
        lines.append(",\n".join("    %s: %s" % (json.dumps(k), json.dumps(types[k], ensure_ascii=False)) for k in keys))
        lines.append("  }")
    lines.append("};")
    open(TYPES_JS, "w", encoding="utf-8").write(TYPES_HEAD + "\n".join(lines) + "\n")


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


# ---------- N5 type JSON (schema n5-big6-types-v1) ----------
GROUP_FIX = {"SH": "WB/SH", "WB": "WB/SH", "AM": "IH/AM", "IH": "IH/AM"}
# Candidates that come only from the position (no play data) are not a reading of the player: keep them held.
HELD_METHODS = {"position_prior"}


def basis_note(a):
    """One line on what a player's roles rest on when it is not this season's play (role_basis_annotation)."""
    if not isinstance(a, dict) or a.get("status") in (None, "", "current_season") or not a.get("label"):
        return ""
    where = " ".join(str(x) for x in (a.get("season"), a.get("club")) if x)
    if a.get("competition"):
        where += "（%s）" % a["competition"]
    played = "・".join(x for x in ("%s分" % a["minutes"] if a.get("minutes") is not None else "",
                                   "%s試合" % a["appearances"] if a.get("appearances") is not None else "") if x)
    phases = "・".join({"in": "保持", "out": "非保持"}[x] for x in ("in", "out") if x in (a.get("applies_to") or []))
    out = str(a["label"]) + ("：" + " ".join(x for x in (where, played) if x) if where or played else "")
    if phases:
        out += "。%sロールは昨季のプレーからの候補" % phases
    return out


def import_json(path, clubs, find, elsewhere, club_ja, types, skipped, warnings, only="", marked=""):
    data = json.load(open(path, encoding="utf-8"))
    rows = data.get("players") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        sys.exit("JSON に players の配列がありません")
    asof = str(data.get("as_of") or "")
    done = 0
    for n, r in enumerate(rows, start=1):
        if not isinstance(r, dict):
            continue
        if only and str(r.get("position_group") or "") != only:
            continue
        if marked and r.get(marked) in (None, "", [], {}):
            continue
        en = str(r.get("player") or "").strip()
        who = "%d件目 %s" % (n, en or "?")
        club = clubs.get(club_key(r.get("club")))
        if not club:
            skipped.append("%s：クラブ「%s」が26/27のプレミア20クラブにありません" % (who, r.get("club")))
            continue
        names = [en, r.get("source_name"), (r.get("fotmob") or {}).get("name")]
        reg = str(r.get("registration") or "")
        if "," in reg:
            last, first = [x.strip() for x in reg.split(",", 1)]
            names.insert(0, first + " " + last)
        hit = []
        for nm in [x for x in names if x]:
            hit = find(club, nm)
            if len(hit) == 1:
                break
        if len(hit) != 1:
            other = [] if hit else [p for nm in names if nm for p in elsewhere(nm)][:1]
            skipped.append("%s：%sの名簿に%s" % (who, club_ja[club],
                           ("見つかりません（FPLでは%sの所属）" % club_ja[other[0]["club"]]) if other else
                           "見つかりません（FPLの名簿にいません）" if not hit else "同じ名前の選手が複数います（" + " / ".join(p["en"] for p in hit) + "）"))
            continue
        player = hit[0]
        group = str(r.get("position_group") or "")
        group = GROUP_FIX.get(group, group)
        if group not in ROLES:
            warnings.append("%s：ロール区分「%s」が辞書にありません" % (who, r.get("position_group")))
            group = ""
        positions = [x for x in [r.get("main_position")] + list(r.get("sub_positions") or []) if isinstance(x, str) and x][:4]
        conf = {}

        def phase(ph, formal_key, assigned_key, cand_key, status_key):
            formal = r.get(formal_key)
            # A role read from last season's play (the player has no minutes this season) is a candidate, not a confirmed role.
            # role_basis_seasons gives the season per phase ({"in": "2025/26", "out": null}); older files have one role_basis_season.
            per_phase = r.get("role_basis_seasons") if isinstance(r.get("role_basis_seasons"), dict) else {}
            basis = per_phase.get("in" if ph == "inPos" else "out") if per_phase else r.get("role_basis_season")
            last_season = str(basis or "") not in ("", str(data.get("season") or "2026/27"))
            provisional = ph[:-3] in (r.get("provisional") or [])
            if formal and (last_season or provisional):
                a = {}
                name, status = formal if isinstance(formal, str) else formal.get("english"), "proxy_candidate"
            elif formal:
                name, status = formal if isinstance(formal, str) else formal.get("english"), "confirmed"
            else:
                a = r.get(assigned_key) or {}
                name = a.get("english") if isinstance(a, dict) else None
                name = name or r.get(cand_key)
                if not name:
                    return None
                if isinstance(a, dict) and a.get("method") in HELD_METHODS:
                    return {"status": "insufficient_data", "role": "", "secondary": ""}
                status = "proxy_candidate"
                if isinstance(a, dict) and a.get("confidence"):
                    conf[ph] = str(a["confidence"])
            f = find_role(group, ph, name)
            if not f:
                warnings.append("%s：辞書にないロール「%s」（そのまま入れました）" % (who, name))
            elif group and f["group"] != group:
                warnings.append("%s：%s は %s のロールではありません（%s）" % (who, f["english"], group, f["group"]))
            second = r.get(formal_key + "2")
            f2 = find_role(group, ph, second) if second else None
            return {"status": status, "role": f["english"] if f else name, "secondary": f2["english"] if f2 else (second or "")}

        in_pos = phase("inPos", "in_role", "in_possession_assigned", "in_candidate", "in_status")
        out_pos = phase("outPos", "out_role", "out_of_possession_assigned", "out_candidate", "out_status")

        def trait_names(lst):
            out = []
            for t in lst or []:
                nm = t.get("english") if isinstance(t, dict) else t
                if not nm:
                    continue
                c = find_trait(nm)
                if not c:
                    warnings.append("%s：辞書にない特性「%s」（そのまま入れました）" % (who, nm))
                if (c or nm) not in out:
                    out.append(c or nm)
            return cap_traits(out)
        traits = trait_names(r.get("traits"))
        if str(r.get("role_basis_season") or "") not in ("", "2026/27") and traits:
            r = dict(r, assigned_traits=r.get("traits"), traits=[])
            traits = []
        if r.get("out_not_applicable"):
            out_pos = {"status": "not_applicable", "role": "", "secondary": ""}
        # No role at all for a phase = not enough play to judge it: keep it held rather than "not registered".
        held = {"status": "insufficient_data", "role": "", "secondary": ""}
        if group and (in_pos or out_pos or r.get("trait_assignment_reason")):
            in_pos, out_pos = in_pos or dict(held), out_pos or dict(held)
        cands = [t for t in trait_names(r.get("assigned_traits") or r.get("trait_candidates")) if t not in traits][:max(3 - len(traits), 0)]
        profile = {"group": group, "inPos": in_pos, "outPos": out_pos, "traits": traits, "note": basis_note(r.get("role_basis_annotation"))}
        entry = {"en": player["en"], "club": club, "ja": "", "positions": positions,
                 "profile": profile if (in_pos or out_pos or traits) else None}
        if conf:
            entry["conf"] = conf
        if cands:
            entry["traitCand"] = cands
        if r.get("minutes") is not None:
            entry["min"] = r.get("minutes")
        if asof:
            entry["asof"] = asof
        old = types.get(str(player["fpl"]))
        if old and old.get("ja"):
            entry["ja"] = old["ja"]
        types[str(player["fpl"])] = entry
        done += 1
    return done


# 表示ポジション / ロール判定グループ are in the later versions of the file: they win over 正規ポジション when present.
OPTIONAL_REV = {"disp", "judge", "traits", "trait_season"}
REV_COLUMNS = {"traits": "特性", "trait_season": "特性参照シーズン", "disp": "表示ポジション", "judge": "ロール判定グループ", "en": "選手", "club": "クラブ", "pos": "正規ポジション", "old": "旧主ポジション", "most": "先発最多位置",
               "in": "保持Role", "in_group": "保持根拠ポジション群", "in_how": "保持採用方法", "in_season": "保持参照シーズン", "in_club": "保持根拠クラブ", "in_comp": "保持根拠大会",
               "out": "非保持Role", "out_group": "非保持根拠ポジション群", "out_how": "非保持採用方法", "out_season": "非保持参照シーズン", "out_club": "非保持根拠クラブ", "out_comp": "非保持根拠大会"}


def import_revision(header, rows, clubs, find, elsewhere, club_ja, types, skipped, warnings):
    idx = {k: header.index(v) for k, v in REV_COLUMNS.items() if v in header}
    miss = [v for k, v in REV_COLUMNS.items() if k not in idx and k not in OPTIONAL_REV]
    if miss:
        sys.exit("改訂版CSVに必要な列がありません：" + " / ".join(miss))
    done = 0
    for line, r in enumerate(rows, start=2):
        if not any(r):
            continue
        def c(k):
            return r[idx[k]].strip() if k in idx and idx[k] < len(r) else ""
        en, club = c("en"), clubs.get(club_key(c("club")))
        who = "%d行目 %s" % (line, en)
        if not club:
            skipped.append("%s：クラブ「%s」が26/27のプレミア20クラブにありません" % (who, c("club")))
            continue
        hit = find(club, en)
        if not hit and slugify(en) in NAME_ALIASES:
            hit = find(club, NAME_ALIASES[slugify(en)])
        if len(hit) != 1:
            other = [] if hit else elsewhere(en)[:1]
            skipped.append("%s：%sの名簿に%s" % (who, club_ja[club], ("見つかりません（FPLでは%sの所属）" % club_ja[other[0]["club"]]) if other else
                           "見つかりません" if not hit else "同じ名前の選手が複数います（" + " / ".join(p["en"] for p in hit) + "）"))
            continue
        player = hit[0]
        shown = c("disp") or c("pos")
        pos = parse_positions(shown)
        group = GROUP_FIX.get(c("judge"), c("judge")) or next((POS_GROUP[p] for p in pos if p in POS_GROUP), "")
        if group not in ROLES:
            skipped.append("%s：ポジション「%s」からロール区分が決まりません" % (who, shown))
            continue
        positions = pos + [p for p in parse_positions(c("pos")) + parse_positions(c("most")) if p not in pos]
        positions = positions[:3]
        notes = []

        def phase(key, ph, label):
            name = c(key)
            if not name:
                return {"status": "insufficient_data", "role": "", "secondary": ""}
            basis = GROUP_FIX.get(c(key + "_group"), c(key + "_group")) or group
            f = find_role(basis, ph, name)
            if not f:
                warnings.append("%s：辞書にないロール「%s」（そのまま入れました）" % (who, name))
            elif f["group"] != basis:
                warnings.append("%s：%s は %s のロールではありません（%s）" % (who, f["english"], basis, f["group"]))
            last = "昨季" in c(key + "_how")
            if last:
                notes.append("%sロールは昨季（%s）の%s・%sの記録から" % (label, c(key + "_season"), c(key + "_club"), c(key + "_comp")))
            out = {"status": "proxy_candidate" if last else "confirmed", "role": f["english"] if f else name, "secondary": ""}
            if basis != group:
                out["group"] = basis  # the role belongs to this position group, not the player's own
            return out

        in_pos, out_pos = phase("in", "inPos", "保持"), phase("out", "outPos", "非保持")
        if c("old") and c("old") != shown:
            notes.insert(0, "ポジション %s → %s" % (c("old"), shown))
        old = types.get(str(player["fpl"])) or {}
        op = old.get("profile") or {}
        traits, cands = op.get("traits", []), old.get("traitCand")
        if "traits" in idx:
            # Traits in the table replace the old ones. "—" = not enough basis (none). Traits read from last season's play are candidates.
            names = []
            for t in re.split(r"\s*[/／]\s*", c("traits")):
                t = t.strip()
                if t and t not in ("—", "-", "－"):
                    f = find_trait(t)
                    if not f:
                        warnings.append("%s：辞書にない特性「%s」（そのまま入れました）" % (who, t))
                    names.append(f or t)
            names = names[:3]
            season = c("trait_season")
            if names and season and season != "2026/27":
                traits, cands = [], names
                notes.append("特性は昨季（%s）の記録から" % season)
            else:
                traits, cands = (names if season == "2026/27" else []), None
        entry = {"en": player["en"], "club": club, "ja": old.get("ja", ""), "positions": positions,
                 "profile": {"group": group, "inPos": in_pos, "outPos": out_pos, "traits": traits, "note": "。".join(notes)}}
        if cands:
            entry["traitCand"] = cands
        if old.get("min") is not None:
            entry["min"] = old["min"]
        entry["asof"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        types[str(player["fpl"])] = entry
        done += 1
    return done


def main(argv):
    global ROLES, TRAITS
    only = next((a.split("=", 1)[1] for a in argv if a.startswith("--only=")), "")
    marked = next((a.split("=", 1)[1] for a in argv if a.startswith("--only-marked=")), "")
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__)
    dry, replace = "--dry-run" in argv, "--replace" in argv
    ROLES, TRAITS = load_dictionary()
    league = load_js(LEAGUE_JS, "window.N5_LEAGUE")
    if not league.get("players"):
        sys.exit("league.js に選手がいません。先に scripts/fetch_pl_stats.py で名簿を取り込んでください")
    old = {} if replace else load_js(TYPES_JS, "window.N5_LEAGUE_TYPES").get("types", {})
    clubs = {}
    for c in league["clubs"]:
        for a in [c["key"], c["en"], c["ja"], c.get("short", "")] + ALIASES.get(c["key"], []):
            clubs[club_key(a)] = c["key"]
    club_ja = {c["key"]: c["ja"] for c in league["clubs"]}

    # Name keys per club: full name, FPL short name, and a surname held by one player only.
    by_club = {}
    for p in league["players"]:
        by_club.setdefault(p["club"], []).append(p)
    def find(club, name):
        k = slugify(name)
        pool = by_club.get(club, [])
        hit = [p for p in pool if k in (slugify(p["en"]), slugify(p.get("short")))]
        if not hit:
            last = k.split("-")[-1] if k else ""
            hit = [p for p in pool if last and slugify(p["en"]).split("-")[-1] == last]
        if not hit and k:
            # Every word of the name appears in the FPL name, in any order ("Ezri Konsa" / "Ezri Konsa Ngoyo", "Wataru Endo" / "Endo Wataru").
            words = set(k.split("-"))
            hit = [p for p in pool if words <= set(slugify(p["en"]).split("-") + slugify(p.get("short")).split("-"))]
        return hit

    def elsewhere(name):
        k = slugify(name)
        return [p for c in by_club for p in by_club[c] if k and k in (slugify(p["en"]), slugify(p.get("short")))]

    types = dict(old)
    skipped, warnings, done = [], [], 0
    if args[0].lower().endswith(".json"):
        done = import_json(args[0], clubs, find, elsewhere, club_ja, types, skipped, warnings, only, marked)
        return report(league, by_club, club_ja, types, done, skipped, warnings, dry)

    header, rows = read_table(args[0])
    if "保持Role" in header and "正規ポジション" in header:
        done = import_revision(header, rows, clubs, find, elsewhere, club_ja, types, skipped, warnings)
        return report(league, by_club, club_ja, types, done, skipped, warnings, dry)
    cols, trait_cols = map_columns(header)
    if "club" not in cols or "en" not in cols:
        sys.exit("「クラブ」と「選手名(英字)」の列が見つかりません。1行目の見出し：" + " / ".join(header))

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
        hit = find(club, en)
        if len(hit) != 1:
            skipped.append("%d行目 %s：%sの名簿に%s" % (line, en, club_ja[club],
                           "見つかりません" if not hit else "同じ名前の選手が複数います（" + " / ".join(p["en"] for p in hit) + "）"))
            continue
        player = hit[0]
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
        if positions and not group:
            warnings.append("%s：ポジション「%s」からロール区分が決まりません" % (who, cell(r, "pos")))
        profile = {"group": group, "inPos": phase("in1", "in2", "inPos"), "outPos": phase("out1", "out2", "outPos"),
                   "traits": traits, "note": cell(r, "note")}
        types[str(player["fpl"])] = {"en": player["en"], "club": club, "ja": cell(r, "ja"), "positions": positions,
                                     "profile": profile if (profile["inPos"] or profile["outPos"] or traits) else None}
        done += 1

    return report(league, by_club, club_ja, types, done, skipped, warnings, dry)


def report(league, by_club, club_ja, types, done, skipped, warnings, dry):
    per_club = {}
    for t in types.values():
        per_club[t["club"]] = per_club.get(t["club"], 0) + 1
    print("取り込み %d行（タイプ登録 合計 %d人 / 名簿 %d人）" % (done, len(types), len(league["players"])))
    print("クラブ別：" + "、".join("%s %d/%d" % (club_ja[c["key"]], per_club.get(c["key"], 0), len(by_club.get(c["key"], []))) for c in league["clubs"]))
    for title, items in (("取り込めなかった行", skipped), ("確認してほしい点", warnings)):
        if items:
            print("\n%s（%d）" % (title, len(items)))
            for x in items:
                print("- " + x)
    if dry:
        print("\n--dry-run のため league-types.js は書き換えていません")
        return
    save_types(types, datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    print("\nleague-types.js を書き換えました")


if __name__ == "__main__":
    main(sys.argv[1:])
