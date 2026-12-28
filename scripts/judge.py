"""Judge roles and traits by the N5 rules (scripts/N5_RULES.md) from ScoutingStats numbers.

Usage (from the repository root):
    python3 scripts/fetch_scoutingstats.py data.json
    python3 scripts/judge.py data.json -o types.json     # also updates the judged players in players.js
    python3 scripts/import_league.py types.json --replace

Premier League players: roles are ranked here against the same position with 900+ minutes, traits use the
percentiles on the player's own ScoutingStats page (300+ minutes). Under 900 minutes this season, last season's
list numbers (900+ minutes) are used instead and the player's note says so.
N5 introduced players from other leagues: the whole league is not available, so their roles come from the page
percentiles (300+ minutes) and are marked as candidates.
A number the data does not have is never guessed: an axis or a trait that needs it is simply not given.
"""
import difflib
import json
import re
import statistics
import sys
import unicodedata

FOLD = {"ø": "o", "æ": "ae", "ß": "ss", "đ": "d", "ð": "d", "ł": "l", "ı": "i", "œ": "oe", "þ": "th", "å": "aa"}
ROLE_MIN, TRAIT_MIN = 900, 300
DATA_COHORT = {"WB": ("SB", "WB"), "SH": ("WG", "SH")}
GROUPS = {"Goalkeeper": "GK", "Centre Back": "CB", "Right Back": "SB", "Left Back": "SB", "Right Wing Back": "WB",
          "Left Wing Back": "WB", "Defensive Midfield": "DM", "Central Midfield": "CM", "Attacking Midfield": "IH/AM",
          "Left Midfield": "SH", "Right Midfield": "SH", "Left Wing": "WG", "Right Wing": "WG", "Centre Forward": "CF"}
POSITION = {"Goalkeeper": "GK", "Centre Back": "CB", "Right Back": "RB", "Left Back": "LB", "Right Wing Back": "RWB",
            "Left Wing Back": "LWB", "Defensive Midfield": "DM", "Central Midfield": "CM", "Attacking Midfield": "AM",
            "Left Midfield": "LM", "Right Midfield": "RM", "Left Wing": "LW", "Right Wing": "RW", "Centre Forward": "CF"}
# metric used here -> field of the player page (value key; its percentile is "<field>_percentile")
PAGE = {
    "lgb": "long_balls_per90", "lgb_pct": "long_ball_accuracy", "pass": "passes_total_per90", "pass_pct": "passes_accuracy",
    "pass_inv": "pass_involvement_pct", "f3": "passes_in_final_third_per90", "touches": "touches_per90",
    "disp": "dispossessed_per90", "drib_won": "dribbles_success_per90", "drib_pct": "dribble_success_rate",
    "cross": "crosses_total_per90", "acc_cross": "crosses_accuracy_per90", "cross_pct": "cross_accuracy_pct",
    "npxg": "npxg_per90", "shots": "shots_total_per90", "kp": "passes_key_per90", "bcc": "big_chances_created_per90",
    "ast": "assists_per90", "aer_won": "aerials_won_per90", "aer_pct": "aerials_won_percentage", "fouled": "fouls_drawn_per90",
    "ground_won": "ground_duels_won_per90", "ground_pct": "ground_duel_win_pct", "challenge": "challenge_success_rate",
    "padj_tkl": "padj_tackles_per90", "tkl_pct": "tackle_win_rate", "padj_int": "padj_interceptions_per90",
    "padj_recovery": "padj_ball_recoveries_per90", "padj_past": "padj_dribbled_past_per90", "padj_blocks": "padj_blocks_per90",
    "last_man": "last_man_tackle_per90", "padj_clear": "padj_clearances_per90", "offside_won": "offsides_provoked_per90",
    "fouls_def": "fouls_per_defensive_action", "padj_def": "padj_defensive_actions_per90",
    "g_xg": "goals_minus_xg", "conv": "goal_conversion_rate", "xgot_xg": "xgot_minus_xg",
    "min_share": "minutes_share_pct", "start_share": "starts_pct", "save_pct": "save_pct", "prevented": "gk_goals_prevented",
    "box_saves": "saves_insidebox_share", "claims": "good_high_claim_per90",
}
PAGE_VALUE = {"lgb_pct": "long_ball_accuracy_avg", "pass_pct": "passes_accuracy_avg", "drib_pct": "dribble_success_rate_avg",
              "aer_pct": "aerials_won_percentage_avg"}


def div(a, b):
    return a / b if a is not None and b else None


# ---------- the three kinds of player ----------
def from_page(pid, page, info):
    """A player page: per-90 values, counts and ScoutingStats' own percentiles."""
    s = page["stats"]
    g = s.get
    mins = g("minutes_played") or 0
    m = {k: g(PAGE_VALUE.get(k, f)) for k, f in PAGE.items()}
    pc = {k: g(f + "_percentile") for k, f in PAGE.items()}
    pens = (g("penalty_scored_total") or 0) + (g("penalty_missed_total") or 0)
    shots = g("shots_total_total")
    m["npshots"] = None if shots is None or not mins else max(shots - pens, 0) * 90 / mins
    pc["npshots"] = pc["shots"]
    m["cross_touch"] = div(g("crosses_total_total"), g("touches_total"))
    m["lgb_share"] = div(g("long_balls_total"), g("passes_total_total"))
    m["drib_att"] = g("dribbles_attempts_per90")
    won, lost = g("aerials_won_total"), g("aerials_lost_total")
    n = {"drib_att": g("dribbles_attempts_total"), "shots": shots, "crosses": g("crosses_total_total"),
         "long": g("long_balls_total"), "aerials": None if won is None else won + (lost or 0),
         "assists": g("assists_total"), "g_xg": g("goals_minus_xg"), "last_man": g("last_man_tackle_total")}
    position = page.get("position") or (info or {}).get("detailed_position")
    return {"id": pid, "position": position, "group": GROUPS.get(position), "mins": mins, "m": m, "pc": pc, "n": n}


def from_list(pid, row, factor):
    """Last season's list row. Rates the list cannot give stay missing; xG includes penalties."""
    mins = row.get("Minutes Played") or row.get("minutes") or 0

    def total(k):
        return row.get(k) or 0

    def p90(v):
        return v * 90 / mins if v is not None and mins else None

    def adj(k):
        v = p90(total(k))
        return None if v is None else v * factor

    actions = total("Tackles") + total("Interceptions") + total("Clearances") + total("Blocks")
    m = {"lgb": p90(total("Long Balls")), "lgb_share": div(total("Long Balls"), total("Passes Total")),
         "pass": p90(total("Passes Total")), "pass_pct": div(total("Accurate Passes"), total("Passes Total")),
         "touches": p90(total("Touches")), "disp": p90(total("Dispossessed")),
         "drib_won": p90(total("Dribbles Completed")), "drib_att": p90(total("Dribble Attempts")),
         "drib_pct": div(total("Dribbles Completed"), total("Dribble Attempts")),
         "cross": p90(total("Crosses Total")), "cross_touch": div(total("Crosses Total"), total("Touches")),
         "acc_cross": p90(total("Crosses Accurate")), "cross_pct": div(total("Crosses Accurate"), total("Crosses Total")),
         "npxg": p90(total("xG")), "shots": p90(total("Shots Total")), "npshots": p90(total("Shots Total")),
         "kp": p90(total("Key Passes")), "bcc": p90(total("Big Chances Created")), "ast": p90(total("Assists")),
         "aer_won": p90(total("Aerials Won")), "fouled": p90(total("Fouls Drawn")),
         "ground_won": p90(total("Duels Won") - total("Aerials Won")),
         "padj_tkl": adj("Tackles"), "padj_int": adj("Interceptions"), "padj_recovery": adj("Ball Recovery"),
         "padj_past": adj("Dribbled Past"), "padj_blocks": adj("Blocks"), "padj_clear": adj("Clearances"),
         "offside_won": p90(total("Offsides Provoked")), "fouls_def": div(total("Fouls Committed"), actions),
         "padj_def": None if not mins else p90(actions) * factor,
         "g_xg": p90(total("Goals") - total("xG")), "conv": div(100 * total("Goals"), total("Shots Total")),
         "xgot_xg": p90(total("xGOT") - total("xG")), "claims": p90(total("Good High Claims")),
         "box_saves": div(total("Saves Inside Box"), total("Saves"))}
    n = {"drib_att": total("Dribble Attempts"), "shots": total("Shots Total"), "crosses": total("Crosses Total"),
         "long": total("Long Balls"), "assists": total("Assists"), "g_xg": total("Goals") - total("xG"),
         "last_man": total("Last Man Tackle")}
    position = row.get("detailed_position")
    m["last_man"] = p90(total("Last Man Tackle"))
    return {"id": pid, "position": position, "group": GROUPS.get(position), "mins": mins, "m": m, "pc": None, "n": n}


def team_factors(rows):
    """Possession adjustment for list rows: possession estimated from each team's share of passes."""
    passes = {}
    for r in rows.values():
        passes[r.get("teamname")] = passes.get(r.get("teamname"), 0) + (r.get("Passes Total") or 0)
    big = [v for v in passes.values() if v > 5000]
    mean_passes = sum(big) / len(big) if big else 0
    out = {}
    for team, v in passes.items():
        poss = min(max(50 * v / mean_passes, 30), 70) if mean_passes and v > 5000 else 50
        out[team] = 50 / (100 - poss)
    return out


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
    lenient = False  # provisional roles: average the numbers there are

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

    def trait(self, player, key):
        """The page's own percentile when there is one (already "higher is better"), else ranked here."""
        if player["pc"] is not None:
            # A count of zero is never a strength (the page still ranks it high where almost everyone has zero).
            if key not in LOWER and player["m"].get(key) == 0:
                return 0.0
            return player["pc"].get(key)
        return self.p(player, key, key in LOWER)

    def score(self, player, keys, min_n=None):
        """Every named number is needed, except a rate that the minimum-attempts condition switches off."""
        got = []
        for k in keys:
            rate = bool(min_n) and k == "drib_pct"
            v = self.p(player, k, min_n=min_n if rate else None)
            if v is None and not rate and not self.lenient:
                return None
            got.append(v)
        return mean(got)


class PageCohort(Cohort):
    """Stands in for a league we do not have: a number's percentile is the one on the player's page."""

    def __init__(self):
        self.rows = []

    def p(self, player, key, lower_better=False, min_n=None):
        if min_n and (player["n"].get(min_n[0]) or 0) < min_n[1]:
            return None
        return player["pc"].get(key)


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
    # ranked again, as the rules say (not possible without the league)
    pen = pct(best, [parts(q)[1] for q in c.rows]) if c.rows else best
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


def judge_roles(players, player, page_only=False, lenient=False):
    """[main, second] for each phase. page_only: rank by the page percentiles (no league to compare with).
    lenient: for provisional roles, rank with the numbers there are."""
    group = player["group"]
    c = PageCohort() if page_only else Cohort(players, group, ROLE_MIN)
    c.lenient = lenient
    if group == "GK":
        share = None if page_only else c.p(player, "lgb_share")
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
    elif not lenient and any(s is None for s in axes):
        ins = None  # an axis cannot be computed, so which one is highest is unknown
    else:
        ins = list(pick(scores))
    out_scores = [(name, c.score(player, keys)) for name, keys in ROLE_OUT[group]]
    outs = None if not lenient and any(s is None for _, s in out_scores) else list(pick(out_scores))
    return ins, outs


# ---------- traits ----------
LOWER = {"disp", "padj_past", "fouls_def"}
# name: ([metric, ...], {count: at_least}). Every metric must reach P75 (A＋B).
BOTH = {
    "1v1 Defender": (["challenge", "ground_pct"], {}),
    "Tackling": (["padj_tkl", "tkl_pct"], {}),
    "Interceptions": (["padj_int"], {}),
    "Ball Recovery": (["padj_recovery"], {}),
    "Hard to Beat": (["padj_past"], {}),
    "Clearances": (["padj_clear"], {}),
    "Offside Trap": (["offside_won"], {}),
    "Disciplined Defender": (["fouls_def"], {}),
    "Defensive Work Rate": (["padj_def"], {}),
    "Ground Duel Winner": (["ground_won", "ground_pct"], {}),
    "Aerial Dominance": (["aer_won", "aer_pct"], {"aerials": 20}),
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
    "Close-Range Saves": (["box_saves"], {}),
    "High Claims": (["claims"], {}),
    "Accurate Passer": (["pass_pct"], {}),
}
GK_ONLY = ("Shot Stopper", "Close-Range Saves", "High Claims", "Accurate Passer")
# The order of the rules' list (used for ties).
ORDER = ["1v1 Defender", "Tackling", "Interceptions", "Ball Recovery", "Hard to Beat", "Last-Line Defender",
         "Clearances", "Offside Trap", "Disciplined Defender", "Defensive Work Rate", "Ground Duel Winner",
         "Aerial Dominance", "Long Passing", "Final-Third Passer", "Ball Retention", "High Involvement",
         "Chance Creator", "Assist Provider", "Accurate Crosser", "Dribbler", "Elite Dribbler", "Draws Fouls",
         "Goal Threat", "Finisher", "Elite Finisher", "Shot Placement", "Shot Stopper", "Close-Range Saves",
         "High Claims", "Accurate Passer"]
GK_TRAITS = list(GK_ONLY) + ["Long Passing"]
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
    group = player["group"]
    c = Cohort(players, group, TRAIT_MIN) if players is not None else PageCohort()
    n, have = player["n"], {}

    def enough(cond):
        return all((n.get(k) or 0) >= v for k, v in cond.items())

    names = GK_TRAITS + ["Durability"] if group == "GK" else [t for t in BOTH if t not in GK_ONLY]
    for name in names:
        keys, cond = BOTH[name]
        ps = [c.trait(player, k) for k in keys]
        if enough(cond) and all(p is not None and p >= 75 for p in ps):
            have[name] = mean(ps)
    if group != "GK":
        # Last-Line Defender: blocks, or last-man tackles when there are at least 3.
        line = [c.trait(player, "padj_blocks")] + ([c.trait(player, "last_man")] if enough({"last_man": 3}) else [])
        line = [p for p in line if p is not None and p >= 75]
        if line:
            have["Last-Line Defender"] = max(line)
        if players is not None:  # Dribbler is judged on the 900-minute list of the same position
            big = Cohort(players, group, ROLE_MIN)
            att, rate = big.p(player, "drib_att"), big.p(player, "drib_pct", min_n=("drib_att", 10))
            if att is not None and att >= 75 and enough({"drib_att": 10}):
                have["Dribbler"] = att
                if rate is not None and rate >= 75:
                    have["Elite Dribbler"] = mean([att, rate])
        conv, gx = c.trait(player, "conv"), c.trait(player, "g_xg")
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
def words(name):
    name = "".join(FOLD.get(c, c) for c in str(name).lower())
    name = "".join(c for c in unicodedata.normalize("NFD", name) if unicodedata.category(c) != "Mn")
    return frozenset(re.sub(r"[^a-z]+", " ", name).split())


def roles_into(keep, ins, outs):
    for key, got in (("in", ins), ("out", outs)):
        if got and got[0]:
            keep[key + "_role"] = got[0][0]
            if got[1]:
                keep[key + "_role2"] = got[1][0]


class Roster:
    """league.js players, to give each ScoutingStats record the FPL name and club the importer matches on."""

    def __init__(self):
        src = open("league.js", encoding="utf-8").read()
        d = json.loads(src[src.index("{", src.index("window.N5_LEAGUE")):src.rindex("}") + 1])
        self.year = int(d["season"][:4])
        self.players = d["players"]
        self.clubs = {words(c["en"]): c["key"] for c in d["clubs"]}
        self.clubs[words("AFC Bournemouth")] = "bournemouth"
        self.taken = set()

    def find(self, name, team, age):
        club = self.clubs.get(words(team or ""))
        want = words(name)
        best = []
        for p in self.players:
            if p["fpl"] in self.taken:
                continue
            if age and p.get("born") and abs(self.year - int(p["born"][:4]) - age) > 1:
                continue
            have = words(p["en"]) | words(p.get("short") or "")
            shared = len([w for w in want & have if len(w) > 2])
            close = max(difflib.SequenceMatcher(None, " ".join(sorted(want)), " ".join(sorted(words(x)))).ratio()
                        for x in (p["en"], p.get("short") or p["en"]))
            same = p["club"] == club
            # Same club: two shared words, one shared word, or nearly the same spelling. Another club: the whole name.
            score = (shared * 2 + close + 3) if same and (shared or close >= 0.8) else \
                (close + shared) if shared >= 2 and (want <= have or have <= want) else 0
            if score:
                best.append((score, p))
        best.sort(key=lambda x: -x[0])
        if not best or (len(best) > 1 and best[0][0] - best[1][0] < 0.05):
            return None
        self.taken.add(best[0][1]["fpl"])
        return best[0][1]


def add_provisional(keep, players, cur, page_only=False):
    """300+ minutes this season and a role still held: give it from this season's numbers, marked provisional."""
    if not cur or cur["mins"] < TRAIT_MIN:
        return
    want = ["in"] if cur["group"] == "GK" else ["in", "out"]
    want = [k for k in want if not keep.get(k + "_role")]
    if not want:
        return
    got = dict(zip(("in", "out"), judge_roles(players, cur, page_only, lenient=True)))
    for key in want:
        roles = got[key]
        if roles and roles[0]:
            keep[key + "_role"] = roles[0][0]
            if roles[1]:
                keep[key + "_role2"] = roles[1][0]
            keep.setdefault("provisional", []).append(key)


def judge(data):
    current, last_rows, pages = data["current"], data["last"], data["pages"]
    extra = {str(v): k for k, v in data["extra"].items()}
    now = {}
    for pid, page in pages.items():
        s = page["stats"]
        if pid in extra or (s.get("league_id") == 8 and str(s.get("season_name", "")).startswith("2026")):
            now[pid] = from_page(pid, page, current.get(pid))
    factors = team_factors(last_rows)
    last = {pid: from_list(pid, r, factors.get(r.get("teamname"), 1.0)) for pid, r in last_rows.items()}
    league_now = [p for pid, p in now.items() if pid not in extra and p["group"]]
    league_last = [p for p in last.values() if p["group"]]

    results, out, roster, missing = {}, [], Roster(), []
    for pid in list(now) + [p for p in last if p not in now]:
        cur, prev = now.get(pid), last.get(pid)
        group = (cur or prev)["group"]
        if not group:
            continue
        info = current.get(pid) or last_rows.get(pid) or {}
        name, club = info.get("name") or extra.get(pid), info.get("teamname")
        if pid not in extra:
            age = info.get("age")
            if age and pid not in current:
                age += 1  # last season's list
            found = roster.find(name, (cur["m"] and pages[pid]["stats"].get("team_name")) if cur else club, age)
            if not found:
                if cur:
                    missing.append("%s（%s）" % (name, pages[pid]["stats"].get("team_name")))
                continue
            name, club = found["en"], found["club"]
        keep = {"player": name, "club": club, "position_group": group,
                "main_position": POSITION.get((cur or prev)["position"]), "minutes": int(cur["mins"]) if cur else 0,
                "ss_id": int(pid), "has_current": bool(cur)}
        if pid in extra:
            keep["basis"] = "page"
            if cur and cur["mins"] >= ROLE_MIN:
                roles_into(keep, *judge_roles(None, cur, page_only=True))
                keep["traits"] = shown(judge_traits(None, cur))
            add_provisional(keep, None, cur, page_only=True)
            results[extra[pid]] = keep
            continue
        if cur and cur["mins"] >= ROLE_MIN:
            keep["basis"] = "current"
            roles_into(keep, *judge_roles(league_now, cur))
            keep["traits"] = shown(judge_traits(league_now, cur))
        elif prev and prev["mins"] >= ROLE_MIN:
            keep["basis"] = "last"
            # the position of this season when there is one, last season's numbers
            prev = dict(prev, group=group)
            roles_into(keep, *judge_roles(league_last, prev))
            keep["traits"] = shown(judge_traits(league_last, prev))
        else:
            keep["trait_assignment_reason"] = "900分未満"
        add_provisional(keep, league_now, cur)
        notes = []
        if keep.get("basis") == "last":
            label = "特性と確定ロール" if keep.get("provisional") else "判定"
            notes.append(label + "は2025/26シーズン（900分以上）の数値")
            if group != "GK" and not keep.get("in_role"):
                notes.append("保持ロールは前季の数値がそろわないため保留")
        if keep.get("provisional"):
            notes.append("暫定ロールは今季（300分以上）の数値から")
        if notes:
            keep["role_basis_annotation"] = {"status": "previous", "label": "。".join(notes)}
        if group == "GK":
            keep["out_not_applicable"] = True
        out.append(keep)
    return {"schema_version": "n5-big6-types-v1", "as_of": data.get("fetched"), "season": "2026/27",
            "rules": "N5_RULES", "players": out, "unmatched": missing}, results


def apply_to_players(results, types):
    """Write the judgement into the profile of the players N5 introduced (players.js)."""
    src = open("players.js", encoding="utf-8").read()
    head, tail = src[:src.index("[")], src[src.rindex("]") + 1:]
    players = json.loads(src[src.index("["):src.rindex("]") + 1])
    by_words = {}
    for t in types["players"]:
        by_words.setdefault(words(t["player"]), t)
    for p in players:
        old = p.get("profile")
        if not old:
            continue
        r = results.get(p["en"]) or by_words.get(words(p["en"]))
        if not r:
            print("判定データがありません：" + p["en"])
            continue
        cand = r.get("basis") == "page"

        def phase(key):
            role = r.get(key + "_role")
            if not role:
                return {"status": "insufficient_data", "role": "", "secondary": ""}
            return {"status": "proxy_candidate" if cand or key in r.get("provisional", []) else "confirmed", "role": role, "secondary": r.get(key + "_role2", "")}

        new = {"group": "WB/SH" if r["position_group"] in ("WB", "SH") else r["position_group"],
               "inPos": phase("in"), "outPos": phase("out"), "traits": r.get("traits") or []}
        if not r.get("in_role") and not r.get("out_role"):
            note = "今季300分未満（%d分）のため判定を保留。" % r["minutes"]
        elif cand:
            note = "ScoutingStatsの選手ページ（300分以上の同ポジション）のパーセンタイルから出した暫定ロール。"
        elif r.get("basis") == "last":
            note = "2025/26シーズン（900分以上）の数値で判定。"
        else:
            note = ""
        # "Screening Midfielder" and "Screening" are the same role under the old and the current name.
        same = all(new[k]["role"] and str((old.get(k) or {}).get("role", "")).startswith(new[k]["role"]) for k in ("inPos", "outPos"))
        new["note"] = old.get("note", "") if same and old.get("note") else note
        if old.get("url"):
            new["url"] = old["url"]
        print("%-22s %s → %s / %s / %s" % (p["en"], new["group"], new["inPos"]["role"] or "保留",
                                           new["outPos"]["role"] or "保留", ", ".join(new["traits"])))
        p["profile"] = new
    open("players.js", "w", encoding="utf-8").write(head + json.dumps(players, ensure_ascii=False, indent=2) + tail)


def main(argv):
    if len(argv) != 3 or argv[1] != "-o":
        sys.exit(__doc__)
    types, results = judge(json.load(open(argv[0], encoding="utf-8")))
    json.dump(types, open(argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    basis = [p.get("basis") for p in types["players"]]
    print("判定 %d人（今季）＋ %d人（前季の数値） / 全%d人" % (basis.count("current"), basis.count("last"), len(basis)))
    print("今季出場があるのに名簿と結びつかない %d人：%s" % (len(types["unmatched"]), "、".join(types["unmatched"])))
    apply_to_players(results, types)


if __name__ == "__main__":
    main(sys.argv[1:])
