#!/usr/bin/env python3
"""Read an X post URL from an issue body, extract the player with Claude, append to players.js."""
import datetime, html, json, os, re, sys, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(__file__))
import players_io  # noqa: E402
MODEL = "claude-sonnet-5-5"


def out(**kw):
    path = os.environ.get("GITHUB_OUTPUT")
    lines = "".join(f"{k}={str(v).replace(chr(10), ' ')}\n" for k, v in kw.items())
    if path:
        open(path, "a", encoding="utf-8").write(lines)
    print(lines)


def fail(reason):
    out(added="false", reason=reason)
    sys.exit(0)


def get(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {"User-Agent": "n5-archive-bot"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")


def post_text(tweet_id):
    canon = f"https://x.com/i/status/{tweet_id}"
    try:  # 1) official oEmbed (no auth)
        j = json.loads(get("https://publish.twitter.com/oembed?omit_script=1&url=" + urllib.parse.quote(canon)))
        h = re.sub(r"<br\s*/?>", "\n", j["html"])
        h = re.sub(r"<[^>]+>", "", h)
        return html.unescape(h).strip()
    except Exception as e:
        print("oembed failed:", e)
    try:  # 2) fallback
        j = json.loads(get(f"https://api.fxtwitter.com/i/status/{tweet_id}"))
        return j["tweet"]["text"]
    except Exception as e:
        print("fxtwitter failed:", e)
    return None


def posted_at(tweet_id):
    ms = (int(tweet_id) >> 22) + 1288834974657  # snowflake -> unix ms
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


PROMPT = """以下はサッカーの若手選手を紹介するX投稿です。投稿内容から選手情報を抽出し、JSONだけを返してください。
投稿から分からない項目は、あなたの知識で分かる範囲で補い、確信が持てない項目は null にしてください。推測で埋めないこと。

キー: ja(日本語名), en(ラテン文字の名前), flag(国旗絵文字), natName(国籍の日本語名), born("YYYY-MM-DD"),
heightCm(数値), foot("R"/"L"/"B"), positions(略称の配列。例 ["AM","CM"]), club(日本語のクラブ名), clubFlag(リーグの国の国旗絵文字),
league(日本語のリーグ名。例 "プレミアリーグ"), value(市場価値の表記。例 "€29M"), valueM(百万ユーロの数値),
potential(★の数。0-8の整数。なければ null), blurb(項目行のあとの紹介文。改行は \\n),
accent(クラブのメインカラーに近いもの "red"|"yellow"|"orange"|"green"|"sky"|"blue"|"purple"|"white")

補足メモ: {memo}

投稿:
{text}
"""


def ask_claude(text, memo):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        fail("ANTHROPIC_API_KEY がリポジトリのSecretsに未設定です")
    body = json.dumps({"model": MODEL, "max_tokens": 1500,
                       "messages": [{"role": "user", "content": PROMPT.format(text=text, memo=memo or "なし")}]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
        "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        resp = json.loads(r.read().decode())
    t = "".join(b.get("text", "") for b in resp["content"])
    m = re.search(r"\{.*\}", t, re.S)
    return json.loads(m.group(0))


def main():
    body = os.environ.get("ISSUE_BODY", "")
    m = re.search(r"https?://(?:x|twitter)\.com/[^\s]*?/status/(\d+)", body)
    if not m:
        fail("X投稿のURLが見つかりません")
    tid = m.group(1)
    memo = ""
    mm = re.search(r"### 補足（任意）\s*(.*)", body, re.S)
    if mm and mm.group(1).strip() != "_No response_":
        memo = mm.group(1).strip()
    players = players_io.load()
    if any(tid in (p.get("url") or "") for p in players):
        fail("この投稿は登録済みです")
    text = post_text(tid)
    if not text:
        fail("投稿本文を取得できませんでした（非公開/削除の可能性）")
    try:
        p = ask_claude(text, memo)
    except SystemExit:
        raise
    except Exception as e:
        fail(f"解析に失敗しました: {e}")
    if not p.get("ja") and not p.get("en"):
        fail("投稿から選手名を読み取れませんでした")
    if p.get("en") and any((x.get("en") or "").lower() == p["en"].lower() for x in players):
        fail(f"{p['en']} は登録済みです")
    base = re.sub(r"[^a-z0-9]+", "-", (p.get("en") or "").lower()).strip("-") or f"p-{tid}"
    pid, n = base, 2
    while any(x.get("id") == pid for x in players):
        pid, n = f"{base}-{n}", n + 1
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    doc = {"id": pid}
    for k in ["ja", "en", "flag", "natName", "heightCm", "foot", "born", "club", "clubFlag", "league",
              "positions", "value", "valueM", "potential", "blurb", "accent"]:
        if p.get(k) not in (None, "", []):
            doc[k] = p[k]
    doc.update(postedAt=posted_at(tid), potentialMax=8, url=f"https://x.com/N5Scouting/status/{tid}", createdAt=now)
    players.append(doc)
    players_io.save(players)
    out(added="true", name=doc.get("en") or doc.get("ja"))


main()
