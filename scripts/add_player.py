#!/usr/bin/env python3
"""Read an X post URL from an issue body, extract the player with Claude, append to players.js."""
import datetime, html, json, os, re, sys, urllib.parse, urllib.request

PLAYERS_JS = "players.js"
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
    jst = datetime.timezone(datetime.timedelta(hours=9))
    return datetime.datetime.fromtimestamp(ms / 1000, jst).strftime("%Y-%m-%d")


PROMPT = """以下はサッカーの若手選手を紹介するX投稿です。投稿内容から選手情報を抽出し、JSONだけを返してください。
投稿から分からない項目は、あなたの知識で分かる範囲で補い、確信が持てない項目は null にしてください。推測で埋めないこと。

必須キー: nameJa(カタカナ), nameEn, flag(国旗絵文字), nationality(日本語), birthYear(数値), birthDate("YYYY年M月D日"),
height("179cm"), foot("R"/"L"/"B"), position(AM, CM, ST, CB, GK など), club, clubFlag, league,
marketValue("€40.00m"), marketValueNum(百万ユーロの数値), potential(0-8の整数。投稿に評価があれば使う。なければ null),
comment(投稿のキャッチコピー。投稿の言葉を優先し、なければ30字程度で要約)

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


def js_value(v):
    return json.dumps(v, ensure_ascii=False)


ORDER = ["nameJa", "nameEn", "flag", "nationality", "birthYear", "birthDate", "height", "foot", "position",
         "club", "clubFlag", "league", "marketValue", "marketValueNum", "valueAtPostNum", "potential", "comment", "xUrl", "postedAt"]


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
    src = open(PLAYERS_JS, encoding="utf-8").read()
    xurl = f"https://x.com/i/status/{tid}"
    if xurl in src:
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
    if not p.get("nameJa") or not p.get("nameEn"):
        fail("投稿から選手名を読み取れませんでした")
    if p["nameEn"].lower() in src.lower():
        fail(f"{p['nameEn']} は登録済みです")
    p["xUrl"] = xurl
    p["postedAt"] = posted_at(tid)
    if p.get("marketValueNum") is not None:
        p["valueAtPostNum"] = p["marketValueNum"]  # value on the day N5 introduced the player
    lines = [f"    {k}: {js_value(p[k])}" for k in ORDER if p.get(k) is not None]
    entry = "  {\n" + ",\n".join(lines) + "\n  }"
    idx = src.rindex("];")
    head = src[:idx].rstrip()
    new = head + ",\n" + entry + "\n" + src[idx:]
    open(PLAYERS_JS, "w", encoding="utf-8").write(new)
    out(added="true", name=p["nameEn"])


main()
