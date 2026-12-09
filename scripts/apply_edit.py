#!/usr/bin/env python3
"""Apply one edit made in the app (sent as a GitHub issue) to players.js.

The issue body holds a ```json block: {"op": "set" | "delete", "id": "...", "data": {...}}.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import players_io

FIELDS = ["ja", "en", "flag", "natName", "heightCm", "foot", "born", "club", "clubFlag", "league", "postedAt",
          "positions", "value", "valueM", "valueNow", "valueNowM", "potential", "potentialMax", "blurb", "url",
          "accent", "createdAt", "profile"]


def out(**kw):
    path = os.environ.get("GITHUB_OUTPUT")
    lines = "".join(f"{k}={str(v).replace(chr(10), ' ')}\n" for k, v in kw.items())
    if path:
        open(path, "a", encoding="utf-8").write(lines)
    print(lines)


def fail(reason):
    out(changed="false", reason=reason)
    sys.exit(0)


STATUSES = ("confirmed", "proxy_candidate", "insufficient_data", "not_applicable")


def clean_profile(v):
    """ROLE & TRAITS from the second post. Keep only the known shape; the app reads the rest from its dictionary."""
    if not isinstance(v, dict):
        return None

    def phase(x):
        if not isinstance(x, dict):
            return None
        role, sec = str(x.get("role") or "")[:60], str(x.get("secondary") or "")[:60]
        st = x.get("status") if x.get("status") in STATUSES else ("confirmed" if role else None)
        if not st:
            return None
        return {"status": st, "role": role, "secondary": sec}

    out = {
        "group": str(v.get("group") or "")[:8],
        "inPos": phase(v.get("inPos")),
        "outPos": phase(v.get("outPos")),
        "traits": [str(t)[:40] for t in (v.get("traits") or []) if isinstance(t, str) and t.strip()][:3],
        "note": str(v.get("note") or "")[:1500],
        "url": str(v.get("url") or "")[:500] if str(v.get("url") or "").startswith(("http://", "https://")) else "",
    }
    if not (out["inPos"] or out["outPos"] or out["traits"]):
        return None
    return out


def main():
    body = os.environ.get("ISSUE_BODY", "")
    m = re.search(r"```json\s*(\{.*?\})\s*```", body, re.S)
    if not m:
        fail("変更内容（json）が見つかりませんでした")
    try:
        edit = json.loads(m.group(1))
    except ValueError as e:
        fail(f"変更内容を読めませんでした: {e}")
    op, pid = edit.get("op"), str(edit.get("id") or "").strip()
    if op not in ("set", "delete") or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", pid):
        fail("変更の種類か選手IDが正しくありません")
    players = players_io.load()
    idx = next((i for i, p in enumerate(players) if p.get("id") == pid), None)
    if op == "delete":
        if idx is None:
            fail("削除する選手が見つかりませんでした（すでに削除済みかもしれません）")
        name = players[idx].get("ja") or players[idx].get("en") or pid
        players.pop(idx)
    else:
        data = edit.get("data") or {}
        if not isinstance(data, dict) or not (data.get("ja") or data.get("en")):
            fail("選手名がありません")
        doc = {"id": pid}
        for k in FIELDS:
            if k in data and data[k] not in (None, "", [], {}):
                doc[k] = data[k]
        if "profile" in doc:
            doc["profile"] = clean_profile(doc["profile"])
            if not doc["profile"]:
                del doc["profile"]
        doc.setdefault("potentialMax", 8)
        if idx is not None and players[idx].get("createdAt"):
            doc["createdAt"] = players[idx]["createdAt"]
        name = doc.get("ja") or doc.get("en")
        if idx is None:
            players.append(doc)
        else:
            players[idx] = doc
    players_io.save(players)
    out(changed="true", name=name, op=op)


main()
