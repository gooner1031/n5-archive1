#!/usr/bin/env python3
"""Apply one edit made in the app (sent as a GitHub issue) to players.js.

The issue body holds a ```json block: {"op": "set" | "delete", "id": "...", "data": {...}}.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import players_io

FIELDS = ["ja", "en", "flag", "natName", "heightCm", "foot", "born", "club", "clubFlag", "league", "postedAt",
          "positions", "value", "valueM", "valueNow", "valueNowM", "potential", "potentialMax", "blurb", "url",
          "accent", "createdAt"]


def out(**kw):
    path = os.environ.get("GITHUB_OUTPUT")
    lines = "".join(f"{k}={str(v).replace(chr(10), ' ')}\n" for k, v in kw.items())
    if path:
        open(path, "a", encoding="utf-8").write(lines)
    print(lines)


def fail(reason):
    out(changed="false", reason=reason)
    sys.exit(0)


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
            if k in data and data[k] not in (None, "", []):
                doc[k] = data[k]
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
