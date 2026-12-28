"""Judge roles and traits by the N5 rules (scripts/N5_RULES.md) from ScoutingStats numbers.

Usage (from the repository root):
    python3 scripts/judge.py DATA.json -o OUT.json
    python3 scripts/import_league.py OUT.json

DATA.json is the N5 type format (n5-big6-types-v1): {"as_of": ..., "players": [{"player", "club",
"position_group", "minutes", "raw": {ScoutingStats search-list tabs}}, ...]}. Only "raw" numbers are read
(plus the player's position, minutes and team possession); every other judgement in the file is ignored.
The comparison is inside this file, so it must hold the whole league.

A number the data does not have is never guessed: a trait that needs it is simply not given (see NOT_IN_LIST).
"""
import json
import statistics
import sys

ROLE_MIN, TRAIT_MIN = 900, 300
DATA_COHORT = {"WB": ("SB", "WB"), "SH": ("WG", "SH")}

# Rules that use numbers the search list does not carry (they are on each player's page): never given from this data.
NOT_IN_LIST = ["1v1 Defender（Challenges won, share）", "Ball Recovery / Ball Hunter（Ball recoveries）",
               "Offside Trap（Offsides provoked）", "Last-Line Defender の Last-man tackles", "High Claims",
               "Close-Range Saves（Saves inside the box, share）"]


# ---------- numbers ----------
def num(v):
    if v in (None, "", "–", "-", "—"):
        return None
    try:
        return float(str(v).replace("%", "").replace("−", "-").replace(",", "").replace("€", "").strip())
    except ValueError:
        return None


def div(a, b):
    return a / b if a is not None and b else None


def metrics(p):
    """ScoutingStats list row -> the numbers the rules use (per 90, or rates in %)."""
    flat = {}
    for tab in (p.get("raw") or {}).values():
        for k, v in tab.items():
            if num(v) is not None:
                flat.setdefault(k, num(v))
    g = flat.get
    mins = p.get("minutes") or g("Mins") or 0

    def per90(v):
        return v * 90 / mins if v is not None and mins else None

    pens = g("PenS") or 0
    shots = g("Sh")
    npshots = None if shots is None else max(shots - pens, 0)
    npxg = None
    if g("xG") is not None:
        if not pens:
            npxg = g("xG")
        elif g("npxG/Sh") is not None:
            npxg = g("npxG/Sh") * npshots
    aer_w, aer_l, duel, duel_w = g("AerW"), g("AerL"), g("Duel"), g("DlW")
    aer_n = None if aer_w is None or aer_l is None else aer_w + aer_l
    ground_w = None if duel_w is None or aer_w is None else duel_w - aer_w
    ground_n = None if duel is None or aer_n is None else duel - aer_n
    actions = None
    if all(g(k) is not None for k in ("Tkl", "Int", "Clr", "Blk")):
        actions = g("Tkl") + g("Int") + g("Clr") + g("Blk")
    cross_n, pass_n, drib_n = g("Crs"), g("Pass"), g("DrA")
    m = {
        "lgb": per90(g("LgB")), "lgb_pct": div(g("LgW"), g("LgB")), "lgb_share": div(g("LgB"), pass_n),
        "pass": per90(pass_n), "pass_pct": div(g("Acc"), pass_n), "pass_inv": g("Pass inv%"),
        "f3": per90(g("F3")), "touches": per90(g("Tch")), "disp": per90(g("Disp")),
        "drib_won": per90(g("DrS")), "drib_att": per90(drib_n), "drib_pct": div(g("DrS"), drib_n),
        "cross": per90(cross_n), "cross_touch": div(cross_n, g("Tch")),
        "acc_cross": per90(g("CrsA")), "cross_pct": div(g("CrsA"), cross_n),
        "npxg": per90(npxg), "npshots": per90(npshots), "shots": per90(shots),
        "kp": per90(g("KP")), "bcc": per90(g("BCC")), "ast": per90(g("A")),
        "aer_won": per90(aer_w), "aer_pct": div(aer_w, aer_n), "fouled": per90(g("FlD")),
        "ground_won": per90(ground_w), "ground_pct": div(ground_w, ground_n),
        "padj_tkl": g("PAdj Tkl/90"), "tkl_pct": g("Tkl win%"), "padj_int": g("PAdj Int/90"),
        "padj_def": g("PAdj Def/90"), "fouls_def": div(g("Fls"), actions),
        "g_xg": per90(g("G−xG")), "conv": g("Conv%"),
        "xgot_xg": per90(None if g("xGOT") is None or g("xG") is None else g("xGOT") - g("xG")),
        "min_share": g("Min share"), "start_share": g("Starts%"),
        "save_pct": g("Sv%"), "prevented": per90(g("Prev")),
    }
    n = {"drib_att": drib_n, "shots": shots, "crosses": cross_n, "long": g("LgB"), "aerials": aer_n,
         "assists": g("A"), "g_xg": g("G−xG")}
    # The list has no possession-adjusted blocks / clearances / dribbled past: adjust them by the factor
    # ScoutingStats used on the same team's tackles and interceptions.
    raw_pair = [(g("PAdj Tkl/90"), per90(g("Tkl"))), (g("PAdj Int/90"), per90(g("Int")))]
    factors = [a / b for a, b in raw_pair if a and b]
    counts = {"blocks": per90(g("Blk")), "clear": per90(g("Clr")), "past": per90(g("DrP"))}
    return mins, m, n, factors, counts


# ---------- percentiles ----------
def pct(value, values, lower_better=False):
    """P = 100 x (below + equal / 2) / all. None when the player has no number."""
    values = [v for v in values if v is not None]
    if value is None or not values:
        return None
    below = sum(v > value for v in values) if lower_better else sum(v < value for v in values)
    return 100.0 * (below + sum(v == value for v in values) / 2) / len(values)


def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


class Cohort:
    def __init__(self, players, group, minimum):
        groups = DATA_COHORT.get(group, (group,))
        self.rows = [p for p in players if p["group"] in groups and p["mins"] >= minimum]

    def p(self, player, key, lower_better=False, min_n=None):
        """min_n=(count, at_least): only players with that many attempts have the rate at all."""
        def val(q):
            if min_n and (q["n"].get(min_n[0]) or 0) < min_n[1]:
                return None
            return q["m"].get(key)
        return pct(val(player), [val(q) for q in self.rows], lower_better)

    def score(self, player, keys, min_n=None):
        """Every named number is needed, except a rate that the minimum-attempts condition switches off."""
        got = []
        for k in keys:
            rate = bool(min_n) and k == "drib_pct"
            v = self.p(player, k, min_n=min_n if rate else None)
            if v is None and not rate:
                return None
            got.append(v)
        return mean(got)


# ---------- roles ----------
DRIB = (["drib_won", "drib_pct"], ("drib_att", 10))
ROLE_IN = {
    "CB": [("Ball-Playing", ["lgb", "lgb_pct"]), ("Circulating", ["pass_pct", "pass_inv"]), ("Ball-Carrying", *DRIB)],
    "DM": [("Deep-Lying Playmaker", ["lgb", "lgb_pct"]), ("Ball Carrier", *DRIB), ("Recycler", ["pass_pct", "pass_inv"])],
    "CM": [("Controller", ["pass_pct", "pass_inv"]), ("Ball Carrier", *DRIB), ("Creator", ["kp", "bcc", "ast"]),
           ("Box Crasher", ["npxg", "shots"])],
    "IH/AM": [("Creator", ["kp", "bcc", "ast"]), ("Orchestrator", ["pass_inv", "f3", "pass_pct"]),
              ("Box Crasher", ["npxg", "shots"]), ("Ball Carrier", ["drib_won", "drib_pct"])],
    "WG": [("Traditional Winger", ["acc_cross", "cross_pct"]), ("Inside Forward", ["npxg", "shots"]),
           ("Wide Playmaker", ["kp", "ast", "f3"]), ("Ball-Carrying Winger", ["drib_won", "drib_pct"])],
    "WBSH": [("Crossing Wide Player", ["acc_cross", "cross_pct"]), ("Ball-Carrying", ["drib_won", "drib_pct"]),
             ("Linking", ["pass_pct", "pass_inv"]), ("Box-Running", ["npxg", "npshots"])],
    "CF": [("Target Forward", ["aer_won", "aer_pct", "fouled"]), ("Linking Forward", ["pass", "kp"]),
           ("Finisher", ["npxg", "shots"])],
}
WIDE_OUT = [("Pressing", ["padj_tkl"]), ("Screening", ["padj_int"])]
ROLE_OUT = {
    "CB": [("Stopper", ["padj_tkl"]), ("Covering", ["padj_int"]), ("Box Defender", ["padj_clear", "padj_blocks"])],
    "SB": [("Pressing", ["padj_tkl"]), ("Covering", ["padj_int"])],
    "DM": [("Anchor", ["padj_int", "padj_clear", "padj_blocks"]), ("Ball Winner", ["padj_tkl", "ground_won"])],
    "CM": [("Screening", ["padj_int", "padj_blocks"]), ("Ball Winner", ["padj_tkl", "ground_won"])],
    "IH/AM": WIDE_OUT, "WG": WIDE_OUT, "CF": WIDE_OUT, "WB": WIDE_OUT, "SH": WIDE_OUT,
}


def sb_scores(c, player):
    def parts(q):
        over = c.score(q, ["cross", "cross_touch"])
        a = mean([c.p(q, "npxg"), c.p(q, "npshots")])
        b = c.p(q, "drib_won")
        best = None if a is None and b is None else max(x for x in (a, b) if x is not None)
        return over, best
    over, best = parts(player)
    pen = pct(best, [parts(q)[1] for q in c.rows])  # ranked again, as the rules say
    hold = None if over is None or pen is None else 100 - max(over, pen)
    return [("Overlapping", over), ("Penetrating", pen), ("Inverted", c.score(player, ["pass_pct", "pass_inv"])),
            ("Holding", hold)]


def pick(scores):
    """The top role; a second one only when it is within 2 points and at least 50."""
    got = sorted([s for s in scores if s[1] is not None], key=lambda s: -s[1])
    if not got:
        return None, None
    second = got[1] if len(got) > 1 and got[0][1] - got[1][1] <= 2 and got[1][1] >= 50 else None
    return got[0], second


def judge_roles(players, player):
    group = player["group"]
    c = Cohort(players, group, ROLE_MIN)
    if group == "GK":
        share = c.p(player, "lgb_share")
        if share is None:
            return None, None
        name = "Ball-Playing" if share < 35 else "Direct" if share > 65 else "Balanced"
        return [(name, share), None], None
    if group == "SB":
        scores = sb_scores(c, player)
    else:
        table = ROLE_IN["WBSH" if group in ("WB", "SH") else group]
        scores = [(r[0], c.score(player, r[1], r[2] if len(r) > 2 else None)) for r in table]
    axes = [s for name, s in scores if name != "Holding"]
    if axes and all(s is not None and s >= 70 for s in axes):
        ins = [("Complete", mean(axes)), None]
    else:
        ins = list(pick(scores))
    outs = list(pick([(name, c.score(player, keys)) for name, keys in ROLE_OUT[group]]))
    return ins, outs


# ---------- traits ----------
LOWER = {"disp", "past", "fouls_def"}
# name: ([metric, ...], {count: at_least}). Every metric must reach P75 (A＋B).
BOTH = {
    "Tackling": (["padj_tkl", "tkl_pct"], {}),
    "Interceptions": (["padj_int"], {}),
    "Hard to Beat": (["padj_past"], {}),
    "Clearances": (["padj_clear"], {}),
    "Disciplined Defender": (["fouls_def"], {}),
    "Defensive Work Rate": (["padj_def"], {}),
    "Ground Duel Winner": (["ground_won", "ground_pct"], {}),
    "Aerial Dominance": (["aer_won", "aer_pct"], {"aerials": 20}),
    "Last-Line Defender": (["padj_blocks"], {}),
    "Long Passing": (["lgb", "lgb_pct"], {"long": 20}),
    "Final-Third Passer": (["f3"], {}),
    "Ball Retention": (["pass_pct", "disp"], {}),
    "High Involvement": (["touches"], {}),
    "Chance Creator": (["kp", "bcc"], {}),
    "Assist Provider": (["ast"], {"assists": 3}),
    "Accurate Crosser": (["acc_cross", "cross_pct"], {"crosses": 20}),
    "Draws Fouls": (["fouled"], {}),
    "Goal Threat": (["npxg", "shots"], {}),
    "Shot Placement": (["xgot_xg"], {"shots": 15}),
    "Durability": (["min_share", "start_share"], {}),
    "Shot Stopper": (["save_pct", "prevented"], {}),
    "Accurate Passer": (["pass_pct"], {}),
}
# The order of the rules' list (used for ties).
ORDER = ["1v1 Defender", "Tackling", "Interceptions", "Ball Recovery", "Hard to Beat", "Last-Line Defender",
         "Clearances", "Offside Trap", "Disciplined Defender", "Defensive Work Rate", "Ground Duel Winner",
         "Aerial Dominance", "Long Passing", "Final-Third Passer", "Ball Retention", "High Involvement",
         "Chance Creator", "Assist Provider", "Accurate Crosser", "Dribbler", "Elite Dribbler", "Draws Fouls",
         "Goal Threat", "Finisher", "Elite Finisher", "Shot Placement", "Shot Stopper", "Close-Range Saves",
         "High Claims", "Accurate Passer"]
GK_TRAITS = ["Shot Stopper", "Long Passing", "Accurate Passer"]
COMBINED = [("Defensive Wall", ["Hard to Beat", "Last-Line Defender"]),
            ("Ball Hunter", ["Tackling", "Interceptions", "Ball Recovery"]),
            ("Dominant Force", ["Ground Duel Winner", "Aerial Dominance"]),
            ("Master Passer", ["Long Passing", "Final-Third Passer"]),
            ("Chief Creator", ["Chance Creator", "Assist Provider"]),
            ("Deadly Finisher", ["Elite Finisher", "Shot Placement"])]
SIMILAR = [["1v1 Defender", "Tackling", "Hard to Beat"], ["1v1 Defender", "Ground Duel Winner"],
           ["Clearances", "Last-Line Defender"], ["Dribbler", "Elite Dribbler"], ["Finisher", "Elite Finisher"]]


def judge_traits(players, player):
    """All traits the player has, name -> mean percentile of the numbers used."""
    c = Cohort(players, player["group"], TRAIT_MIN)
    big = Cohort(players, player["group"], ROLE_MIN)  # Dribbler is judged on the 900-minute search list
    n, have = player["n"], {}

    def enough(cond):
        return all((n.get(k) or 0) >= v for k, v in cond.items())

    names = GK_TRAITS + ["Durability"] if player["group"] == "GK" else [t for t in BOTH if t not in ("Shot Stopper", "Accurate Passer")]
    for name in names:
        keys, cond = BOTH[name]
        ps = [c.p(player, k, k.replace("padj_", "") in LOWER) for k in keys]
        if enough(cond) and all(p is not None and p >= 75 for p in ps):
            have[name] = mean(ps)
    if player["group"] != "GK":
        att, rate = big.p(player, "drib_att"), big.p(player, "drib_pct", min_n=("drib_att", 10))
        if att is not None and att >= 75 and enough({"drib_att": 10}):
            have["Dribbler"] = att
            if rate is not None and rate >= 75:
                have["Elite Dribbler"] = mean([att, rate])
        conv, gx = c.p(player, "conv"), c.p(player, "g_xg")
        if enough({"shots": 15}) and (n.get("g_xg") or 0) > 0 and (player["m"].get("conv") or 0) >= 11:
            have["Finisher"] = mean([gx, conv])
            if gx is not None and conv is not None and gx >= 75 and conv >= 75:
                have["Elite Finisher"] = mean([gx, conv])
    return have


def shown(have):
    """What a post shows: at most 3 (combined names first), similar traits once, Durability on top of them."""
    def rank(name, score):
        return (-score, ORDER.index(name) if name in ORDER else 0)

    used, combined = set(), []
    for name, parts in COMBINED:
        if all(p in have for p in parts):
            combined.append((name, mean([have[p] for p in parts])))
            used.update(parts)
    combined.sort(key=lambda x: -x[1])
    covered = set(used)
    for fam in SIMILAR:  # a trait like one inside a combined name is not shown again
        if covered & set(fam):
            used.update(fam)
    rest = sorted([(k, v) for k, v in have.items() if k not in used and k != "Durability"], key=lambda x: rank(*x))
    # Elite wins over its base trait whatever the two averages are.
    for base, elite in (("Dribbler", "Elite Dribbler"), ("Finisher", "Elite Finisher")):
        if any(k == elite for k, _ in rest):
            rest = [x for x in rest if x[0] != base]
    kept = []
    for name, score in rest:
        if not any(name in fam and any(k in fam for k in kept) for fam in SIMILAR):
            kept.append(name)
    out = ([name for name, _ in combined] + kept)[:3]
    return out + (["Durability"] if "Durability" in have else [])


# ---------- file ----------
def prepare(rows):
    players, factors = [], {}
    for r in rows:
        mins, m, n, f, counts = metrics(r)
        group = str(r.get("position_group") or "")
        players.append({"row": r, "group": "IH/AM" if group == "AM" else group, "mins": mins, "m": m, "n": n, "counts": counts})
        factors.setdefault(r.get("club"), []).extend(f)
    for p in players:
        fs = factors.get(p["row"].get("club"))
        f = statistics.median(fs) if fs else None
        for k, v in p["counts"].items():
            p["m"]["padj_" + k] = None if f is None or v is None else v * f
    return players


def judge(data):
    players = prepare(data.get("players") or [])
    out = []
    for p in players:
        r = p["row"]
        keep = {k: r.get(k) for k in ("player", "source_name", "club", "registration", "main_position", "sub_positions",
                                      "position_group", "minutes") if r.get(k) not in (None, "")}
        if r.get("fotmob"):
            keep["fotmob"] = {"name": r["fotmob"].get("name")}
        if p["group"] != "GK" and p["group"] not in ROLE_OUT:
            continue
        if p["mins"] >= ROLE_MIN:
            ins, outs = judge_roles(players, p)
            for key, got in (("in", ins), ("out", outs)):
                if got and got[0]:
                    keep[key + "_role"] = got[0][0]
                    if got[1]:
                        keep[key + "_role2"] = got[1][0]
            keep["traits"] = shown(judge_traits(players, p))
        elif p["mins"]:
            keep["trait_assignment_reason"] = "今季900分未満"
        if p["group"] == "GK":
            keep["out_not_applicable"] = True
        out.append(keep)
    return {"schema_version": "n5-big6-types-v1", "as_of": data.get("as_of"), "season": data.get("season") or "2026/27",
            "rules": "N5_RULES", "players": out}


def main(argv):
    if len(argv) != 3 or argv[1] != "-o":
        sys.exit(__doc__)
    result = judge(json.load(open(argv[0], encoding="utf-8")))
    json.dump(result, open(argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    judged = [p for p in result["players"] if p.get("in_role")]
    print("判定 %d人（900分以上） / 全%d行" % (len(judged), len(result["players"])))
    print("この一覧データでは判定できない項目：" + "、".join(NOT_IN_LIST))


if __name__ == "__main__":
    main(sys.argv[1:])
