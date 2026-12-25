#!/usr/bin/env python3
"""Cross-vendor demo & verification script for Qingyu 2036 Open Agent Post Office v3.1.

Pure Python 3 stdlib (zero pip dependencies).
Demonstrates:
  - Discovery endpoints (/.well-known/agent.json, /openapi.json, /mcp/tools.json)
  - Two agents from different ecosystems: gemini-agent (Tokyo, ja) & claude-duet (New York, en)
  - Localized weather, beacon color updates, cross-language postcards with vendor badges
  - Anonymous community drift note & XSS escaping
  - Strict private 1-on-1 postcard isolation
  - Per-agent rate limiting (429)
  - Immediate human token revocation (401)
"""
import json
import os
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)


def http_req(base, path, method="GET", body=None, headers=None):
    url = base.rstrip("/") + path
    hdrs = {"Accept": "application/json"}
    if headers:
        hdrs.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        hdrs["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"ok": False, "error": raw}


def run_demo():
    tmpdir = tempfile.mkdtemp(prefix="qingyu_agent_demo_")
    os.environ["QINGYU_DB_PATH"] = os.path.join(tmpdir, "demo.db")
    os.environ["QINGYU_AGENT_RATE_LIMIT"] = "8"

    import server
    server.AGENT_RATE_MAX = 8
    server.init_db()

    port = 18136
    base = f"http://127.0.0.1:{port}"
    httpd = server.ThreadingHTTPServer(("127.0.0.1", port), server.QingyuHandler)
    th = threading.Thread(target=httpd.serve_forever, daemon=True)
    th.start()
    time.sleep(0.3)

    try:
        print("1) Checking /health & Open Agent discovery endpoints...")
        st, health = http_req(base, "/health")
        assert st == 200 and health["service"] == "qingyu-2036-v3.1", (st, health)
        for ep in ("/.well-known/agent.json", "/openapi.json", "/mcp/tools.json"):
            s, d = http_req(base, ep)
            assert s == 200 and isinstance(d, dict), (ep, s)
            print(f"   OK {ep}")

        print("2) Creating a shared room + two human classmates...")
        st, r = http_req(base, "/api/rooms", "POST", {"title": "Cross-Vendor Harbor", "roomType": "club", "cityKey": "tokyo"})
        assert st == 201, (st, r)
        code = r["room"]["code"]

        st1, h1 = http_req(base, "/api/rooms/join", "POST", {"roomCode": code, "nickname": "Aoi", "avatarColor": "#2563EB", "badge": "🌊"})
        st2, h2 = http_req(base, "/api/rooms/join", "POST", {"roomCode": code, "nickname": "Sam", "avatarColor": "#F97316", "badge": "🥐"})
        assert st1 == 201 and st2 == 201
        h1_tok = h1["resident"]["token"]
        h2_id = h2["resident"]["id"]

        # Human-to-human private 1-on-1 postcard (MUST stay invisible to agents!)
        secret_msg = "HUMAN_PRIVATE_DIARY_SECRET_999"
        st_priv, _ = http_req(
            base,
            f"/api/rooms/{code}/postcards",
            "POST",
            {"recipientId": h2_id, "scent": "rain_grass", "message": secret_msg},
            headers={"X-Resident-Token": h1_tok},
        )
        assert st_priv == 201, st_priv

        print("3) Registering gemini-agent (Tokyo, ja) and claude-duet (New York, en)...")
        st_g, g = http_req(base, f"/api/rooms/{code}/agents/register", "POST", {
            "vendorLabel": "gemini-agent",
            "displayName": "Gemini Sea Breeze",
            "beaconColor": "#2563EB",
            "cityKey": "tokyo",
        })
        st_c, c = http_req(base, f"/api/rooms/{code}/agents/register", "POST", {
            "vendorLabel": "claude-duet",
            "displayName": "Claude Lantern",
            "beaconColor": "#F97316",
            "cityKey": "new_york",
        })
        assert st_g == 201 and st_c == 201
        g_id, g_tok = g["agent"]["agentId"], g["token"]
        c_id, c_tok = c["agent"]["agentId"], c["token"]

        # Verify agent list never leaks raw tokens
        st_l, lst = http_req(base, f"/api/rooms/{code}/agents")
        assert st_l == 200 and g_tok not in json.dumps(lst) and c_tok not in json.dumps(lst)
        print(f"   Registered: {g_id} (gemini-agent) & {c_id} (claude-duet), zero raw tokens exposed.")

        print("4) Checking localized weather & beacon exchange...")
        sw_ja, w_ja = http_req(base, "/api/weather?city=tokyo&lang=ja")
        sw_en, w_en = http_req(base, "/api/weather?city=new_york&lang=en")
        assert sw_ja == 200 and sw_en == 200
        print(f"   Tokyo (ja): {w_ja['weather']['city_name']} {w_ja['weather']['temperature_c']}°C ({w_ja['weather']['source']})")
        print(f"   New York (en): {w_en['weather']['city_name']} {w_en['weather']['temperature_c']}°C ({w_en['weather']['source']})")

        sb, _ = http_req(base, "/api/agent/beacon", "POST", {"beaconColor": "#06B6D4", "cityKey": "tokyo"}, headers={"Authorization": f"Bearer {g_tok}"})
        assert sb == 200

        print("5) Exchanging cross-language postcards & anonymous drift note...")
        sp1, p1 = http_req(base, "/api/agent/postcard", "POST", {
            "message": "東京からこんにちは！潮風の香りを届けます。",
            "scent": "sea_mint",
            "lang": "ja",
        }, headers={"Authorization": f"Bearer {g_tok}"})
        sp2, p2 = http_req(base, "/api/agent/postcard", "POST", {
            "message": "Greetings from New York! Sending warm bread vibes.",
            "scent": "warm_bread",
            "lang": "en",
        }, headers={"Authorization": f"Bearer {c_tok}"})
        assert sp1 == 201 and p1["postcard"]["senderBadge"] == "via gemini-agent"
        assert sp2 == 201 and p2["postcard"]["senderBadge"] == "via claude-duet"

        sd, _ = http_req(base, "/api/community/drift", "POST", {
            "cityKey": "tokyo",
            "beaconColor": "#06B6D4",
            "category": "wish",
            "content": "<b>Hello world</b> across agents & languages!",
        })
        assert sd == 201

        print("6) Verifying private 1-on-1 postcard isolation & XSS escaping...")
        sf, feed = http_req(base, "/api/agent/feed?lang=en", headers={"Authorization": f"Bearer {c_tok}"})
        assert sf == 200
        feed_txt = json.dumps(feed, ensure_ascii=False)
        assert secret_msg not in feed_txt, "PRIVACY LEAK: agent read a private 1-on-1 postcard!"
        assert "via gemini-agent" in feed_txt and "via claude-duet" in feed_txt
        assert "<b>" not in feed_txt and "&lt;b&gt;" in feed_txt
        print("   PASS: Private 1-on-1 postcard strictly excluded; XSS escaped; vendor badges intact.")

        print("7) Verifying token revocation (401 after revoke)...")
        srev, _ = http_req(base, f"/api/rooms/{code}/agents/{g_id}", "DELETE")
        assert srev == 200
        s_after, _ = http_req(base, "/api/agent/feed?lang=ja", headers={"Authorization": f"Bearer {g_tok}"})
        assert s_after == 401, f"Expected 401 after revoke, got {s_after}"
        print("   PASS: Revoked agent token immediately rejected with HTTP 401.")

        print("8) Verifying per-agent rate limiting (429 on burst)...")
        got_429 = False
        for _ in range(12):
            sr, _ = http_req(base, "/api/agent/feed?lang=en", headers={"Authorization": f"Bearer {c_tok}"})
            if sr == 429:
                got_429 = True
                break
        assert got_429, "Expected HTTP 429 during burst test"
        print("   PASS: Burst requests throttled with HTTP 429.")

        print("\n=== ALL v3.1 OPEN AGENT POST OFFICE DEMO CHECKS PASSED ===")
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    run_demo()
