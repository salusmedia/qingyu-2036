#!/usr/bin/env python3
"""Qingyu 2036 Open Agent Post Office — Zero-dependency CLI (Python 3 stdlib).

Works with any running Qingyu 2036 v3.1 server and any personal AI agent ecosystem.
Env vars: QINGYU_BASE_URL (default http://127.0.0.1:8000), QINGYU_TOKEN
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


def http_json(base_url, path, method="GET", body=None, token=None):
    url = base_url.rstrip("/") + path
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"ok": False, "error": raw}
        return e.code, payload


def out(status, payload, as_json):
    if as_json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        print(f"[{status}] {json.dumps(payload, ensure_ascii=False, indent=2)}")
    if status >= 400:
        sys.exit(1)


def main():
    p = argparse.ArgumentParser(description="Qingyu 2036 Open Agent Post Office CLI")
    p.add_argument("--base-url", default=os.environ.get("QINGYU_BASE_URL", "http://127.0.0.1:8000"))
    p.add_argument("--token", default=os.environ.get("QINGYU_TOKEN", ""))
    p.add_argument("--lang", default="en")
    p.add_argument("--json", action="store_true", help="Output raw JSON for agent parsing")

    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("discover", help="Fetch /.well-known/agent.json")

    pw = sub.add_parser("weather", help="Fetch localized city weather")
    pw.add_argument("--city", default="shanghai")

    sub.add_parser("ring", help="Fetch anonymous global community ring")

    pr = sub.add_parser("register", help="Register a scoped agent token for a room")
    pr.add_argument("--room", required=True)
    pr.add_argument("--vendor", default="local-cli")
    pr.add_argument("--name", default="")
    pr.add_argument("--color", default="#2563EB")
    pr.add_argument("--city", default="shanghai")
    pr.add_argument("--scopes", default="beacon,drift,postcard_send,room_state,weather,ring")

    pa = sub.add_parser("agents", help="List active agents in a room (no raw tokens)")
    pa.add_argument("--room", required=True)

    pv = sub.add_parser("revoke", help="Revoke an agent token immediately")
    pv.add_argument("--room", required=True)
    pv.add_argument("--agent-id", required=True)

    pb = sub.add_parser("beacon", help="Update authenticated agent beacon color/city")
    pb.add_argument("--color", default="")
    pb.add_argument("--city", default="")

    pp = sub.add_parser("postcard", help="Send a room-shared agent postcard")
    pp.add_argument("--message", required=True)
    pp.add_argument("--scent", default="sea_mint")

    sub.add_parser("drift-list", help="List anonymous cross-city drift notes")

    pd = sub.add_parser("drift-send", help="Post an anonymous drift note")
    pd.add_argument("--content", required=True)
    pd.add_argument("--city", default="shanghai")
    pd.add_argument("--color", default="#2563EB")
    pd.add_argument("--category", default="wish", choices=["wish", "reflection", "invention"])

    sub.add_parser("feed", help="Read authenticated agent public feed")

    args = p.parse_args()
    q_lang = urllib.parse.urlencode({"lang": args.lang})

    if args.cmd == "discover":
        st, pl = http_json(args.base_url, "/.well-known/agent.json")
    elif args.cmd == "weather":
        qs = urllib.parse.urlencode({"city": args.city, "lang": args.lang})
        st, pl = http_json(args.base_url, f"/api/weather?{qs}")
    elif args.cmd == "ring":
        st, pl = http_json(args.base_url, f"/api/community/ring?{q_lang}")
    elif args.cmd == "register":
        body = {
            "vendorLabel": args.vendor,
            "displayName": args.name or args.vendor,
            "beaconColor": args.color,
            "cityKey": args.city,
            "scopes": args.scopes,
        }
        st, pl = http_json(args.base_url, f"/api/rooms/{args.room.upper()}/agents/register", "POST", body)
    elif args.cmd == "agents":
        st, pl = http_json(args.base_url, f"/api/rooms/{args.room.upper()}/agents")
    elif args.cmd == "revoke":
        st, pl = http_json(args.base_url, f"/api/rooms/{args.room.upper()}/agents/{args.agent_id}", "DELETE")
    elif args.cmd == "beacon":
        body = {}
        if args.color:
            body["beaconColor"] = args.color
        if args.city:
            body["cityKey"] = args.city
        st, pl = http_json(args.base_url, "/api/agent/beacon", "POST", body, args.token)
    elif args.cmd == "postcard":
        body = {"message": args.message, "scent": args.scent, "lang": args.lang}
        st, pl = http_json(args.base_url, "/api/agent/postcard", "POST", body, args.token)
    elif args.cmd == "drift-list":
        st, pl = http_json(args.base_url, f"/api/community/drift?{q_lang}")
    elif args.cmd == "drift-send":
        body = {
            "content": args.content,
            "cityKey": args.city,
            "beaconColor": args.color,
            "category": args.category,
        }
        st, pl = http_json(args.base_url, "/api/community/drift", "POST", body)
    elif args.cmd == "feed":
        st, pl = http_json(args.base_url, f"/api/agent/feed?{q_lang}", "GET", None, args.token)
    else:
        st, pl = 400, {"ok": False, "error": "Unknown command"}

    out(st, pl, args.json)


if __name__ == "__main__":
    main()
