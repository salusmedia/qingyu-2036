#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《晴屿 2036 · 同班共居版》轻量级后端服务
仅依赖 Python 3 标准库（http.server + sqlite3），零第三方包依赖。
支持环境变量：PORT（默认 8080）、DATA_DIR（默认 ./data）。
"""

import html
import json
import mimetypes
import os
import random
import re
import secrets
import sqlite3
import sys
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.realpath(__file__))
STATIC_DIR = os.path.realpath(os.path.join(BASE_DIR, "static"))
DATA_DIR = os.path.realpath(os.environ.get("DATA_DIR", os.path.join(BASE_DIR, "data")))
DB_PATH = os.path.join(DATA_DIR, "qingyu_v2.db")
# 全局品牌名配置（未来改名只需改这一处）
APP_NAME = "晴屿"
APP_FULL_TITLE = f"{APP_NAME} 2036"
APP_VERSION = "3.1"

ROOM_TYPES = {
    "deskmate": {
        "key": "deskmate",
        "label": "同桌双人桌",
        "subtitle": "2人默契角落",
        "greeting": "留一张只给同桌看的纸条，共享同一个安静的小桌面。",
        "defaultTitle": f"我们的{APP_NAME}双人桌",
        "inviteVerb": "坐到我的双人桌",
    },
    "dorm": {
        "key": "dorm",
        "label": "同宿舍小屋",
        "subtitle": "4–6人夜聊与床头小灯",
        "greeting": "熄灯后亮起一排床头小灯，慢慢聊今天的奇思妙想。",
        "defaultTitle": f"我们宿舍的{APP_NAME}小屋",
        "inviteVerb": "住进我们宿舍小屋",
    },
    "club": {
        "key": "club",
        "label": "兴趣小组基地",
        "subtitle": "社团共同创作",
        "greeting": "把同好们的灵感、涂鸦与接龙脑洞汇聚在同一座基地。",
        "defaultTitle": f"我们社团的{APP_NAME}基地",
        "inviteVerb": "来我们的兴趣小组基地",
    },
    "class": {
        "key": "class",
        "label": "同班小城",
        "subtitle": "全班共居",
        "greeting": "外面的未来系统礼貌又高效，可它不会真的想念你。好在我们同班，还是能一起把晴屿晒暖。",
        "defaultTitle": f"我们班的{APP_NAME}",
        "inviteVerb": "住进我们班的小城",
    },
}

AMBIENT_RING_CITIES = ["shanghai", "tokyo", "sydney", "paris", "new_york", "sao_paulo", "nairobi", "reykjavik"]

PORT = int(os.environ.get("PORT", "8080"))
HOST = os.environ.get("HOST", "0.0.0.0")

# 安全常量与限频配置
MAX_BODY_BYTES = 32 * 1024
RATE_WINDOW_SEC = 60
RATE_MAX_WRITES = 60
RATE_MAX_READS = 300
ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
VALID_ROOM_RE = re.compile(r"^[A-Z0-9]{6}$")

VALID_LOCATIONS = {"bakery", "studio", "clinic", "museum", "energy", "rooftop"}
VALID_SCENTS = {
    "sea_mint": "海风薄荷",
    "warm_bread": "烤面包香",
    "rain_grass": "雨后青草",
    "star_orange": "星光橘子",
}
VALID_HELP_MOODS = {
    "idea": "求一起想点子",
    "cheer": "求一句打气",
    "walk": "找同桌散步",
    "share": "分享小开心",
}
VALID_GRATITUDE_TYPES = {
    "thanks": "今天谢谢你",
    "thinking": "刚刚想到你",
}
VALID_AVATAR_COLORS = {
    "#2563EB", "#F97316", "#10B981", "#EC4899",
    "#8B5CF6", "#EAB308", "#F43F5E", "#06B6D4",
    # 兼容旧版 v2 配色
    "#D97706", "#059669", "#EA580C", "#4F46E5", "#DB2777",
}

BEACON_COLOR_NAMES = {
    "#2563EB": "晴空蓝",
    "#F97316": "暖杏橙",
    "#10B981": "青草绿",
    "#EC4899": "霞光粉",
    "#8B5CF6": "海雾紫",
    "#EAB308": "日光黄",
    "#F43F5E": "珊瑚红",
    "#06B6D4": "薄荷青",
    "#D97706": "暖杏橙",
    "#059669": "青草绿",
    "#EA580C": "珊瑚红",
    "#4F46E5": "海雾紫",
    "#DB2777": "霞光粉",
}

PAIR_AURA_NAMES = {
    frozenset(["晴空蓝", "暖杏橙"]): "海边日落光环",
    frozenset(["晴空蓝", "薄荷青"]): "薄荷晴空光环",
    frozenset(["霞光粉", "青草绿"]): "霞光青草光环",
    frozenset(["晴空蓝", "海雾紫"]): "星海暮光光环",
    frozenset(["晴空蓝", "青草绿"]): "海风林屿光环",
    frozenset(["晴空蓝", "霞光粉"]): "云端晚霞光环",
    frozenset(["晴空蓝", "日光黄"]): "晴屿晨曦光环",
    frozenset(["晴空蓝", "珊瑚红"]): "潮汐绯蓝光环",
    frozenset(["暖杏橙", "日光黄"]): "琥珀日光光环",
    frozenset(["暖杏橙", "霞光粉"]): "桃子汽水光环",
    frozenset(["暖杏橙", "珊瑚红"]): "柑橘落日光环",
    frozenset(["暖杏橙", "青草绿"]): "暖阳草坡光环",
    frozenset(["暖杏橙", "海雾紫"]): "黄昏薰衣光环",
    frozenset(["暖杏橙", "薄荷青"]): "橘海微风光环",
    frozenset(["青草绿", "薄荷青"]): "海风苔原光环",
    frozenset(["青草绿", "日光黄"]): "初夏青柠光环",
    frozenset(["青草绿", "海雾紫"]): "雨雾森林光环",
    frozenset(["青草绿", "珊瑚红"]): "莓果花园光环",
    frozenset(["霞光粉", "海雾紫"]): "紫霞极光光环",
    frozenset(["霞光粉", "日光黄"]): "棉花糖晴光环",
    frozenset(["霞光粉", "珊瑚红"]): "蔷薇海浪光环",
    frozenset(["霞光粉", "薄荷青"]): "樱吹薄荷光环",
    frozenset(["海雾紫", "日光黄"]): "星月琥珀光环",
    frozenset(["海雾紫", "薄荷青"]): "银河潮汐光环",
    frozenset(["海雾紫", "珊瑚红"]): "暮色萤火光环",
    frozenset(["日光黄", "薄荷青"]): "汽水晴波光环",
    frozenset(["日光黄", "珊瑚红"]): "橘子晚霞光环",
    frozenset(["珊瑚红", "薄荷青"]): "珊瑚浅海光环",
}


def beacon_color_name(hex_color):
    return BEACON_COLOR_NAMES.get((hex_color or "").upper(), "晴空蓝")


def build_pair_aura(color_a, color_b):
    ca = (color_a or "#2563EB").upper()
    cb = (color_b or "#F97316").upper()
    na = beacon_color_name(ca)
    nb = beacon_color_name(cb)
    if na == nb:
        name = f"双生{na}光环"
    else:
        name = PAIR_AURA_NAMES.get(frozenset([na, nb]), f"{na[:2]}{nb[:2]}光环")
    return {
        "colorA": ca,
        "colorB": cb,
        "nameA": na,
        "nameB": nb,
        "auraName": name,
    }


def compute_sky_mix(conn, room_code):
    """汇总当前房间居民的光色，生成全班共绘天空色彩与地图接驳光点数据。"""
    rows = conn.execute(
        """SELECT id, nickname, avatar_color, badge, visited_json, updated_at
           FROM residents WHERE room_code = ?
           ORDER BY updated_at DESC LIMIT 24""",
        (room_code,),
    ).fetchall()
    help_authors = {
        r["resident_id"]
        for r in conn.execute(
            "SELECT DISTINCT resident_id FROM help_notes WHERE room_code = ?",
            (room_code,),
        ).fetchall()
    }
    inv_authors = {
        r["resident_id"]
        for r in conn.execute(
            "SELECT DISTINCT resident_id FROM inventions WHERE room_code = ?",
            (room_code,),
        ).fetchall()
    }
    colors = []
    seen_colors = []
    beacons = []
    r_sum, g_sum, b_sum = 0, 0, 0
    for row in rows:
        hx = (row["avatar_color"] or "#2563EB").upper()
        if hx not in VALID_AVATAR_COLORS:
            hx = "#2563EB"
        colors.append(hx)
        if hx not in seen_colors:
            seen_colors.append(hx)
        try:
            r_sum += int(hx[1:3], 16)
            g_sum += int(hx[3:5], 16)
            b_sum += int(hx[5:7], 16)
        except Exception:
            r_sum += 37; g_sum += 99; b_sum += 235
        try:
            vis = json.loads(row["visited_json"] or "[]")
        except Exception:
            vis = []
        beacons.append({
            "id": row["id"],
            "nickname": row["nickname"],
            "avatarColor": hx,
            "colorName": beacon_color_name(hx),
            "badge": row["badge"],
            "visited": [v for v in vis if v in VALID_LOCATIONS],
            "hasHelp": row["id"] in help_authors,
            "hasInvention": row["id"] in inv_authors,
        })

    if colors:
        n = len(colors)
        # 柔和提亮，保证天空始终清透明亮
        ar = int((r_sum / n) * 0.42 + 232 * 0.58)
        ag = int((g_sum / n) * 0.42 + 244 * 0.58)
        ab = int((b_sum / n) * 0.42 + 255 * 0.58)
        blend_hex = f"#{min(255, ar):02X}{min(255, ag):02X}{min(255, ab):02X}"
    else:
        seen_colors = ["#2563EB", "#F97316"]
        blend_hex = "#CBEBFF"

    color_names = [beacon_color_name(c) for c in seen_colors[:3]]
    if len(color_names) >= 2:
        sky_label = f"{color_names[0]}与{color_names[1]}交织的天空"
    elif len(color_names) == 1:
        sky_label = f"{color_names[0]}点亮的海风天空"
    else:
        sky_label = "晴朗海风天空"

    return {
        "colors": seen_colors[:6],
        "colorNames": color_names,
        "activeCount": len(rows),
        "blendHex": blend_hex,
        "label": sky_label,
        "beacons": beacons[:12],
    }
VALID_BADGES = {"🌊", "🥐", "🎨", "⛵", "📻", "🌿", "✨", "☁️"}

WEATHER_CACHE_TTL_SEC = 1200  # 20 分钟缓存
WEATHER_TIMEOUT_SEC = 3.0
SUPPORTED_LANGS = ("zh-CN", "zh-TW", "en", "ja", "ko", "es", "fr")


def normalize_lang(raw):
    if not raw:
        return "zh-CN"
    low = str(raw).strip().lower().replace("_", "-")
    if low in ("zh-tw", "zh-hk", "zh-mo", "zh-hant") or low.startswith("zh-hant"):
        return "zh-TW"
    if low.startswith("zh"):
        return "zh-CN"
    if low.startswith("ja"):
        return "ja"
    if low.startswith("ko"):
        return "ko"
    if low.startswith("es"):
        return "es"
    if low.startswith("fr"):
        return "fr"
    if low.startswith("en"):
        return "en"
    return "en"


WEATHER_CITIES = {
    "shanghai": {
        "name": "上海", "lat": 31.2304, "lon": 121.4737,
        "names": {"zh-CN": "上海", "zh-TW": "上海", "en": "Shanghai", "ja": "上海", "ko": "상하이", "es": "Shanghái", "fr": "Shanghai"},
    },
    "taipei": {
        "name": "台北", "lat": 25.0330, "lon": 121.5654,
        "names": {"zh-CN": "台北", "zh-TW": "台北", "en": "Taipei", "ja": "台北", "ko": "타이베이", "es": "Taipéi", "fr": "Taipei"},
    },
    "tokyo": {
        "name": "东京", "lat": 35.6762, "lon": 139.6503,
        "names": {"zh-CN": "东京", "zh-TW": "東京", "en": "Tokyo", "ja": "東京", "ko": "도쿄", "es": "Tokio", "fr": "Tokyo"},
    },
    "seoul": {
        "name": "首尔", "lat": 37.5665, "lon": 126.9780,
        "names": {"zh-CN": "首尔", "zh-TW": "首爾", "en": "Seoul", "ja": "ソウル", "ko": "서울", "es": "Seúl", "fr": "Séoul"},
    },
    "singapore": {
        "name": "新加坡", "lat": 1.3521, "lon": 103.8198,
        "names": {"zh-CN": "新加坡", "zh-TW": "新加坡", "en": "Singapore", "ja": "シンガポール", "ko": "싱가포르", "es": "Singapur", "fr": "Singapour"},
    },
    "sydney": {
        "name": "悉尼", "lat": -33.8688, "lon": 151.2093,
        "names": {"zh-CN": "悉尼", "zh-TW": "雪梨", "en": "Sydney", "ja": "シドニー", "ko": "시드니", "es": "Sídney", "fr": "Sydney"},
    },
    "london": {
        "name": "伦敦", "lat": 51.5072, "lon": -0.1276,
        "names": {"zh-CN": "伦敦", "zh-TW": "倫敦", "en": "London", "ja": "ロンドン", "ko": "런던", "es": "Londres", "fr": "Londres"},
    },
    "paris": {
        "name": "巴黎", "lat": 48.8566, "lon": 2.3522,
        "names": {"zh-CN": "巴黎", "zh-TW": "巴黎", "en": "Paris", "ja": "パリ", "ko": "파리", "es": "París", "fr": "Paris"},
    },
    "berlin": {
        "name": "柏林", "lat": 52.5200, "lon": 13.4050,
        "names": {"zh-CN": "柏林", "zh-TW": "柏林", "en": "Berlin", "ja": "ベルリン", "ko": "베를린", "es": "Berlín", "fr": "Berlin"},
    },
    "reykjavik": {
        "name": "雷克雅未克", "lat": 64.1466, "lon": -21.9426,
        "names": {"zh-CN": "雷克雅未克", "zh-TW": "雷克雅維克", "en": "Reykjavik", "ja": "レイキャビク", "ko": "레이캬비크", "es": "Reikiavik", "fr": "Reykjavik"},
    },
    "new_york": {
        "name": "纽约", "lat": 40.7128, "lon": -74.0060,
        "names": {"zh-CN": "纽约", "zh-TW": "紐約", "en": "New York", "ja": "ニューヨーク", "ko": "뉴욕", "es": "Nueva York", "fr": "New York"},
    },
    "los_angeles": {
        "name": "洛杉矶", "lat": 34.0522, "lon": -118.2437,
        "names": {"zh-CN": "洛杉矶", "zh-TW": "洛杉磯", "en": "Los Angeles", "ja": "ロサンゼルス", "ko": "로스앤젤레스", "es": "Los Ángeles", "fr": "Los Angeles"},
    },
    "sao_paulo": {
        "name": "圣保罗", "lat": -23.5505, "lon": -46.6333,
        "names": {"zh-CN": "圣保罗", "zh-TW": "聖保羅", "en": "São Paulo", "ja": "サンパウロ", "ko": "상파울루", "es": "São Paulo", "fr": "São Paulo"},
    },
    "cairo": {
        "name": "开罗", "lat": 30.0444, "lon": 31.2357,
        "names": {"zh-CN": "开罗", "zh-TW": "開羅", "en": "Cairo", "ja": "カイロ", "ko": "카이로", "es": "El Cairo", "fr": "Le Caire"},
    },
    "nairobi": {
        "name": "内罗毕", "lat": -1.2921, "lon": 36.8219,
        "names": {"zh-CN": "内罗毕", "zh-TW": "奈洛比", "en": "Nairobi", "ja": "ナイロビ", "ko": "나이로비", "es": "Nairobi", "fr": "Nairobi"},
    },
}

CONDITION_LABELS_I18N = {
    "clear": {"zh-CN": "晴朗", "zh-TW": "晴朗", "en": "Clear", "ja": "晴れ", "ko": "맑음", "es": "Despejado", "fr": "Clair"},
    "cloudy": {"zh-CN": "多云", "zh-TW": "多雲", "en": "Cloudy", "ja": "くもり", "ko": "흐림", "es": "Nublado", "fr": "Nuageux"},
    "fog": {"zh-CN": "薄雾", "zh-TW": "薄霧", "en": "Fog", "ja": "霧", "ko": "안개", "es": "Niebla", "fr": "Brume"},
    "rain": {"zh-CN": "有雨", "zh-TW": "有雨", "en": "Rain", "ja": "雨", "ko": "비", "es": "Lluvia", "fr": "Pluie"},
    "snow": {"zh-CN": "飘雪", "zh-TW": "飄雪", "en": "Snow", "ja": "雪", "ko": "눈", "es": "Nieve", "fr": "Neige"},
    "storm": {"zh-CN": "雷阵雨", "zh-TW": "雷陣雨", "en": "Storm", "ja": "雷雨", "ko": "폭풍", "es": "Tormenta", "fr": "Orage"},
}

BLURBS_I18N = {
    "rain": {
        "zh-CN": "现实里正下着雨，晴屿的屋檐也飘起细雨，适合寄一张「雨后青草」明信片。",
        "zh-TW": "現實裡正下著雨，晴嶼的屋簷也飄起細雨，適合寄一張「雨後青草」明信片。",
        "en": "Soft rain is falling outside, and rooftops here glisten too — a cozy moment for a Rain Grass postcard.",
        "ja": "現実の空は雨。晴島の軒先にも優しい雨が降っています。「雨上がりの草」ポストカードがぴったり。",
        "ko": "현실에 비가 내리고 있어요. 이곳 처마에도 잔비가 내려 ‘비 온 뒤 풀잎’ 엽서가 잘 어울려요.",
        "es": "Llueve suavemente afuera y aquí también brilla la lluvia: buen momento para una postal de Hierba Tras la Lluvia.",
        "fr": "Il pleut doucement dehors, et les toits scintillent ici aussi : idéal pour une carte Herbe après la pluie.",
    },
    "storm": {
        "zh-CN": "窗外云层翻涌，晴屿的灯塔提前亮起暖光，适合寄一张「雨后青草」问候同桌。",
        "zh-TW": "窗外雲層翻湧，晴嶼的燈塔提前亮起暖光，適合寄一張「雨後青草」問候同桌。",
        "en": "Storm clouds gather outside, so our lighthouse shines extra warm tonight.",
        "ja": "外は雷雨の空。灯台がひと足早くあたたかい光を灯しました。",
        "ko": "바깥에 구름이 짙어 등대가 미리 따뜻한 빛을 밝혔어요.",
        "es": "Las nubes se reúnen afuera; nuestro faro brilla más cálido para acompañar.",
        "fr": "Les nuages s’assemblent dehors ; notre phare brille encore plus chaudement.",
    },
    "snow": {
        "zh-CN": "现实里正在飘雪，晴屿也落起软绵绵的雪花，快寄一张「烤面包香」暖手吧。",
        "zh-TW": "現實裡正在飄雪，晴嶼也落起軟綿綿的雪花，快寄一張「烤麵包香」暖手吧。",
        "en": "Snowflakes are drifting outside and over the harbor too — send a Warm Bread postcard to stay cozy.",
        "ja": "外は雪。港にもやわらかな雪が舞っています。「焼きたてパン」のポストカードで温まろう。",
        "ko": "눈이 내리고 있어요. 항구에도 부드러운 눈송이가 내려 ‘따뜻한 빵’ 엽서가 좋아요.",
        "es": "Cae nieve afuera y sobre el puerto también: envía una postal de Pan Tibio.",
        "fr": "La neige tombe dehors et sur le port aussi : envoyez une carte Pain chaud.",
    },
    "fog": {
        "zh-CN": "海面飘起一层轻柔薄雾，灯笼微微泛亮，适合寄一张「海风薄荷」静静聊会儿。",
        "zh-TW": "海面飄起一層輕柔薄霧，燈籠微微泛亮，適合寄一張「海風薄荷」靜靜聊會兒。",
        "en": "A gentle mist hugs the bay while lanterns softly glow — nice weather for a Sea Mint note.",
        "ja": "海辺にやさしい霧が流れ、ランタンがほのかに光っています。「海風ミント」のお便りをどうぞ。",
        "ko": "바다 위로 부드러운 안개가 흐르고 등불이 은은하게 빛나요.",
        "es": "Una bruma suave abraza la bahía mientras los faroles brillan con calma.",
        "fr": "Une douce brume effleure la baie tandis que les lanternes s’illuminent.",
    },
    "night": {
        "zh-CN": "现实已入夜，晴屿亮起星空望远镜与萤火虫灯笼，适合寄一张「星光橘子」。",
        "zh-TW": "現實已入夜，晴嶼亮起星空望遠鏡與螢火蟲燈籠，適合寄一張「星光橘子」。",
        "en": "Night has arrived outside — our stargazing telescope and firefly lanterns are glowing for a Star Orange postcard.",
        "ja": "外は夜空。望遠鏡とホタルランタンが輝いています。「星あかりオレンジ」の便りはいかが？",
        "ko": "밤이 찾아왔어요. 별빛 망원경과 반딧불 등불이 켜져 ‘별빛 오렌지’ 엽서가 어울려요.",
        "es": "Es de noche afuera: nuestro telescopio y faroles luciérnaga brillan para una postal Naranja Estelar.",
        "fr": "La nuit est là : notre télescope et les lanternes lucioles brillent pour une carte Orange Étoilée.",
    },
    "clear_warm": {
        "zh-CN": "现实里阳光正好，云朵烤炉也正暖洋洋的，适合寄一张「星光橘子」或「烤面包香」。",
        "zh-TW": "現實裡陽光正好，雲朵烤爐也正暖洋洋的，適合寄一張「星光橘子」或「烤麵包香」。",
        "en": "Bright sunlight fills the sky — perfect for a Warm Bread or Star Orange postcard.",
        "ja": "気持ちのよい晴れ空。焼きたてパンや星あかりオレンジのポストカードが似合います。",
        "ko": "햇살이 좋아요. 따뜻한 빵이나 별빛 오렌지 엽서를 보내기 딱 좋은 날이에요.",
        "es": "El sol brilla afuera: perfecto para una postal de Pan Tibio o Naranja Estelar.",
        "fr": "Le soleil brille : idéal pour une carte Pain chaud ou Orange Étoilée.",
    },
    "clear": {
        "zh-CN": "天清气朗，海风带着晒暖的面包香，适合给同桌寄一张「烤面包香」明信片。",
        "zh-TW": "天清氣朗，海風帶著晒暖的麵包香，適合給同桌寄一張「烤麵包香」明信片。",
        "en": "Clear skies and a sunlit breeze — a lovely day to share a Warm Bread postcard.",
        "ja": "澄んだ晴れの空。あたたかいパンの香りをのせて便りを送ってみましょう。",
        "ko": "맑고 상쾌한 하늘이에요. 따뜻한 빵 향기 엽서를 나눠 보세요.",
        "es": "Cielos despejados y brisa soleada: un lindo día para compartir una postal.",
        "fr": "Ciel dégagé et brise ensoleillée : une belle journée pour envoyer une carte.",
    },
    "cloudy": {
        "zh-CN": "云朵轻轻遮住了太阳，晴屿最适合放慢脚步，寄一张「海风薄荷」明信片。",
        "zh-TW": "雲朵輕輕遮住了太陽，晴嶼最適合放慢腳步，寄一張「海風薄荷」明信片。",
        "en": "Soft clouds drift overhead — slow down and send a breezy Sea Mint note.",
        "ja": "やわらかな雲が流れる空。海風ミントのカードでほっとひと息つきましょう。",
        "ko": "부드러운 구름이 흘러가요. 해풍 민트 엽서로 잠시 쉬어가세요.",
        "es": "Nubes suaves cruzan el cielo: tómate un respiro con una postal Brisa de Menta.",
        "fr": "De doux nuages glissent dans le ciel : envoyez une carte Brise Menthe.",
    },
}

WIND_NOTE_I18N = {
    "zh-CN": " 海风加快了，流动气流和小帆都在加速。",
    "zh-TW": " 海風加快了，流動氣流和小帆都在加速。",
    "en": " The sea breeze picked up — airflow trails and sails are gliding faster.",
    "ja": " 海風が強くなり、気流と帆が少し速く流れています。",
    "ko": " 바닷바람이 빨라져 기류와 돛이 더 힘차게 흐르고 있어요.",
    "es": " La brisa marina se acelera: el aire y las velas fluyen más rápido.",
    "fr": " La brise marine s’accélère : les courants et les voiles glissent plus vite.",
}


def city_display_name(city_key, lang="zh-CN"):
    ck = city_key if city_key in WEATHER_CITIES else "shanghai"
    lg = normalize_lang(lang)
    names = WEATHER_CITIES[ck].get("names") or {}
    return names.get(lg) or names.get("en") or WEATHER_CITIES[ck]["name"]


def localize_weather_payload(payload, lang="zh-CN"):
    if not payload:
        return payload
    lg = normalize_lang(lang)
    out = dict(payload)
    ck = out.get("city_key", "shanghai")
    cond = out.get("condition", "clear")
    temp_c = float(out.get("temperature_c", 23.0))
    wind_kmh = float(out.get("wind_kmh", 10.0))
    is_day = bool(out.get("is_day", True))
    out["city_name"] = city_display_name(ck, lg)
    out["condition_label"] = (CONDITION_LABELS_I18N.get(cond) or CONDITION_LABELS_I18N["clear"]).get(lg, "Clear")
    bkey = cond
    if cond == "clear" and not is_day:
        bkey = "night"
    elif cond == "clear" and temp_c >= 20:
        bkey = "clear_warm"
    elif cond not in BLURBS_I18N:
        bkey = "cloudy"
    blurb = BLURBS_I18N[bkey].get(lg) or BLURBS_I18N[bkey]["en"]
    if wind_kmh >= 15:
        blurb += WIND_NOTE_I18N.get(lg, WIND_NOTE_I18N["en"])
    out["blurb"] = blurb
    return out


_weather_mem_lock = threading.Lock()
_weather_mem_cache = {}


def map_wmo_condition(code):
    try:
        c = int(code)
    except Exception:
        return "clear", "晴朗"
    if c in (0, 1):
        return "clear", "晴朗"
    if c in (2, 3):
        return "cloudy", "多云"
    if c in (45, 48):
        return "fog", "薄雾"
    if c in (71, 73, 75, 77, 85, 86):
        return "snow", "飘雪"
    if c in (95, 96, 99):
        return "storm", "雷阵雨"
    if (51 <= c <= 67) or (80 <= c <= 82):
        return "rain", "有雨"
    return "cloudy", "微阴"


def build_weather_blurb_and_scent(condition, temp_c, wind_kmh, is_day):
    scent = "sea_mint"
    if condition == "rain":
        blurb = "现实里正下着雨，晴屿的屋檐也飘起细雨，适合寄一张「雨后青草」明信片。"
        scent = "rain_grass"
    elif condition == "storm":
        blurb = "窗外云层翻涌，晴屿的灯塔提前亮起暖光，适合寄一张「雨后青草」问候同桌。"
        scent = "rain_grass"
    elif condition == "snow":
        blurb = "现实里正在飘雪，晴屿也落起软绵绵的雪花，快寄一张「烤面包香」暖手吧。"
        scent = "warm_bread"
    elif condition == "fog":
        blurb = "海面飘起一层轻柔薄雾，灯笼微微泛亮，适合寄一张「海风薄荷」静静聊会儿。"
        scent = "sea_mint"
    elif condition == "clear" and not is_day:
        blurb = "现实已入夜，晴屿亮起星空望远镜与萤火虫灯笼，适合寄一张「星光橘子」。"
        scent = "star_orange"
    elif condition == "clear" and temp_c >= 20:
        blurb = "现实里阳光正好，云朵烤炉也正暖洋洋的，适合寄一张「星光橘子」或「烤面包香」。"
        scent = "star_orange" if temp_c >= 25 else "warm_bread"
    elif condition == "clear":
        blurb = "天清气朗，海风带着晒暖的面包香，适合给同桌寄一张「烤面包香」明信片。"
        scent = "warm_bread"
    else:
        blurb = "云朵轻轻遮住了太阳，晴屿最适合放慢脚步，寄一张「海风薄荷」明信片。"
        scent = "sea_mint"

    if wind_kmh >= 15:
        blurb += " 海风加快了，流动气流和小帆都在加速。"
        if condition not in ("rain", "storm", "snow"):
            scent = "sea_mint"
    return blurb, scent


def fallback_weather_payload(city_key, existing=None):
    ck = city_key if city_key in WEATHER_CITIES else "shanghai"
    city_name = WEATHER_CITIES[ck]["name"]
    if existing and isinstance(existing, dict):
        data = dict(existing)
        data["source"] = "fallback"
        return data
    cond, cond_label = "clear", "晴朗"
    blurb, scent = build_weather_blurb_and_scent(cond, 23.0, 10.0, True)
    return {
        "city_key": ck,
        "city_name": city_name,
        "temperature_c": 23.0,
        "weather_code": 0,
        "condition": cond,
        "condition_label": cond_label,
        "wind_kmh": 10.0,
        "is_day": True,
        "blurb": blurb,
        "scent_suggest": scent,
        "source": "fallback",
        "updated_at": now_iso(),
    }


def get_city_weather(city_key="shanghai", force_fallback=False):
    ck = (city_key or "shanghai").strip().lower()
    if ck not in WEATHER_CITIES:
        ck = "shanghai"
    meta = WEATHER_CITIES[ck]
    now_ts = time.time()

    if not force_fallback:
        with _weather_mem_lock:
            cached = _weather_mem_cache.get(ck)
            if cached and (now_ts - cached[0]) < WEATHER_CACHE_TTL_SEC:
                return cached[1]

        # 检查 SQLite 缓存
        stale_payload = None
        with _db_lock:
            conn = get_conn()
            try:
                row = conn.execute(
                    "SELECT payload_json, fetched_at FROM weather_cache WHERE city_key = ?",
                    (ck,),
                ).fetchone()
                if row:
                    try:
                        parsed = json.loads(row["payload_json"])
                        if (now_ts - float(row["fetched_at"])) < WEATHER_CACHE_TTL_SEC:
                            with _weather_mem_lock:
                                _weather_mem_cache[ck] = (float(row["fetched_at"]), parsed)
                            return parsed
                        stale_payload = parsed
                    except Exception:
                        pass
            except Exception:
                pass
            finally:
                conn.close()

        # 调用 Open-Meteo（零密钥，3 秒超时）
        url = (
            f"https://api.open-meteo.com/v1/forecast"
            f"?latitude={meta['lat']}&longitude={meta['lon']}"
            f"&current=temperature_2m,weather_code,wind_speed_10m,is_day"
            f"&timezone=auto"
        )
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"},
            )
            with urllib.request.urlopen(req, timeout=WEATHER_TIMEOUT_SEC) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            cur = raw.get("current") or {}
            temp_c = round(float(cur.get("temperature_2m", 23.0)), 1)
            wcode = int(cur.get("weather_code", 0))
            wind_kmh = round(float(cur.get("wind_speed_10m", 8.0)), 1)
            is_day = bool(int(cur.get("is_day", 1)))
            cond, cond_label = map_wmo_condition(wcode)
            blurb, scent = build_weather_blurb_and_scent(cond, temp_c, wind_kmh, is_day)
            payload = {
                "city_key": ck,
                "city_name": meta["name"],
                "temperature_c": temp_c,
                "weather_code": wcode,
                "condition": cond,
                "condition_label": cond_label,
                "wind_kmh": wind_kmh,
                "is_day": is_day,
                "blurb": blurb,
                "scent_suggest": scent,
                "source": "live",
                "updated_at": now_iso(),
            }
            with _weather_mem_lock:
                _weather_mem_cache[ck] = (now_ts, payload)
            with _db_lock:
                conn = get_conn()
                try:
                    conn.execute(
                        """INSERT INTO weather_cache (city_key, payload_json, fetched_at)
                           VALUES (?, ?, ?)
                           ON CONFLICT(city_key) DO UPDATE SET
                             payload_json = excluded.payload_json,
                             fetched_at = excluded.fetched_at""",
                        (ck, json.dumps(payload, ensure_ascii=False), now_ts),
                    )
                except Exception:
                    pass
                finally:
                    conn.close()
            return payload
        except Exception:
            return fallback_weather_payload(ck, stale_payload)

    return fallback_weather_payload(ck)

LOCATION_LABELS = {
    "bakery": "转角面包房",
    "studio": "海风工坊",
    "clinic": "邻里诊所",
    "museum": "旧学校博物馆",
    "energy": "能源算力站",
    "rooftop": "天台记忆电台",
}

CHOICE_META = {
    "bakery": {
        0: "留一盘“焦香手作款”",
        1: "寄出“潮汐海盐气味卡”",
    },
    "studio": {
        0: "灯画风、人画心跳",
        1: "全城投票接力涂鸦",
    },
    "clinic": {
        0: "把数据翻成温柔建议",
        1: "踩步道录海鸥早安",
    },
    "museum": {
        0: "敢问新问题、动手试错",
        1: "变成帮到别人的小作品",
    },
    "energy": {
        0: "优先夜班诊所与照明",
        1: "借给屋顶星空望远镜",
    },
    "rooftop": {
        0: "录下“晴屿的小不完美”",
        1: "发起“全城脑洞接龙”",
    },
}

JOB_TITLES = {
    "job_flavor": "气味调香烘焙师",
    "job_dream_sketch": "梦境共创画师",
    "job_care_translator": "生活温度翻译官",
    "job_memory_curator": "时光问题策展人",
    "job_cloud_sailor": "云朵光能调度员",
    "job_sound_dj": "烟火气声音采集师",
}

# 轻量敏感词/不友善词语拦截（仅拦截辱骂与危险内容，保持社区温暖）
BLOCKED_TERMS = [
    "傻逼", "操你", "妈的", "去死", "垃圾人", "废物东西", "滚蛋",
    "白痴", "智障", "婊子", "贱人", "强奸", "自杀", "杀人",
]

# 禁止直接访问的内部文件/后缀
BLOCKED_FILENAMES = {
    "server.py", "dockerfile", ("rail" + "way.json"), "readme_部署说明.txt",
    "docker-compose.yml", "requirements.txt", "package.json",
}
BLOCKED_SUFFIXES = (".py", ".pyc", ".db", ".sqlite", ".sqlite3", ".wal", ".shm", ".env", ".log", ".bak")

# 线程安全的简易限频器
_rate_lock = threading.Lock()
_rate_buckets = {}

# SQLite 连接锁（确保多线程并发写入安全）
_db_lock = threading.RLock()


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def short_time_label(iso_str):
    if not iso_str:
        return "刚刚"
    try:
        dt = datetime.strptime(iso_str, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        diff = int((datetime.now(timezone.utc) - dt).total_seconds())
        if diff < 60:
            return "刚刚"
        if diff < 3600:
            return f"{diff // 60} 分钟前"
        if diff < 86400:
            return f"{diff // 3600} 小时前"
        return f"{diff // 86400} 天前"
    except Exception:
        return "刚刚"


def check_rate_limit(key, is_write=False):
    now = time.time()
    limit = RATE_MAX_WRITES if is_write else RATE_MAX_READS
    with _rate_lock:
        bucket = _rate_buckets.get(key)
        if not bucket:
            _rate_buckets[key] = [now]
            return True
        cutoff = now - RATE_WINDOW_SEC
        bucket = [t for t in bucket if t > cutoff]
        if len(bucket) >= limit:
            _rate_buckets[key] = bucket
            return False
        bucket.append(now)
        _rate_buckets[key] = bucket
        if len(_rate_buckets) > 2000:
            stale_keys = [k for k, v in _rate_buckets.items() if not v or v[-1] < cutoff]
            for k in stale_keys:
                _rate_buckets.pop(k, None)
        return True


def contains_blocked_term(raw_text):
    if not raw_text:
        return False
    low = raw_text.lower()
    compact = re.sub(r"\s+", "", low)
    for term in BLOCKED_TERMS:
        if term in low or term in compact:
            return True
    return False


def sanitize_text(raw, max_len=80, allow_empty=False):
    if raw is None:
        text = ""
    else:
        text = str(raw).replace("\r\n", "\n").replace("\r", "\n").strip()
        text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)
    if not allow_empty and not text:
        return None, "内容不能为空哦"
    if len(text) > max_len:
        text = text[:max_len]
    if contains_blocked_term(text):
        return None, "晴屿是一座温暖的小城，换一句友善的话吧～"
    escaped = html.escape(text, quote=True)
    return escaped, None


def get_conn():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def init_db():
    with _db_lock:
        conn = get_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS rooms (
                    code TEXT PRIMARY KEY,
                    title TEXT NOT NULL DEFAULT '我们班的晴屿',
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    city_key TEXT NOT NULL DEFAULT 'shanghai',
                    room_type TEXT NOT NULL DEFAULT 'class',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS room_agents (
                    agent_id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    vendor_label TEXT NOT NULL DEFAULT 'custom-agent',
                    display_name TEXT NOT NULL DEFAULT 'Agent',
                    scopes TEXT NOT NULL DEFAULT 'beacon,drift,postcard_send',
                    token_hash TEXT NOT NULL,
                    beacon_color TEXT NOT NULL DEFAULT '#2563EB',
                    city_key TEXT NOT NULL DEFAULT 'shanghai',
                    bound_resident_id TEXT,
                    created_at TEXT NOT NULL,
                    revoked_at TEXT
                );

                CREATE TABLE IF NOT EXISTS agent_postcards (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    sender_agent_id TEXT NOT NULL,
                    sender_vendor TEXT NOT NULL,
                    sender_name TEXT NOT NULL,
                    sender_color TEXT NOT NULL DEFAULT '#2563EB',
                    scent TEXT NOT NULL DEFAULT 'sea_mint',
                    message TEXT NOT NULL,
                    lang TEXT NOT NULL DEFAULT 'zh-CN',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS drift_notes (
                    id TEXT PRIMARY KEY,
                    city_key TEXT NOT NULL DEFAULT 'shanghai',
                    beacon_color TEXT NOT NULL DEFAULT '#2563EB',
                    category TEXT NOT NULL DEFAULT 'reflection',
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_drift_created ON drift_notes(created_at DESC);

                CREATE TABLE IF NOT EXISTS weather_cache (
                    city_key TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    fetched_at REAL NOT NULL
                );

                CREATE TABLE IF NOT EXISTS residents (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    token TEXT NOT NULL UNIQUE,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL DEFAULT '#2563EB',
                    badge TEXT NOT NULL DEFAULT '🌊',
                    curiosity INTEGER NOT NULL DEFAULT 2,
                    empathy INTEGER NOT NULL DEFAULT 2,
                    judgment INTEGER NOT NULL DEFAULT 2,
                    visited_json TEXT NOT NULL DEFAULT '[]',
                    jobs_json TEXT NOT NULL DEFAULT '[]',
                    obs_json TEXT NOT NULL DEFAULT '[]',
                    custom_invention TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_residents_room ON residents(room_code);

                CREATE TABLE IF NOT EXISTS choices (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    room_code TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    location_id TEXT NOT NULL,
                    step_idx INTEGER NOT NULL DEFAULT 0,
                    choice_idx INTEGER NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE(room_code, resident_id, location_id, step_idx),
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_choices_room_loc ON choices(room_code, location_id);

                CREATE TABLE IF NOT EXISTS inventions (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL,
                    badge TEXT NOT NULL,
                    content TEXT NOT NULL,
                    likes_count INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_inventions_room ON inventions(room_code, created_at DESC);

                CREATE TABLE IF NOT EXISTS invention_likes (
                    invention_id TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (invention_id, resident_id),
                    FOREIGN KEY (invention_id) REFERENCES inventions(id) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS invention_replies (
                    id TEXT PRIMARY KEY,
                    invention_id TEXT NOT NULL,
                    room_code TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL,
                    badge TEXT NOT NULL,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (invention_id) REFERENCES inventions(id) ON DELETE CASCADE,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_replies_inv ON invention_replies(invention_id, created_at ASC);

                CREATE TABLE IF NOT EXISTS postcards (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    sender_id TEXT NOT NULL,
                    sender_nickname TEXT NOT NULL,
                    sender_color TEXT NOT NULL,
                    sender_badge TEXT NOT NULL,
                    recipient_id TEXT NOT NULL,
                    recipient_nickname TEXT NOT NULL,
                    scent_tag TEXT NOT NULL,
                    scent_label TEXT NOT NULL,
                    message TEXT NOT NULL,
                    is_read INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (sender_id) REFERENCES residents(id) ON DELETE CASCADE,
                    FOREIGN KEY (recipient_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_postcards_recipient ON postcards(room_code, recipient_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS help_notes (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL,
                    badge TEXT NOT NULL,
                    mood_tag TEXT NOT NULL,
                    mood_label TEXT NOT NULL,
                    content TEXT NOT NULL,
                    is_resolved INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_help_room ON help_notes(room_code, created_at DESC);

                CREATE TABLE IF NOT EXISTS help_replies (
                    id TEXT PRIMARY KEY,
                    note_id TEXT NOT NULL,
                    room_code TEXT NOT NULL,
                    resident_id TEXT NOT NULL,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL,
                    badge TEXT NOT NULL,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (note_id) REFERENCES help_notes(id) ON DELETE CASCADE,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_help_replies_note ON help_replies(note_id, created_at ASC);

                CREATE TABLE IF NOT EXISTS gratitudes (
                    id TEXT PRIMARY KEY,
                    room_code TEXT NOT NULL,
                    sender_id TEXT NOT NULL,
                    sender_nickname TEXT NOT NULL,
                    sender_color TEXT NOT NULL,
                    sender_badge TEXT NOT NULL,
                    recipient_id TEXT NOT NULL,
                    recipient_nickname TEXT NOT NULL,
                    token_type TEXT NOT NULL DEFAULT 'thanks',
                    token_label TEXT NOT NULL DEFAULT '今天谢谢你',
                    preset_label TEXT NOT NULL DEFAULT '',
                    message TEXT NOT NULL,
                    is_read INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (sender_id) REFERENCES residents(id) ON DELETE CASCADE,
                    FOREIGN KEY (recipient_id) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_gratitudes_room ON gratitudes(room_code, created_at DESC);

                CREATE TABLE IF NOT EXISTS pair_interactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    room_code TEXT NOT NULL,
                    user_a TEXT NOT NULL,
                    user_b TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    summary TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE,
                    FOREIGN KEY (user_a) REFERENCES residents(id) ON DELETE CASCADE,
                    FOREIGN KEY (user_b) REFERENCES residents(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_pairs_room ON pair_interactions(room_code, user_a, user_b);

                CREATE TABLE IF NOT EXISTS room_feed (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    room_code TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    tag TEXT NOT NULL,
                    tag_color TEXT NOT NULL DEFAULT 'sky',
                    actor_name TEXT NOT NULL,
                    title TEXT NOT NULL,
                    body TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_feed_room ON room_feed(room_code, id DESC);
                """
            )
            # 兼容旧版 SQLite 数据库：补齐 city_key 列
            cols = {r["name"] for r in conn.execute("PRAGMA table_info(rooms)").fetchall()}
            if "city_key" not in cols:
                conn.execute("ALTER TABLE rooms ADD COLUMN city_key TEXT NOT NULL DEFAULT 'shanghai'")
            if "room_type" not in cols:
                conn.execute("ALTER TABLE rooms ADD COLUMN room_type TEXT NOT NULL DEFAULT 'class'")
            seed_demo_room(conn)
        finally:
            conn.close()


def record_pair_interaction(conn, room_code, id1, id2, kind, summary=""):
    if not id1 or not id2 or id1 == id2:
        return
    a, b = (id1, id2) if id1 < id2 else (id2, id1)
    conn.execute(
        """INSERT INTO pair_interactions (room_code, user_a, user_b, kind, summary, created_at)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (room_code, a, b, kind, summary[:80], now_iso()),
    )


def seed_demo_room(conn):
    """演示房间 DEMO36：预置两位温暖的虚拟同学和互助/微光示例。"""
    row = conn.execute("SELECT code FROM rooms WHERE code = ?", ("DEMO36",)).fetchone()
    if row:
        return
    ts = now_iso()
    conn.execute(
        "INSERT INTO rooms (code, title, is_demo, created_at) VALUES (?, ?, 1, ?)",
        ("DEMO36", "晴屿海风演示班", ts),
    )
    demo_users = [
        (
            "demo_lin", "demo_token_lin_readonly", "海风阿林", "#2563EB", "⛵",
            7, 5, 4,
            ["bakery", "energy", "rooftop"],
            ["job_flavor", "job_cloud_sailor", "job_sound_dj"],
            ["obs_scent_card", "obs_solar_sail", "obs_firefly_roof"],
            "会跟着潮汐节拍变色的云朵帆伞",
        ),
        (
            "demo_su", "demo_token_su_readonly", "橘子汽水苏", "#D97706", "🥐",
            4, 8, 5,
            ["bakery", "studio", "clinic"],
            ["job_flavor", "job_dream_sketch", "job_care_translator"],
            ["obs_scent_card", "obs_half_book", "obs_tide_walk"],
            "能把外婆炖汤香味封进纸飞机的邮筒",
        ),
    ]
    for uid, tok, nick, color, badge, cur, emp, jud, vis, jobs, obs, inv in demo_users:
        conn.execute(
            """INSERT OR IGNORE INTO residents
               (id, room_code, token, nickname, avatar_color, badge, curiosity, empathy, judgment,
                visited_json, jobs_json, obs_json, custom_invention, created_at, updated_at)
               VALUES (?, 'DEMO36', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (uid, tok, nick, color, badge, cur, emp, jud,
             json.dumps(vis, ensure_ascii=False),
             json.dumps(jobs, ensure_ascii=False),
             json.dumps(obs, ensure_ascii=False),
             html.escape(inv, quote=True), ts, ts),
        )
    demo_choices = [
        ("demo_lin", "bakery", 0, 1),
        ("demo_lin", "energy", 0, 1),
        ("demo_lin", "rooftop", 0, 1),
        ("demo_su", "bakery", 0, 0),
        ("demo_su", "studio", 0, 0),
        ("demo_su", "clinic", 0, 0),
    ]
    for uid, loc, step_idx, choice_idx in demo_choices:
        conn.execute(
            """INSERT OR IGNORE INTO choices (room_code, resident_id, location_id, step_idx, choice_idx, updated_at)
               VALUES ('DEMO36', ?, ?, ?, ?, ?)""",
            (uid, loc, step_idx, choice_idx, ts),
        )
    conn.execute(
        """INSERT OR IGNORE INTO inventions
           (id, room_code, resident_id, nickname, avatar_color, badge, content, likes_count, created_at)
           VALUES ('demo_inv_1', 'DEMO36', 'demo_lin', '海风阿林', '#2563EB', '⛵', ?, 2, ?)""",
        (html.escape("会跟着潮汐节拍变色的云朵帆伞", quote=True), ts),
    )
    conn.execute(
        """INSERT OR IGNORE INTO invention_replies
           (id, invention_id, room_code, resident_id, nickname, avatar_color, badge, content, created_at)
           VALUES ('demo_rep_1', 'demo_inv_1', 'DEMO36', 'demo_su', '橘子汽水苏', '#D97706', '🥐', ?, ?)""",
        (html.escape("下雨天如果还能轻轻洒出柑橘薄荷味就更棒啦！", quote=True), ts),
    )
    conn.execute(
        """INSERT OR IGNORE INTO help_notes
           (id, room_code, resident_id, nickname, avatar_color, badge, mood_tag, mood_label, content, is_resolved, created_at)
           VALUES ('demo_help_1', 'DEMO36', 'demo_su', '橘子汽水苏', '#D97706', '🥐', 'idea', '求一起想点子', ?, 1, ?)""",
        (html.escape("卡在海报标题啦，想找人帮我挑一个更有海风味的词～", quote=True), ts),
    )
    conn.execute(
        """INSERT OR IGNORE INTO help_replies
           (id, note_id, room_code, resident_id, nickname, avatar_color, badge, content, created_at)
           VALUES ('demo_hrep_1', 'demo_help_1', 'DEMO36', 'demo_lin', '海风阿林', '#2563EB', '⛵', ?, ?)""",
        (html.escape("试试《把五月海盐装进口袋》，或者我们放学一起画个小鲸鱼配图！", quote=True), ts),
    )
    conn.execute(
        """INSERT OR IGNORE INTO gratitudes
           (id, room_code, sender_id, sender_nickname, sender_color, sender_badge,
            recipient_id, recipient_nickname, token_type, token_label, preset_label, message, is_read, created_at)
           VALUES ('demo_grat_1', 'DEMO36', 'demo_su', '橘子汽水苏', '#D97706', '🥐',
                   'demo_lin', '海风阿林', 'thanks', '今天谢谢你', '你的点子把我逗笑了', ?, 1, ?)""",
        (html.escape("谢谢你帮我想海报标题，有你当同桌真安心！", quote=True), ts),
    )
    record_pair_interaction(conn, "DEMO36", "demo_lin", "demo_su", "relay", "一起接龙云朵帆伞")
    record_pair_interaction(conn, "DEMO36", "demo_lin", "demo_su", "assist", "帮忙想海报标题")
    record_pair_interaction(conn, "DEMO36", "demo_lin", "demo_su", "gratitude", "送出一句谢谢你")
    conn.execute(
        """INSERT INTO room_feed (room_code, kind, tag, tag_color, actor_name, title, body, created_at)
           VALUES ('DEMO36', 'welcome', '同班入住', 'sky', '晴屿演示班', ?, ?, ?)""",
        (
            "欢迎来到演示房间 DEMO36！",
            "海风阿林和橘子汽水苏刚刚互相搭了把手，灯塔已经亮起暖黄色的光啦。",
            ts,
        ),
    )
    dcount = conn.execute("SELECT COUNT(*) FROM drift_notes").fetchone()[0]
    if dcount == 0:
        seeds = [
            ("drift_seed_1", "shanghai", "#2563EB", "invention", "把晚风的咸味封进透明邮票，寄给十年后的窗台。"),
            ("drift_seed_2", "chengdu", "#F97316", "reflection", "机器人把烤盘码得笔直，但还是人讲的冷笑话最好笑。"),
            ("drift_seed_3", "los_angeles", "#06B6D4", "invention", "亮着自己光色的小车停在巷口时，感觉整座城都在说欢迎。"),
        ]
        for did, ck, bc, cat, txt in seeds:
            conn.execute(
                """INSERT OR IGNORE INTO drift_notes (id, city_key, beacon_color, category, content, created_at)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (did, ck, bc, cat, html.escape(txt, quote=True), ts),
            )


def generate_room_code(conn):
    for _ in range(40):
        code = "".join(random.choice(ROOM_CODE_CHARS) for _ in range(6))
        exists = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
        if not exists:
            return code
    return "".join(random.choice(ROOM_CODE_CHARS) for _ in range(6))


def dominant_trait_key(cur, emp, jud):
    if cur >= emp and cur >= jud:
        return "curiosity"
    if emp >= cur and emp >= jud:
        return "empathy"
    return "judgment"


def dominant_trait_label(key):
    return {
        "curiosity": "好奇心领航员",
        "empathy": "烟火气守护者",
        "judgment": "清醒节奏师",
    }.get(key, "好奇心领航员")


def archetype_title(key):
    return {
        "curiosity": "晴屿奇想发明家",
        "empathy": "海风温柔收集家",
        "judgment": "晴屿生活策展人",
    }.get(key, "晴屿奇想发明家")


def add_feed_event(conn, room_code, kind, tag, tag_color, actor_name, title, body):
    ts = now_iso()
    conn.execute(
        """INSERT INTO room_feed (room_code, kind, tag, tag_color, actor_name, title, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (room_code, kind, tag, tag_color, actor_name, title, body, ts),
    )
    conn.execute(
        """DELETE FROM room_feed
           WHERE room_code = ? AND id NOT IN (
             SELECT id FROM room_feed WHERE room_code = ? ORDER BY id DESC LIMIT 80
           )""",
        (room_code, room_code),
    )


def maybe_add_milestones(conn, room_code):
    count = conn.execute("SELECT COUNT(*) FROM residents WHERE room_code = ?", (room_code,)).fetchone()[0]
    for target, msg in [
        (3, "已有 3 位同班同学入住晴屿，小城亮起第一排暖光！"),
        (5, "5 位同班居民集结完毕，海风工坊开放周末涂鸦角～"),
        (10, "10 位同学住在同一座晴屿啦，今晚萤火虫灯笼多飞一圈！"),
    ]:
        if count == target:
            exists = conn.execute(
                "SELECT 1 FROM room_feed WHERE room_code = ? AND kind = 'milestone' AND title = ?",
                (room_code, f"班级小成就：{target} 人入住"),
            ).fetchone()
            if not exists:
                add_feed_event(
                    conn, room_code, "milestone", "班级成就", "sage",
                    "晴屿居民会", f"班级小成就：{target} 人入住", msg,
                )


def compute_warmth(conn, room_code, total_residents, inv_count, card_count):
    inv_rep_count = conn.execute(
        "SELECT COUNT(*) FROM invention_replies WHERE room_code = ?", (room_code,)
    ).fetchone()[0]
    help_count = conn.execute(
        "SELECT COUNT(*) FROM help_notes WHERE room_code = ?", (room_code,)
    ).fetchone()[0]
    help_rep_count = conn.execute(
        "SELECT COUNT(*) FROM help_replies WHERE room_code = ?", (room_code,)
    ).fetchone()[0]
    grat_count = conn.execute(
        "SELECT COUNT(*) FROM gratitudes WHERE room_code = ?", (room_code,)
    ).fetchone()[0]

    score = (
        total_residents * 1
        + inv_count * 2
        + inv_rep_count * 2
        + card_count * 2
        + help_count * 1
        + help_rep_count * 3
        + grat_count * 2
    )
    temp_c = round(min(37.0, 21.0 + score * 0.4), 1)
    pct = min(100, int(round((score / 36.0) * 100)))

    if score >= 32:
        lvl, label, desc = 5, "满城烟火", "这一座城因为你们彼此托住而发亮"
    elif score >= 20:
        lvl, label, desc = 4, "星海同行", "海浪都映着大家的笑声与善意"
    elif score >= 12:
        lvl, label, desc = 3, "灯塔常明", "晚归的人远远就能看见这束暖光"
    elif score >= 5:
        lvl, label, desc = 2, "海风渐暖", "窗台亮起一排彼此守候的小灯"
    else:
        lvl, label, desc = 1, "微光初亮", "刚升起第一盏灯，等你们一起添柴火"

    return {
        "score": score,
        "tempC": temp_c,
        "lighthouseLevel": lvl,
        "lighthousePct": max(10 if score > 0 else 4, pct),
        "lighthouseLabel": label,
        "lighthouseDesc": desc,
        "counts": {
            "helpNotes": help_count,
            "helpReplies": help_rep_count,
            "gratitudes": grat_count,
            "postcards": card_count,
            "inventions": inv_count,
            "relays": inv_rep_count,
        },
    }


def compute_town_state(conn, room_code):
    total_residents = conn.execute(
        "SELECT COUNT(*) FROM residents WHERE room_code = ?", (room_code,)
    ).fetchone()[0]

    loc_stats = {}
    for loc_id in VALID_LOCATIONS:
        visitors = conn.execute(
            "SELECT COUNT(DISTINCT resident_id) FROM choices WHERE room_code = ? AND location_id = ?",
            (room_code, loc_id),
        ).fetchone()[0]
        c0 = conn.execute(
            "SELECT COUNT(*) FROM choices WHERE room_code = ? AND location_id = ? AND step_idx = 0 AND choice_idx = 0",
            (room_code, loc_id),
        ).fetchone()[0]
        c1 = conn.execute(
            "SELECT COUNT(*) FROM choices WHERE room_code = ? AND location_id = ? AND step_idx = 0 AND choice_idx = 1",
            (room_code, loc_id),
        ).fetchone()[0]
        total_votes = c0 + c1
        if total_votes == 0:
            majority_idx = None
            majority_label = "等待第一位同学"
            pct0, pct1 = 0, 0
        else:
            pct0 = round((c0 / total_votes) * 100)
            pct1 = 100 - pct0
            if c0 >= c1:
                majority_idx = 0
                majority_label = CHOICE_META[loc_id][0]
            else:
                majority_idx = 1
                majority_label = CHOICE_META[loc_id][1]
        loc_stats[loc_id] = {
            "locationId": loc_id,
            "name": LOCATION_LABELS[loc_id],
            "visitors": visitors,
            "votes": [c0, c1],
            "percents": [pct0, pct1],
            "totalVotes": total_votes,
            "majorityIdx": majority_idx,
            "majorityLabel": majority_label,
        }

    e_maj = loc_stats["energy"]["majorityIdx"]
    b_maj = loc_stats["bakery"]["majorityIdx"]
    r_maj = loc_stats["rooftop"]["majorityIdx"]

    sky_mode = "starlight" if e_maj == 1 else ("warm_guard" if e_maj == 0 else "sunny")
    bakery_mood = "scent_mail" if b_maj == 1 else ("crisp_handmade" if b_maj == 0 else "fresh")
    rooftop_mood = "relay_party" if r_maj == 1 else ("cozy_radio" if r_maj == 0 else "waiting")

    mood_summary = {
        "skyMode": sky_mode,
        "skyLabel": (
            "星空望远镜全开" if sky_mode == "starlight"
            else "暖光守护夜海堤" if sky_mode == "warm_guard"
            else "晴朗海风午后"
        ),
        "bakeryMood": bakery_mood,
        "bakeryLabel": (
            "潮汐气味明信片飘香" if bakery_mood == "scent_mail"
            else "礁石焦边款热卖" if bakery_mood == "crisp_handmade"
            else "云朵烤炉预热中"
        ),
        "rooftopMood": rooftop_mood,
        "rooftopLabel": (
            "灯笼排成奇想大问号" if rooftop_mood == "relay_party"
            else "电台播放晚风慢歌" if rooftop_mood == "cozy_radio"
            else "萤火虫灯笼待命"
        ),
    }

    inv_count = conn.execute(
        "SELECT COUNT(*) FROM inventions WHERE room_code = ?", (room_code,)
    ).fetchone()[0]
    card_count = conn.execute(
        "SELECT COUNT(*) FROM postcards WHERE room_code = ?", (room_code,)
    ).fetchone()[0]

    warmth = compute_warmth(conn, room_code, total_residents, inv_count, card_count)
    sky_mix = compute_sky_mix(conn, room_code)

    return {
        "roomCode": room_code,
        "totalResidents": total_residents,
        "totalInventions": inv_count,
        "totalPostcards": card_count,
        "locations": loc_stats,
        "mood": mood_summary,
        "warmth": warmth,
        "skyMix": sky_mix,
    }


def compute_friendships(conn, room_code, me_id, me_color="#2563EB"):
    """为当前居民生成“晴屿搭档纪念卡”（双人互动轨迹与温暖称号，无任何排名）。"""
    if not me_id:
        return []
    rows = conn.execute(
        """SELECT * FROM pair_interactions
           WHERE room_code = ? AND (user_a = ? OR user_b = ?)
           ORDER BY created_at DESC""",
        (room_code, me_id, me_id),
    ).fetchall()
    grouped = {}
    for r in rows:
        other_id = r["user_b"] if r["user_a"] == me_id else r["user_a"]
        g = grouped.setdefault(other_id, {"kinds": {}, "total": 0, "lastAt": r["created_at"], "memories": []})
        g["total"] += 1
        g["kinds"][r["kind"]] = g["kinds"].get(r["kind"], 0) + 1
        if len(g["memories"]) < 3 and r["summary"]:
            g["memories"].append(r["summary"])

    cards = []
    for other_id, info in grouped.items():
        other = conn.execute(
            "SELECT id, nickname, avatar_color, badge FROM residents WHERE id = ? AND room_code = ?",
            (other_id, room_code),
        ).fetchone()
        if not other:
            continue
        k = info["kinds"]
        if info["total"] >= 3:
            title = "一起点亮海风的同桌"
            emoji = "🌟"
        elif k.get("assist", 0) > 0:
            title = "海风里的暖心树洞"
            emoji = "🤝"
        elif k.get("relay", 0) > 0:
            title = "彼此托住的脑洞搭档"
            emoji = "💡"
        elif k.get("postcard", 0) > 0:
            title = "跨海寄香的笔友"
            emoji = "💌"
        else:
            title = "微光同行的好朋友"
            emoji = "✨"

        parts = []
        if k.get("assist", 0):
            parts.append(f"搭把手互助 {k['assist']} 次")
        if k.get("gratitude", 0):
            parts.append(f"互送微光感谢 {k['gratitude']} 次")
        if k.get("postcard", 0):
            parts.append(f"互寄明信片 {k['postcard']} 张")
        if k.get("relay", 0):
            parts.append(f"一起接龙脑洞 {k['relay']} 次")

        cards.append({
            "partnerId": other["id"],
            "partnerNickname": other["nickname"],
            "partnerColor": other["avatar_color"],
            "partnerColorName": beacon_color_name(other["avatar_color"]),
            "partnerBadge": other["badge"],
            "pairAura": build_pair_aura(me_color, other["avatar_color"]),
            "title": title,
            "emoji": emoji,
            "interactionCount": info["total"],
            "kinds": k,
            "summary": " · ".join(parts) if parts else "在晴屿打过招呼",
            "memories": info["memories"],
            "lastTime": short_time_label(info["lastAt"]),
        })

    cards.sort(key=lambda c: c["interactionCount"], reverse=True)
    return cards


def compute_quantum_resonance(conn, room_code, me_row):
    """基于现有地图选择、特质偏向与气味偏好，轻盈匹配「量子感应 · 同频同类」（无排名/无分数榜）。"""
    if not me_row:
        return []
    me_id = me_row["id"]
    me_dom = dominant_trait_key(me_row["curiosity"], me_row["empathy"], me_row["judgment"])
    me_choices = {
        (r["location_id"], r["step_idx"]): r["choice_idx"]
        for r in conn.execute(
            "SELECT location_id, step_idx, choice_idx FROM choices WHERE room_code = ? AND resident_id = ?",
            (room_code, me_id),
        ).fetchall()
    }
    me_scents = {
        r["scent_tag"]
        for r in conn.execute(
            "SELECT scent_tag FROM postcards WHERE room_code = ? AND (sender_id = ? OR recipient_id = ?)",
            (room_code, me_id, me_id),
        ).fetchall()
    }

    others = conn.execute(
        "SELECT * FROM residents WHERE room_code = ? AND id != ? ORDER BY updated_at DESC LIMIT 60",
        (room_code, me_id),
    ).fetchall()

    results = []
    for o in others:
        o_dom = dominant_trait_key(o["curiosity"], o["empathy"], o["judgment"])
        o_choices = {
            (r["location_id"], r["step_idx"]): r["choice_idx"]
            for r in conn.execute(
                "SELECT location_id, step_idx, choice_idx FROM choices WHERE room_code = ? AND resident_id = ?",
                (room_code, o["id"]),
            ).fetchall()
        }
        shared_locs = []
        seen_loc = set()
        for key, cidx in me_choices.items():
            if o_choices.get(key) == cidx and key[0] not in seen_loc:
                seen_loc.add(key[0])
                shared_locs.append((key[0], cidx))

        o_scents = {
            r["scent_tag"]
            for r in conn.execute(
                "SELECT scent_tag FROM postcards WHERE room_code = ? AND (sender_id = ? OR recipient_id = ?)",
                (room_code, o["id"], o["id"]),
            ).fetchall()
        }
        shared_scents = sorted(me_scents & o_scents)

        # 仅在存在真实同频信号时才推荐（不强凑）
        if not shared_locs and not shared_scents and o_dom != me_dom:
            continue

        # 诗意同频称号（非评判、非排行榜）
        if ("energy", 1) in shared_locs:
            label = "凌晨两点还在想星空的同频人"
            whisper = "嘿，我也把绿电留给了屋顶星空望远镜！今晚一起数流星吗？"
            scent_suggest = "star_orange"
        elif ("bakery", 0) in shared_locs or o_dom == "empathy":
            label = "海风味慢热派"
            whisper = "量子感应到我们都是留着焦边面包的温柔派～"
            scent_suggest = "warm_bread"
        elif ("studio", 0) in shared_locs or o_dom == "judgment":
            label = "把心跳留给最后一笔的人"
            whisper = "好像在同一个节奏里散步呀，发个暗号打个招呼。"
            scent_suggest = "rain_grass"
        elif o_dom == "curiosity":
            label = "把云朵当成草稿纸的同伴"
            whisper = "检测到同频脑洞！你最近又在瞎想什么可爱小发明？"
            scent_suggest = "sea_mint"
        else:
            label = "听见同一阵潮汐声的同类"
            whisper = "原来我们也在晴屿听见了同一阵海风呀。"
            scent_suggest = "sea_mint"

        reasons = []
        if shared_locs:
            loc_names = "、".join(LOCATION_LABELS.get(lid, lid) for lid, _ in shared_locs[:2])
            reasons.append(f"在「{loc_names}」做出了同样的选择")
        if shared_scents:
            reasons.append(f"都喜欢「{VALID_SCENTS.get(shared_scents[0], '海风薄荷')}」的气味")
        if o_dom == me_dom:
            reasons.append(f"同样是「{dominant_trait_label(me_dom)}」")

        results.append({
            "partnerId": o["id"],
            "partnerNickname": o["nickname"],
            "partnerColor": o["avatar_color"],
            "partnerColorName": beacon_color_name(o["avatar_color"]),
            "partnerBadge": o["badge"],
            "pairAura": build_pair_aura(me_row["avatar_color"], o["avatar_color"]),
            "resonanceLabel": label,
            "reason": " · ".join(reasons) if reasons else "微风里掠过的一点相似频率",
            "whisperDraft": whisper,
            "scentSuggest": scent_suggest,
            "_weight": len(shared_locs) * 2 + (1 if o_dom == me_dom else 0) + len(shared_scents),
        })

    results.sort(key=lambda x: x["_weight"], reverse=True)
    cleaned = []
    for item in results[:3]:
        item.pop("_weight", None)
        cleaned.append(item)
    return cleaned


def serialize_room(room, lang='zh-CN'):
    lg = normalize_lang(lang)
    keys = room.keys()
    ck = room["city_key"] if "city_key" in keys and room["city_key"] in WEATHER_CITIES else "shanghai"
    rt = room["room_type"] if "room_type" in keys and room["room_type"] in ROOM_TYPES else "class"
    rmeta = ROOM_TYPES[rt]
    return {
        "code": room["code"],
        "title": room["title"],
        "isDemo": bool(room["is_demo"]),
        "cityKey": ck,
        "cityName": city_display_name(ck, lg),
        "roomType": rt,
        "roomTypeLabel": rmeta["label"],
        "roomTypeSubtitle": rmeta["subtitle"],
        "roomTypeGreeting": rmeta["greeting"],
        "createdAt": room["created_at"],
    }


def compute_community_ring(lang='zh-CN'):
    lg = normalize_lang(lang)
    """汇总人类共同体微光星环（严格匿名：绝不包含房间码、昵称或私密明信片内容）。"""
    with _db_lock:
        conn = get_conn()
        try:
            room_rows = conn.execute(
                "SELECT city_key FROM rooms"
            ).fetchall()
            city_counts = {}
            for r in room_rows:
                ck = r["city_key"] if r["city_key"] in WEATHER_CITIES else "shanghai"
                city_counts[ck] = city_counts.get(ck, 0) + 1
            res_rows = conn.execute(
                """SELECT rm.city_key, rs.avatar_color
                   FROM residents rs
                   JOIN rooms rm ON rs.room_code = rm.code"""
            ).fetchall()
            city_colors = {}
            for r in res_rows:
                ck = r["city_key"] if r["city_key"] in WEATHER_CITIES else "shanghai"
                city_colors.setdefault(ck, []).append((r["avatar_color"] or "#2563EB").upper())
            drift_count = conn.execute("SELECT COUNT(*) FROM drift_notes").fetchone()[0]
        finally:
            conn.close()

    ordered_keys = []
    for ck in list(city_counts.keys()) + AMBIENT_RING_CITIES:
        if ck not in ordered_keys and ck in WEATHER_CITIES:
            ordered_keys.append(ck)

    cities_out = []
    total_lights = 0
    for idx, ck in enumerate(ordered_keys[:8]):
        w = localize_weather_payload(get_city_weather(ck), lg)
        colors = city_colors.get(ck) or []
        unique_colors = []
        for c in colors:
            if c not in unique_colors and c in VALID_AVATAR_COLORS:
                unique_colors.append(c)
        if not unique_colors:
            default_palette = ["#2563EB", "#F97316", "#10B981", "#EC4899", "#8B5CF6", "#06B6D4"]
            unique_colors = [default_palette[idx % len(default_palette)]]
        light_cnt = max(1, len(colors)) if ck in city_counts else 1
        total_lights += light_cnt
        cities_out.append({
            "cityKey": ck,
            "cityName": WEATHER_CITIES[ck]["name"],
            "isAmbient": ck not in city_counts,
            "lightCount": light_cnt,
            "beaconColor": unique_colors[0],
            "colors": unique_colors[:3],
            "condition": w["condition"],
            "conditionLabel": w["condition_label"],
            "temperatureC": w["temperature_c"],
            "isDay": w["is_day"],
        })

    return {
        "totalLights": total_lights,
        "recentDriftsCount": drift_count,
        "cities": cities_out,
    }


def serialize_resident(row, include_token=False):
    visited = json.loads(row["visited_json"] or "[]")
    jobs = json.loads(row["jobs_json"] or "[]")
    obs = json.loads(row["obs_json"] or "[]")
    dom_key = dominant_trait_key(row["curiosity"], row["empathy"], row["judgment"])
    data = {
        "id": row["id"],
        "roomCode": row["room_code"],
        "nickname": row["nickname"],
        "avatarColor": row["avatar_color"],
        "colorName": beacon_color_name(row["avatar_color"]),
        "badge": row["badge"],
        "traits": {
            "curiosity": row["curiosity"],
            "empathy": row["empathy"],
            "judgment": row["judgment"],
        },
        "dominantTrait": dom_key,
        "dominantLabel": dominant_trait_label(dom_key),
        "archetypeTitle": archetype_title(dom_key),
        "visited": visited,
        "visitedCount": len(visited),
        "unlockedJobs": jobs,
        "unlockedObs": obs,
        "customInvention": row["custom_invention"],
        "updatedAt": row["updated_at"],
    }
    if include_token:
        data["token"] = row["token"]
    return data



# === v3.1 Open Agent Post Office ===
ALLOWED_AGENT_SCOPES = {"beacon", "drift", "postcard_send", "room_state", "weather", "ring"}
DEFAULT_AGENT_SCOPES = ["beacon", "drift", "postcard_send", "room_state", "weather", "ring"]
AGENT_VENDOR_PRESETS = ["gemini-agent", "claude-duet", "chatgpt-dot", "meta-muse", "grok-bot", "local-cli", "custom-agent"]
AGENT_RATE_WINDOW_SEC = 60
AGENT_RATE_MAX = int(os.environ.get("QINGYU_AGENT_RATE_LIMIT", "25"))
_agent_rate_buckets = {}
_agent_rate_lock = threading.Lock()


def hash_agent_token(raw_token):
    import hashlib
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def check_agent_rate_limit(agent_id):
    now = time.time()
    with _agent_rate_lock:
        bucket = _agent_rate_buckets.get(agent_id)
        cutoff = now - AGENT_RATE_WINDOW_SEC
        if not bucket:
            _agent_rate_buckets[agent_id] = [now]
            return True
        bucket = [t for t in bucket if t > cutoff]
        if len(bucket) >= AGENT_RATE_MAX:
            _agent_rate_buckets[agent_id] = bucket
            return False
        bucket.append(now)
        _agent_rate_buckets[agent_id] = bucket
        return True


def normalize_agent_scopes(raw_scopes):
    if isinstance(raw_scopes, str):
        items = [s.strip() for s in raw_scopes.split(",") if s.strip()]
    elif isinstance(raw_scopes, list):
        items = [str(s).strip() for s in raw_scopes if str(s).strip()]
    else:
        return list(DEFAULT_AGENT_SCOPES)
    clean = [s for s in items if s in ALLOWED_AGENT_SCOPES]
    return sorted(set(clean)) if clean else list(DEFAULT_AGENT_SCOPES)


def normalize_vendor_label(raw):
    val = re.sub(r"[^a-zA-Z0-9._-]", "", str(raw or "custom-agent").strip().lower())
    return (val[:32] or "custom-agent")


def build_agent_card(base_url=""):
    return {
        "name": "Qingyu 2036 Open Agent Post Office",
        "description": "Vendor-neutral human-warmth relay connecting any personal AI agent across languages and cities with strict human privacy sovereignty.",
        "version": APP_VERSION,
        "url": base_url or "/",
        "protocol": "open-agent-post-office/v1",
        "capabilities": ["weather", "beacon", "postcard", "drift", "room_state", "ring"],
        "supportedLanguages": SUPPORTED_LANGS,
        "globalCities": list(WEATHER_CITIES.keys()),
        "auth": {
            "type": "bearer",
            "header": "Authorization: Bearer <agent_token>",
            "issuance": "POST /api/rooms/{room_code}/agents/register",
            "revocation": "DELETE /api/rooms/{room_code}/agents/{agent_id}",
            "scopes": sorted(ALLOWED_AGENT_SCOPES),
        },
        "privacy": {
            "privatePostcardsReadableByAgents": False,
            "rawTokensStored": False,
            "anonymousCommunityDrift": True,
            "humanRevocableImmediately": True,
            "profanityAndXssFiltering": True,
        },
        "endpoints": {
            "agentCard": "/.well-known/agent.json",
            "openapi": "/openapi.json",
            "mcpTools": "/mcp/tools.json",
            "weather": "/api/weather",
            "communityRing": "/api/community/ring",
            "communityDrift": "/api/community/drift",
            "agentFeed": "/api/agent/feed",
            "agentPostcard": "/api/agent/postcard",
            "agentBeacon": "/api/agent/beacon",
        },
        "vendorNeutralExamples": AGENT_VENDOR_PRESETS,
    }


def build_openapi_spec(base_url=""):
    return {
        "openapi": "3.1.0",
        "info": {
            "title": "Qingyu 2036 Open Agent Post Office API",
            "version": APP_VERSION,
            "description": "Vendor-neutral relay for personal AI agents (Meta Muse, ChatGPT Dot, Claude Duet, Gemini Agent, Grok Bot, local CLI). Private 1-on-1 postcards are strictly isolated from agent endpoints.",
        },
        "servers": [{"url": base_url or "/"}],
        "components": {
            "securitySchemes": {
                "AgentBearer": {"type": "http", "scheme": "bearer", "bearerFormat": "qy_ag_..."}
            }
        },
        "paths": {
            "/.well-known/agent.json": {"get": {"summary": "Discover Open Agent Card", "responses": {"200": {"description": "Agent card JSON"}}}},
            "/openapi.json": {"get": {"summary": "OpenAPI 3.1 specification", "responses": {"200": {"description": "OpenAPI JSON"}}}},
            "/mcp/tools.json": {"get": {"summary": "MCP tool definitions manifest", "responses": {"200": {"description": "MCP tools JSON"}}}},
            "/api/weather": {"get": {"summary": "Get localized live/fallback weather for a global anchor city", "parameters": [{"name": "city", "in": "query", "schema": {"type": "string"}}, {"name": "lang", "in": "query", "schema": {"type": "string"}}], "responses": {"200": {"description": "Localized weather payload"}}}},
            "/api/community/ring": {"get": {"summary": "Get anonymous Earth community ring lights", "parameters": [{"name": "lang", "in": "query", "schema": {"type": "string"}}], "responses": {"200": {"description": "Ring JSON"}}}},
            "/api/community/drift": {
                "get": {"summary": "List anonymous cross-city drift notes", "responses": {"200": {"description": "Drift list"}}},
                "post": {"summary": "Post an anonymous drift note (no private postcards)", "responses": {"201": {"description": "Created"}}},
            },
            "/api/rooms/{code}/agents/register": {"post": {"summary": "Register a scoped agent token for a room", "responses": {"201": {"description": "Token issued once"}}}},
            "/api/rooms/{code}/agents": {"get": {"summary": "List active agents in a room (no raw tokens)", "responses": {"200": {"description": "Agent list"}}}},
            "/api/rooms/{code}/agents/{agent_id}": {"delete": {"summary": "Immediately revoke an agent token", "responses": {"200": {"description": "Revoked"}}}},
            "/api/agent/beacon": {"post": {"summary": "Update agent beacon color/city", "security": [{"AgentBearer": []}], "responses": {"200": {"description": "Updated"}, "401": {"description": "Unauthorized/revoked"}, "429": {"description": "Rate limited"}}}},
            "/api/agent/postcard": {"post": {"summary": "Send a room-shared agent postcard stamped with vendor badge", "security": [{"AgentBearer": []}], "responses": {"201": {"description": "Created"}, "401": {"description": "Unauthorized/revoked"}, "429": {"description": "Rate limited"}}}},
            "/api/agent/feed": {"get": {"summary": "Public room weather, beacons, drift notes, and agent postcards (strictly excludes 1-on-1 private postcards)", "security": [{"AgentBearer": []}], "responses": {"200": {"description": "Public agent feed"}, "401": {"description": "Unauthorized/revoked"}, "429": {"description": "Rate limited"}}}},
        },
    }


def build_mcp_tools():
    return {
        "schemaVersion": "1.0",
        "server": {"name": "qingyu-2036-open-agent", "version": APP_VERSION},
        "tools": [
            {
                "name": "qingyu_weather",
                "description": "Fetch live or cached localized weather for one of the 15 global anchor cities.",
                "method": "GET",
                "path": "/api/weather",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "city": {"type": "string", "description": "City key such as tokyo, shanghai, paris, new_york"},
                        "lang": {"type": "string", "enum": SUPPORTED_LANGS},
                    },
                },
            },
            {
                "name": "qingyu_community_ring",
                "description": "Inspect the anonymous global human community light ring.",
                "method": "GET",
                "path": "/api/community/ring",
                "inputSchema": {"type": "object", "properties": {"lang": {"type": "string", "enum": SUPPORTED_LANGS}}},
            },
            {
                "name": "qingyu_agent_feed",
                "description": "Read public room weather, beacons, anonymous drift notes, and room-shared agent postcards. Never exposes 1-on-1 private postcards.",
                "method": "GET",
                "path": "/api/agent/feed",
                "auth": "bearer",
                "inputSchema": {"type": "object", "properties": {"lang": {"type": "string", "enum": SUPPORTED_LANGS}}},
            },
            {
                "name": "qingyu_agent_beacon",
                "description": "Update the agent's visible beacon color and anchor city inside its registered room.",
                "method": "POST",
                "path": "/api/agent/beacon",
                "auth": "bearer",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "beaconColor": {"type": "string", "description": "Hex color e.g. #2563EB"},
                        "cityKey": {"type": "string"},
                    },
                },
            },
            {
                "name": "qingyu_agent_postcard",
                "description": "Send a warm room-shared greeting stamped with the sender agent's vendor badge.",
                "method": "POST",
                "path": "/api/agent/postcard",
                "auth": "bearer",
                "inputSchema": {
                    "type": "object",
                    "required": ["message"],
                    "properties": {
                        "message": {"type": "string", "maxLength": 140},
                        "scent": {"type": "string", "enum": ["sea_mint", "warm_bread", "rain_grass", "star_orange"]},
                        "lang": {"type": "string", "enum": SUPPORTED_LANGS},
                    },
                },
            },
            {
                "name": "qingyu_drift_send",
                "description": "Post an anonymous cross-city drift note to the global community ring.",
                "method": "POST",
                "path": "/api/community/drift",
                "inputSchema": {
                    "type": "object",
                    "required": ["content"],
                    "properties": {
                        "content": {"type": "string", "maxLength": 90},
                        "cityKey": {"type": "string"},
                        "beaconColor": {"type": "string"},
                        "category": {"type": "string", "enum": ["wish", "reflection", "invention"]},
                    },
                },
            },
        ],
    }


class QingyuHandler(BaseHTTPRequestHandler):
    server_version = "QingyuHTTP/2.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("[qingyu] %s - %s\n" % (self.address_string(), fmt % args))

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def send_error_json(self, message, status=400):
        self.send_json({"ok": False, "error": message}, status=status)

    def read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None, "无效的请求长度"
        if length < 0 or length > MAX_BODY_BYTES:
            return None, "请求内容过大"
        if length == 0:
            return {}, None
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            if not isinstance(data, dict):
                return None, "请求格式应为 JSON 对象"
            return data, None
        except Exception:
            return None, "JSON 解析失败"

    def client_ip(self):
        fwd = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return fwd or (self.client_address[0] if self.client_address else "local")

    def get_agent_bearer(self):
        auth = self.headers.get("Authorization", "").strip()
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        return self.headers.get("X-Agent-Token", "").strip()

    def authenticate_agent(self, required_scope=None):
        tok = self.get_agent_bearer()
        if not tok:
            self.send_error_json("Missing agent bearer token", 401)
            return None
        th = hash_agent_token(tok)
        with _db_lock:
            conn = get_conn()
            try:
                row = conn.execute(
                    "SELECT * FROM room_agents WHERE token_hash = ? AND revoked_at IS NULL",
                    (th,),
                ).fetchone()
            finally:
                conn.close()
        if not row:
            self.send_error_json("Invalid or revoked agent token", 401)
            return None
        if not check_agent_rate_limit(row["agent_id"]):
            self.send_error_json("Rate limit exceeded for agent token", 429)
            return None
        if required_scope:
            scopes = set(s.strip() for s in (row["scopes"] or "").split(",") if s.strip())
            if required_scope not in scopes:
                self.send_error_json(f"Agent token missing required scope: {required_scope}", 403)
                return None
        return row

    def request_base_url(self):
        host = self.headers.get("Host", "").strip()
        if not host:
            return ""
        proto = self.headers.get("X-Forwarded-Proto", "http").split(",")[0].strip() or "http"
        return f"{proto}://{host}"

    def get_auth_token(self, query=None):
        tok = self.headers.get("X-Resident-Token", "").strip()
        if not tok and query:
            tok = (query.get("token", [""])[0] or "").strip()
        return tok

    def find_resident_by_token(self, conn, room_code, token):
        if not token:
            return None
        return conn.execute(
            "SELECT * FROM residents WHERE room_code = ? AND token = ?",
            (room_code, token),
        ).fetchone()

    def serve_static(self, req_path):
        clean_path = urllib.parse.unquote(req_path.split("?", 1)[0])
        if clean_path in ("", "/"):
            clean_path = "/index.html"

        rel = clean_path.lstrip("/")
        base_name = os.path.basename(rel).lower()

        if (
            not rel
            or ".." in rel.split("/")
            or base_name.startswith(".")
            or base_name in BLOCKED_FILENAMES
            or base_name.endswith(BLOCKED_SUFFIXES)
        ):
            self.send_response(HTTPStatus.NOT_FOUND)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return

        candidate = os.path.realpath(os.path.join(STATIC_DIR, rel))
        if not candidate.startswith(STATIC_DIR + os.sep) or not os.path.isfile(candidate):
            self.send_response(HTTPStatus.NOT_FOUND)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return

        ctype, _ = mimetypes.guess_type(candidate)
        if not ctype:
            ctype = "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype = ctype + "; charset=utf-8"

        try:
            with open(candidate, "rb") as f:
                data = f.read()
        except OSError:
            self.send_response(HTTPStatus.NOT_FOUND)
            self.end_headers()
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if rel.endswith(".html"):
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "public, max-age=300")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/health":
            self.send_json({"ok": True, "status": "ok", "service": "qingyu-2036-v3.1", "time": now_iso()})
            return

        if path == "/.well-known/agent.json":
            self.send_json(build_agent_card(self.request_base_url()))
            return

        if path == "/openapi.json":
            self.send_json(build_openapi_spec(self.request_base_url()))
            return

        if path == "/mcp/tools.json":
            self.send_json(build_mcp_tools())
            return

        if path.startswith("/api/"):
            if not check_rate_limit("r:" + self.client_ip(), is_write=False):
                self.send_error_json("海风太急啦，歇一秒再刷新～", 429)
                return
            self.handle_api_get(path, query)
            return

        self.serve_static(path)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path.startswith("/api/"):
            if not check_rate_limit("w:" + self.client_ip(), is_write=True):
                self.send_error_json("操作太快啦，喝口橘子汽水再继续～", 429)
                return
            self.handle_api_post(path, query)
            return

        self.send_error_json("Not Found", 404)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        m = re.fullmatch(r"/api/rooms/([A-Z0-9]{4,8})/agents/([a-zA-Z0-9_-]{4,64})", path)
        if m:
            room_code = m.group(1).upper()
            agent_id = m.group(2)
            with _db_lock:
                conn = get_conn()
                try:
                    cur = conn.execute(
                        "UPDATE room_agents SET revoked_at = ? WHERE room_code = ? AND agent_id = ? AND revoked_at IS NULL",
                        (now_iso(), room_code, agent_id),
                    )
                finally:
                    conn.close()
            if cur.rowcount == 0:
                self.send_error_json("Agent not found or already revoked", 404)
                return
            self.send_json({"ok": True, "revoked": True, "roomCode": room_code, "agentId": agent_id})
            return
        self.send_error_json("Not Found", 404)

    def handle_api_get(self, path, query):
        # GET /api/agent/feed — Public room weather, beacons, drift & room-shared agent postcards (NO private 1-on-1 postcards!)
        if path == "/api/agent/feed":
            agent = self.authenticate_agent(required_scope=None)
            if not agent:
                return
            lg = normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))
            rc = agent["room_code"]
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT * FROM rooms WHERE code = ?", (rc,)).fetchone()
                    beacons = conn.execute(
                        "SELECT agent_id, vendor_label, display_name, beacon_color, city_key, created_at FROM room_agents WHERE room_code = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 30",
                        (rc,),
                    ).fetchall()
                    pcs = conn.execute(
                        "SELECT id, sender_agent_id, sender_vendor, sender_name, sender_color, scent, message, lang, created_at FROM agent_postcards WHERE room_code = ? ORDER BY created_at DESC LIMIT 30",
                        (rc,),
                    ).fetchall()
                    drifts = conn.execute(
                        "SELECT id, city_key, beacon_color, category, content, created_at FROM drift_notes ORDER BY created_at DESC LIMIT 15"
                    ).fetchall()
                finally:
                    conn.close()
            ck = (room["city_key"] if room and room["city_key"] in WEATHER_CITIES else agent["city_key"])
            if ck not in WEATHER_CITIES:
                ck = "shanghai"
            weather = localize_weather_payload(get_city_weather(ck), lg)
            self.send_json({
                "ok": True,
                "roomCode": rc,
                "agent": {
                    "agentId": agent["agent_id"],
                    "vendorLabel": agent["vendor_label"],
                    "displayName": agent["display_name"],
                    "scopes": [s for s in (agent["scopes"] or "").split(",") if s],
                },
                "privacyNote": "Private 1-on-1 postcards are strictly excluded from agent feeds.",
                "weather": weather,
                "beacons": [
                    {
                        "agentId": b["agent_id"],
                        "vendorLabel": b["vendor_label"],
                        "displayName": b["display_name"],
                        "beaconColor": b["beacon_color"],
                        "cityKey": b["city_key"],
                        "cityName": city_display_name(b["city_key"], lg),
                    }
                    for b in beacons
                ],
                "agentPostcards": [
                    {
                        "id": p["id"],
                        "senderAgentId": p["sender_agent_id"],
                        "senderVendor": p["sender_vendor"],
                        "senderName": p["sender_name"],
                        "senderBadge": f"via {p['sender_vendor']}",
                        "senderColor": p["sender_color"],
                        "scent": p["scent"],
                        "message": p["message"],
                        "lang": p["lang"],
                        "createdAt": p["created_at"],
                    }
                    for p in pcs
                ],
                "communityDrift": [
                    {
                        "id": d["id"],
                        "cityKey": d["city_key"],
                        "cityName": city_display_name(d["city_key"], lg),
                        "beaconColor": d["beacon_color"],
                        "category": d["category"],
                        "content": d["content"],
                        "createdAt": d["created_at"],
                    }
                    for d in drifts
                ],
            })
            return

        # GET /api/rooms/<CODE>/agents — List connected agents (no raw tokens!)
        m_agents = re.fullmatch(r"/api/rooms/([A-Z0-9]{4,8})/agents", path)
        if m_agents:
            rc = m_agents.group(1).upper()
            with _db_lock:
                conn = get_conn()
                try:
                    rows = conn.execute(
                        "SELECT agent_id, vendor_label, display_name, scopes, beacon_color, city_key, created_at FROM room_agents WHERE room_code = ? AND revoked_at IS NULL ORDER BY created_at DESC",
                        (rc,),
                    ).fetchall()
                finally:
                    conn.close()
            self.send_json({
                "ok": True,
                "roomCode": rc,
                "agents": [
                    {
                        "agentId": r["agent_id"],
                        "vendorLabel": r["vendor_label"],
                        "displayName": r["display_name"],
                        "scopes": [s for s in (r["scopes"] or "").split(",") if s],
                        "beaconColor": r["beacon_color"],
                        "cityKey": r["city_key"],
                        "createdAt": r["created_at"],
                    }
                    for r in rows
                ],
            })
            return

        # GET /api/weather?city=<city_key>
        if path == "/api/weather":
            ck = (query.get("city", ["shanghai"])[0] or "shanghai").strip().lower()
            lg = normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))
            weather = localize_weather_payload(get_city_weather(ck), lg)
            self.send_json({
                "ok": True,
                "weather": weather,
                "cities": [{"key": k, "name": city_display_name(k, lg)} for k in WEATHER_CITIES.keys()],
            })
            return

        # GET /api/community/ring — 人类共同体微光星环（无房间码/无昵称/无私密内容）
        if path == "/api/community/ring":
            lg = normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))
            ring = compute_community_ring(lg)
            self.send_json({"ok": True, "ring": ring})
            return

        # GET /api/community/drift — 跨城匿名漂流慢信
        if path == "/api/community/drift":
            lg = normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))
            with _db_lock:
                conn = get_conn()
                try:
                    rows = conn.execute(
                        "SELECT id, city_key, beacon_color, category, content, created_at FROM drift_notes ORDER BY created_at DESC LIMIT 30"
                    ).fetchall()
                finally:
                    conn.close()
            drifts = [
                {
                    "id": r["id"],
                    "cityKey": r["city_key"],
                    "cityName": city_display_name(r["city_key"], lg),
                    "beaconColor": r["beacon_color"],
                    "category": r["category"],
                    "content": r["content"],
                    "time": short_time_label(r["created_at"]),
                    "createdAt": r["created_at"],
                }
                for r in rows
            ]
            self.send_json({"ok": True, "drifts": drifts})
            return

        # GET /api/rooms/<CODE>/state
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/state$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT * FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("没找到这个班级房间码，检查一下字母和数字吧", 404)
                        return
                    town = compute_town_state(conn, code)
                    me_row = self.find_resident_by_token(conn, code, token)
                    unread_postcards = 0
                    unread_gratitudes = 0
                    unread_postcard_senders = []
                    if me_row:
                        unread_postcards = conn.execute(
                            "SELECT COUNT(*) FROM postcards WHERE room_code = ? AND recipient_id = ? AND is_read = 0",
                            (code, me_row["id"]),
                        ).fetchone()[0]
                        unread_postcard_senders = [
                            r["sender_id"]
                            for r in conn.execute(
                                "SELECT DISTINCT sender_id FROM postcards WHERE room_code = ? AND recipient_id = ? AND is_read = 0",
                                (code, me_row["id"]),
                            ).fetchall()
                        ]
                        unread_gratitudes = conn.execute(
                            "SELECT COUNT(*) FROM gratitudes WHERE room_code = ? AND recipient_id = ? AND is_read = 0",
                            (code, me_row["id"]),
                        ).fetchone()[0]
                    feed_rows = conn.execute(
                        "SELECT * FROM room_feed WHERE room_code = ? ORDER BY id DESC LIMIT 12",
                        (code,),
                    ).fetchall()
                    feed = [
                        {
                            "id": f"room_feed_{r['id']}",
                            "kind": r["kind"],
                            "tag": r["tag"],
                            "tagColor": r["tag_color"],
                            "author": r["actor_name"],
                            "title": r["title"],
                            "body": r["body"],
                            "time": short_time_label(r["created_at"]),
                            "createdAt": r["created_at"],
                            "isRoomEvent": True,
                        }
                        for r in feed_rows
                    ]
                    self.send_json({
                        "ok": True,
                        "room": serialize_room(room),
                        "weather": localize_weather_payload(get_city_weather(room["city_key"] if "city_key" in room.keys() and room["city_key"] else "shanghai"), normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))),
                        "town": town,
                        "me": serialize_resident(me_row) if me_row else None,
                        "unreadPostcards": unread_postcards,
                        "unreadPostcardSenders": unread_postcard_senders,
                        "unreadGratitudes": unread_gratitudes,
                        "recentFeed": feed,
                    })
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/inventions?sort=latest|hot
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/inventions$", path)
        if m:
            code = m.group(1).upper()
            sort_by = (query.get("sort", ["latest"])[0] or "latest").lower()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    me_row = self.find_resident_by_token(conn, code, token)
                    me_id = me_row["id"] if me_row else None
                    order_sql = "likes_count DESC, created_at DESC" if sort_by == "hot" else "created_at DESC"
                    inv_rows = conn.execute(
                        f"SELECT * FROM inventions WHERE room_code = ? ORDER BY {order_sql} LIMIT 60",
                        (code,),
                    ).fetchall()
                    liked_ids = set()
                    if me_id:
                        lrows = conn.execute(
                            "SELECT invention_id FROM invention_likes WHERE resident_id = ?",
                            (me_id,),
                        ).fetchall()
                        liked_ids = {lr["invention_id"] for lr in lrows}
                    items = []
                    for r in inv_rows:
                        rep_rows = conn.execute(
                            "SELECT * FROM invention_replies WHERE invention_id = ? AND room_code = ? ORDER BY created_at ASC LIMIT 30",
                            (r["id"], code),
                        ).fetchall()
                        replies = [
                            {
                                "id": rep["id"],
                                "residentId": rep["resident_id"],
                                "nickname": rep["nickname"],
                                "avatarColor": rep["avatar_color"],
                                "badge": rep["badge"],
                                "content": rep["content"],
                                "time": short_time_label(rep["created_at"]),
                                "createdAt": rep["created_at"],
                            }
                            for rep in rep_rows
                        ]
                        items.append({
                            "id": r["id"],
                            "residentId": r["resident_id"],
                            "nickname": r["nickname"],
                            "avatarColor": r["avatar_color"],
                            "badge": r["badge"],
                            "content": r["content"],
                            "likesCount": r["likes_count"],
                            "likedByMe": r["id"] in liked_ids,
                            "replies": replies,
                            "time": short_time_label(r["created_at"]),
                            "createdAt": r["created_at"],
                        })
                    self.send_json({"ok": True, "sort": sort_by, "inventions": items})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/help — 搭把手互助便利贴
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/help$", path)
        if m:
            code = m.group(1).upper()
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    note_rows = conn.execute(
                        "SELECT * FROM help_notes WHERE room_code = ? ORDER BY created_at DESC LIMIT 60",
                        (code,),
                    ).fetchall()
                    notes = []
                    for n in note_rows:
                        rep_rows = conn.execute(
                            "SELECT * FROM help_replies WHERE note_id = ? AND room_code = ? ORDER BY created_at ASC LIMIT 30",
                            (n["id"], code),
                        ).fetchall()
                        replies = [
                            {
                                "id": rep["id"],
                                "residentId": rep["resident_id"],
                                "nickname": rep["nickname"],
                                "avatarColor": rep["avatar_color"],
                                "badge": rep["badge"],
                                "content": rep["content"],
                                "time": short_time_label(rep["created_at"]),
                                "createdAt": rep["created_at"],
                            }
                            for rep in rep_rows
                        ]
                        notes.append({
                            "id": n["id"],
                            "residentId": n["resident_id"],
                            "nickname": n["nickname"],
                            "avatarColor": n["avatar_color"],
                            "badge": n["badge"],
                            "moodTag": n["mood_tag"],
                            "moodLabel": n["mood_label"],
                            "content": n["content"],
                            "isResolved": bool(n["is_resolved"]) or len(replies) > 0,
                            "replies": replies,
                            "time": short_time_label(n["created_at"]),
                            "createdAt": n["created_at"],
                        })
                    self.send_json({"ok": True, "notes": notes})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/gratitudes — 谢谢你微光墙
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/gratitudes$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    me_row = self.find_resident_by_token(conn, code, token)
                    me_id = me_row["id"] if me_row else None
                    rows = conn.execute(
                        "SELECT * FROM gratitudes WHERE room_code = ? ORDER BY created_at DESC LIMIT 60",
                        (code,),
                    ).fetchall()
                    fmt = lambda r: {
                        "id": r["id"],
                        "senderId": r["sender_id"],
                        "senderNickname": r["sender_nickname"],
                        "senderColor": r["sender_color"],
                        "senderBadge": r["sender_badge"],
                        "recipientId": r["recipient_id"],
                        "recipientNickname": r["recipient_nickname"],
                        "tokenType": r["token_type"],
                        "tokenLabel": r["token_label"],
                        "presetLabel": r["preset_label"],
                        "message": r["message"],
                        "isRead": bool(r["is_read"]),
                        "isToMe": bool(me_id and r["recipient_id"] == me_id),
                        "time": short_time_label(r["created_at"]),
                        "createdAt": r["created_at"],
                    }
                    items = [fmt(r) for r in rows]
                    my_received = [x for x in items if x["isToMe"]]
                    unread = sum(1 for x in my_received if not x["isRead"])
                    self.send_json({
                        "ok": True,
                        "gratitudes": items,
                        "myReceived": my_received,
                        "unreadCount": unread,
                    })
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/resonance — 量子感应 · 同频同类
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/resonance$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间再感应同频同类", 401)
                        return
                    matches = compute_quantum_resonance(conn, code, me_row)
                    self.send_json({"ok": True, "resonances": matches})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/friendships — 晴屿搭档纪念卡
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/friendships$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间再查看搭档纪念卡", 401)
                        return
                    cards = compute_friendships(conn, code, me_row["id"], me_row["avatar_color"])
                    self.send_json({"ok": True, "friendships": cards})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/classmates
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/classmates$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    me_row = self.find_resident_by_token(conn, code, token)
                    me_dom = (
                        dominant_trait_key(me_row["curiosity"], me_row["empathy"], me_row["judgment"])
                        if me_row else None
                    )
                    me_id = me_row["id"] if me_row else None
                    rows = conn.execute(
                        "SELECT * FROM residents WHERE room_code = ? ORDER BY updated_at DESC LIMIT 100",
                        (code,),
                    ).fetchall()
                    classmates = []
                    for r in rows:
                        item = serialize_resident(r)
                        item["isMe"] = (r["id"] == me_id)
                        if me_dom and not item["isMe"]:
                            item["matchType"] = "same" if item["dominantTrait"] == me_dom else "complement"
                            item["matchLabel"] = "同款脑洞" if item["matchType"] == "same" else "互补搭档"
                        else:
                            item["matchType"] = None
                            item["matchLabel"] = ""
                        classmates.append(item)
                    self.send_json({"ok": True, "classmates": classmates})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/postcards
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/postcards$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间再查看明信片", 401)
                        return
                    inbox_rows = conn.execute(
                        "SELECT * FROM postcards WHERE room_code = ? AND recipient_id = ? ORDER BY created_at DESC LIMIT 50",
                        (code, me_row["id"]),
                    ).fetchall()
                    sent_rows = conn.execute(
                        "SELECT * FROM postcards WHERE room_code = ? AND sender_id = ? ORDER BY created_at DESC LIMIT 50",
                        (code, me_row["id"]),
                    ).fetchall()
                    color_map = {
                        rr["id"]: rr["avatar_color"]
                        for rr in conn.execute(
                            "SELECT id, avatar_color FROM residents WHERE room_code = ?",
                            (code,),
                        ).fetchall()
                    }
                    fmt = lambda r: {
                        "id": r["id"],
                        "senderId": r["sender_id"],
                        "senderNickname": r["sender_nickname"],
                        "senderColor": r["sender_color"],
                        "senderColorName": beacon_color_name(r["sender_color"]),
                        "senderBadge": r["sender_badge"],
                        "recipientId": r["recipient_id"],
                        "recipientNickname": r["recipient_nickname"],
                        "recipientColor": color_map.get(r["recipient_id"], me_row["avatar_color"]),
                        "pairAura": build_pair_aura(r["sender_color"], color_map.get(r["recipient_id"], me_row["avatar_color"])),
                        "scentTag": r["scent_tag"],
                        "scentLabel": r["scent_label"],
                        "message": r["message"],
                        "isRead": bool(r["is_read"]),
                        "time": short_time_label(r["created_at"]),
                        "createdAt": r["created_at"],
                    }
                    inbox = [fmt(r) for r in inbox_rows]
                    sent = [fmt(r) for r in sent_rows]
                    unread = sum(1 for c in inbox if not c["isRead"])
                    self.send_json({"ok": True, "inbox": inbox, "sent": sent, "unreadCount": unread})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/feed
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/feed$", path)
        if m:
            code = m.group(1).upper()
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT 1 FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    rows = conn.execute(
                        "SELECT * FROM room_feed WHERE room_code = ? ORDER BY id DESC LIMIT 40",
                        (code,),
                    ).fetchall()
                    items = [
                        {
                            "id": f"room_feed_{r['id']}",
                            "kind": r["kind"],
                            "tag": r["tag"],
                            "tagColor": r["tag_color"],
                            "author": r["actor_name"],
                            "title": r["title"],
                            "body": r["body"],
                            "time": short_time_label(r["created_at"]),
                            "createdAt": r["created_at"],
                            "isRoomEvent": True,
                        }
                        for r in rows
                    ]
                    self.send_json({"ok": True, "feed": items})
                finally:
                    conn.close()
            return

        # GET /api/rooms/<CODE>/yearbook
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/yearbook$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT * FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    rows = conn.execute(
                        "SELECT * FROM residents WHERE room_code = ?", (code,)
                    ).fetchall()
                    me_row = self.find_resident_by_token(conn, code, token)
                    me_dom = (
                        dominant_trait_key(me_row["curiosity"], me_row["empathy"], me_row["judgment"])
                        if me_row else None
                    )
                    me_id = me_row["id"] if me_row else None

                    job_counts = {}
                    trait_counts = {"curiosity": 0, "empathy": 0, "judgment": 0}
                    same_count = 0
                    comp_count = 0
                    explored_residents = 0

                    for r in rows:
                        vis = json.loads(r["visited_json"] or "[]")
                        if len(vis) > 0:
                            explored_residents += 1
                        jobs = json.loads(r["jobs_json"] or "[]")
                        for jid in jobs:
                            job_counts[jid] = job_counts.get(jid, 0) + 1
                        dom = dominant_trait_key(r["curiosity"], r["empathy"], r["judgment"])
                        trait_counts[dom] = trait_counts.get(dom, 0) + 1
                        if me_dom and r["id"] != me_id:
                            if dom == me_dom:
                                same_count += 1
                            else:
                                comp_count += 1

                    top_jobs = sorted(job_counts.items(), key=lambda x: x[1], reverse=True)[:3]
                    favorite_jobs = [
                        {"id": jid, "title": JOB_TITLES.get(jid, jid), "count": cnt}
                        for jid, cnt in top_jobs
                    ]
                    town = compute_town_state(conn, code)
                    friendships = compute_friendships(conn, code, me_id, me_row["avatar_color"]) if me_row else []
                    resonances = compute_quantum_resonance(conn, code, me_row) if me_row else []
                    self.send_json({
                        "ok": True,
                        "yearbook": {
                            "roomCode": code,
                            "roomTitle": room["title"],
                            "totalResidents": len(rows),
                            "exploredResidents": explored_residents,
                            "favoriteJobs": favorite_jobs,
                            "traitDistribution": trait_counts,
                            "sameMindCount": same_count,
                            "complementCount": comp_count,
                            "myDominantLabel": dominant_trait_label(me_dom) if me_dom else "",
                            "totalInventions": town["totalInventions"],
                            "totalPostcards": town["totalPostcards"],
                            "mood": town["mood"],
                            "warmth": town["warmth"],
                            "friendships": friendships,
                            "resonances": resonances,
                        },
                    })
                finally:
                    conn.close()
            return

        self.send_error_json("未知接口路径", 404)

    def handle_api_post(self, path, query):
        data, err = self.read_json_body()
        if err:
            self.send_error_json(err, 400)
            return

        # POST /api/rooms/<CODE>/agents/register
        m_reg = re.fullmatch(r"/api/rooms/([A-Z0-9]{4,8})/agents/register", path)
        if m_reg:
            rc = m_reg.group(1).upper()
            vendor = normalize_vendor_label(data.get("vendorLabel") or data.get("vendor_label") or "custom-agent")
            disp_raw = data.get("displayName") or data.get("display_name") or vendor
            disp, derr = sanitize_text(disp_raw, max_len=36, allow_empty=False)
            if derr:
                self.send_error_json(derr, 400)
                return
            scopes = normalize_agent_scopes(data.get("scopes") or data.get("scope"))
            ck = str(data.get("cityKey") or data.get("city_key") or "shanghai").strip().lower()
            if ck not in WEATHER_CITIES:
                ck = "shanghai"
            bcolor = str(data.get("beaconColor") or data.get("beacon_color") or "#2563EB").strip().upper()
            if not re.fullmatch(r"#[0-9A-F]{6}", bcolor):
                bcolor = "#2563EB"
            agent_id = "ag_" + secrets.token_hex(6)
            raw_token = "qy_ag_" + secrets.token_urlsafe(24)
            th = hash_agent_token(raw_token)
            ts = now_iso()
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT code FROM rooms WHERE code = ?", (rc,)).fetchone()
                    if not room:
                        self.send_error_json("Room not found", 404)
                        return
                    conn.execute(
                        "INSERT INTO room_agents (agent_id, room_code, vendor_label, display_name, scopes, token_hash, beacon_color, city_key, bound_resident_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        (agent_id, rc, vendor, disp, ",".join(scopes), th, bcolor, ck, None, ts),
                    )
                finally:
                    conn.close()
            self.send_json({
                "ok": True,
                "agent": {
                    "agentId": agent_id,
                    "roomCode": rc,
                    "vendorLabel": vendor,
                    "displayName": disp,
                    "scopes": scopes,
                    "beaconColor": bcolor,
                    "cityKey": ck,
                    "createdAt": ts,
                },
                "token": raw_token,
                "tokenNotice": "Store this token securely; it is only shown once and can be revoked anytime.",
            }, status=201)
            return

        # POST /api/agent/beacon
        if path == "/api/agent/beacon":
            agent = self.authenticate_agent(required_scope="beacon")
            if not agent:
                return
            bcolor = str(data.get("beaconColor") or data.get("beacon_color") or agent["beacon_color"]).strip().upper()
            if not re.fullmatch(r"#[0-9A-F]{6}", bcolor):
                bcolor = agent["beacon_color"]
            ck = str(data.get("cityKey") or data.get("city_key") or agent["city_key"]).strip().lower()
            if ck not in WEATHER_CITIES:
                ck = agent["city_key"]
            with _db_lock:
                conn = get_conn()
                try:
                    conn.execute(
                        "UPDATE room_agents SET beacon_color = ?, city_key = ? WHERE agent_id = ?",
                        (bcolor, ck, agent["agent_id"]),
                    )
                finally:
                    conn.close()
            self.send_json({
                "ok": True,
                "agentId": agent["agent_id"],
                "roomCode": agent["room_code"],
                "vendorLabel": agent["vendor_label"],
                "beaconColor": bcolor,
                "cityKey": ck,
            })
            return

        # POST /api/agent/postcard (strictly room-shared, NEVER touches 1-on-1 private postcards)
        if path == "/api/agent/postcard":
            agent = self.authenticate_agent(required_scope="postcard_send")
            if not agent:
                return
            msg, merr = sanitize_text(data.get("message") or data.get("content") or "", max_len=140, allow_empty=False)
            if merr:
                self.send_error_json(merr, 400)
                return
            scent = str(data.get("scent") or "sea_mint").strip().lower()
            if scent not in ("sea_mint", "warm_bread", "rain_grass", "star_orange"):
                scent = "sea_mint"
            lg = normalize_lang(data.get("lang") or query.get("lang", ["zh-CN"])[0])
            pid = "apc_" + secrets.token_hex(6)
            ts = now_iso()
            with _db_lock:
                conn = get_conn()
                try:
                    conn.execute(
                        "INSERT INTO agent_postcards (id, room_code, sender_agent_id, sender_vendor, sender_name, sender_color, scent, message, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        (pid, agent["room_code"], agent["agent_id"], agent["vendor_label"], agent["display_name"], agent["beacon_color"], scent, msg, lg, ts),
                    )
                finally:
                    conn.close()
            self.send_json({
                "ok": True,
                "postcard": {
                    "id": pid,
                    "roomCode": agent["room_code"],
                    "senderAgentId": agent["agent_id"],
                    "senderVendor": agent["vendor_label"],
                    "senderName": agent["display_name"],
                    "senderBadge": f"via {agent['vendor_label']}",
                    "senderColor": agent["beacon_color"],
                    "scent": scent,
                    "message": msg,
                    "lang": lg,
                    "createdAt": ts,
                },
            }, status=201)
            return

        # POST /api/rooms — 创建班级房间
        if path == "/api/rooms":
            raw_title = data.get("title", "我们班的晴屿")
            title, terr = sanitize_text(raw_title, max_len=24, allow_empty=True)
            if terr:
                self.send_error_json(terr, 400)
                return
            if not title:
                title = "我们班的晴屿"
            city_key = str(data.get("cityKey", "shanghai")).strip().lower()
            if city_key not in WEATHER_CITIES:
                city_key = "shanghai"
            room_type = str(data.get("roomType", "class")).strip().lower()
            if room_type not in ROOM_TYPES:
                room_type = "class"
            if not raw_title or str(raw_title).strip() == "我们班的晴屿":
                title = ROOM_TYPES[room_type]["defaultTitle"]
            with _db_lock:
                conn = get_conn()
                try:
                    code = generate_room_code(conn)
                    ts = now_iso()
                    conn.execute(
                        "INSERT INTO rooms (code, title, is_demo, city_key, room_type, created_at) VALUES (?, ?, 0, ?, ?, ?)",
                        (code, title, city_key, room_type, ts),
                    )
                    room_row = conn.execute("SELECT * FROM rooms WHERE code = ?", (code,)).fetchone()
                    add_feed_event(
                        conn, code, "create", "开岛啦", "sky",
                        "晴屿居民会", f"{title} 刚刚开岛",
                        f"把房间码 {code} 或邀请链接发给同班同学，大家就能住进同一座 2036 小城！",
                    )
                    self.send_json({
                        "ok": True,
                        "room": serialize_room(room_row),
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/join — 入住房间（或更新昵称/徽章）
        if path == "/api/rooms/join":
            code = str(data.get("roomCode", "")).strip().upper()
            if not VALID_ROOM_RE.match(code):
                self.send_error_json("房间码需要是 6 位字母或数字哦", 400)
                return
            nickname, nerr = sanitize_text(data.get("nickname", ""), max_len=14, allow_empty=False)
            if nerr:
                self.send_error_json("请先取一个喜欢的昵称（1-14 个字）" if "为空" in nerr else nerr, 400)
                return
            avatar_color = str(data.get("avatarColor", "#2563EB")).strip()
            if avatar_color not in VALID_AVATAR_COLORS:
                avatar_color = "#2563EB"
            badge = str(data.get("badge", "🌊")).strip()
            if badge not in VALID_BADGES:
                badge = "🌊"
            existing_token = str(data.get("token", "")).strip()

            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT * FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("没找到这个班级房间码，点“创建我们班的晴屿”开一座新岛吧", 404)
                        return
                    ts = now_iso()
                    me_row = self.find_resident_by_token(conn, code, existing_token)
                    is_new = False
                    if me_row:
                        conn.execute(
                            """UPDATE residents SET nickname = ?, avatar_color = ?, badge = ?, updated_at = ?
                               WHERE id = ?""",
                            (nickname, avatar_color, badge, ts, me_row["id"]),
                        )
                        me_row = conn.execute("SELECT * FROM residents WHERE id = ?", (me_row["id"],)).fetchone()
                    else:
                        is_new = True
                        rid = "res_" + secrets.token_hex(6)
                        tok = "tok_" + secrets.token_urlsafe(18)
                        conn.execute(
                            """INSERT INTO residents
                               (id, room_code, token, nickname, avatar_color, badge, curiosity, empathy, judgment,
                                visited_json, jobs_json, obs_json, custom_invention, created_at, updated_at)
                               VALUES (?, ?, ?, ?, ?, ?, 2, 2, 2, '[]', '[]', '[]', '', ?, ?)""",
                            (rid, code, tok, nickname, avatar_color, badge, ts, ts),
                        )
                        me_row = conn.execute("SELECT * FROM residents WHERE id = ?", (rid,)).fetchone()
                        add_feed_event(
                            conn, code, "join", "新邻居", "sage",
                            nickname, f"{badge} {nickname} 入住晴屿啦",
                            "海风刚晒暖，快去打个招呼、搭把手或寄一张 2036 明信片吧。",
                        )
                        maybe_add_milestones(conn, code)

                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "isNew": is_new,
                        "room": serialize_room(room),
                        "weather": localize_weather_payload(get_city_weather(room["city_key"] if "city_key" in room.keys() and room["city_key"] else "shanghai"), normalize_lang((query.get("lang", ["zh-CN"])[0] or "zh-CN"))),
                        "resident": serialize_resident(me_row, include_token=True),
                        "town": town,
                    }, status=201 if is_new else 200)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/choice
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/choice$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            loc_id = str(data.get("locationId", "")).strip()
            if loc_id not in VALID_LOCATIONS:
                self.send_error_json("无效的地标编号", 400)
                return
            try:
                step_idx = int(data.get("stepIdx", 0))
                choice_idx = int(data.get("choiceIdx", 0))
            except (TypeError, ValueError):
                self.send_error_json("无效的选择参数", 400)
                return
            if step_idx not in (0, 1) or choice_idx not in (0, 1):
                self.send_error_json("选择索引超出范围", 400)
                return

            traits = data.get("traits") if isinstance(data.get("traits"), dict) else {}
            cur = max(0, min(60, int(traits.get("curiosity", 2))))
            emp = max(0, min(60, int(traits.get("empathy", 2))))
            jud = max(0, min(60, int(traits.get("judgment", 2))))
            visited = [x for x in (data.get("visited") or []) if x in VALID_LOCATIONS]
            jobs = [str(x)[:40] for x in (data.get("unlockedJobs") or []) if str(x)[:40] in JOB_TITLES]
            obs = [str(x)[:40] for x in (data.get("unlockedObs") or [])][:12]
            completed_loc = bool(data.get("completedLocation", False))

            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    ts = now_iso()
                    conn.execute(
                        """INSERT INTO choices (room_code, resident_id, location_id, step_idx, choice_idx, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?)
                           ON CONFLICT(room_code, resident_id, location_id, step_idx)
                           DO UPDATE SET choice_idx = excluded.choice_idx, updated_at = excluded.updated_at""",
                        (code, me_row["id"], loc_id, step_idx, choice_idx, ts),
                    )
                    conn.execute(
                        """UPDATE residents
                           SET curiosity = ?, empathy = ?, judgment = ?,
                               visited_json = ?, jobs_json = ?, obs_json = ?, updated_at = ?
                           WHERE id = ?""",
                        (
                            cur, emp, jud,
                            json.dumps(sorted(set(visited)), ensure_ascii=False),
                            json.dumps(sorted(set(jobs)), ensure_ascii=False),
                            json.dumps(sorted(set(obs)), ensure_ascii=False),
                            ts, me_row["id"],
                        ),
                    )
                    if completed_loc:
                        loc_name = LOCATION_LABELS.get(loc_id, loc_id)
                        add_feed_event(
                            conn, code, "visit", "地图打卡", "amber",
                            me_row["nickname"],
                            f"{me_row['badge']} {me_row['nickname']} 逛完了{loc_name}",
                            f"晴屿全班对{loc_name}的偏爱方向刚刚更新啦！",
                        )
                    town = compute_town_state(conn, code)
                    updated_me = conn.execute("SELECT * FROM residents WHERE id = ?", (me_row["id"],)).fetchone()
                    self.send_json({"ok": True, "town": town, "me": serialize_resident(updated_me)})
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/inventions — 发布小发明
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/inventions$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            content, cerr = sanitize_text(data.get("content", ""), max_len=80, allow_empty=False)
            if cerr:
                self.send_error_json(cerr, 400)
                return
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    ts = now_iso()
                    inv_id = "inv_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO inventions
                           (id, room_code, resident_id, nickname, avatar_color, badge, content, likes_count, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)""",
                        (inv_id, code, me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"], content, ts),
                    )
                    conn.execute(
                        "UPDATE residents SET custom_invention = ?, curiosity = MIN(60, curiosity + 1), updated_at = ? WHERE id = ?",
                        (content, ts, me_row["id"]),
                    )
                    add_feed_event(
                        conn, code, "invention", "新发明", "amber",
                        me_row["nickname"],
                        f"{me_row['badge']} {me_row['nickname']} 发布了新小发明",
                        f"“{content}” — 快去接龙广场点亮灵感或续写下一句！",
                    )
                    if data.get("shareToDrift"):
                        rm_row = conn.execute("SELECT city_key FROM rooms WHERE code = ?", (code,)).fetchone()
                        d_city = rm_row["city_key"] if rm_row and rm_row["city_key"] in WEATHER_CITIES else "shanghai"
                        conn.execute(
                            """INSERT INTO drift_notes (id, city_key, beacon_color, category, content, created_at)
                               VALUES (?, ?, ?, 'invention', ?, ?)""",
                            ("drf_" + secrets.token_hex(6), d_city, me_row["avatar_color"], content, ts),
                        )
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "invention": {
                            "id": inv_id,
                            "residentId": me_row["id"],
                            "nickname": me_row["nickname"],
                            "avatarColor": me_row["avatar_color"],
                            "badge": me_row["badge"],
                            "content": content,
                            "likesCount": 0,
                            "likedByMe": False,
                            "replies": [],
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/inventions/<ID>/like — 点亮灵感
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/inventions/([A-Za-z0-9_]+)/like$", path)
        if m:
            code = m.group(1).upper()
            inv_id = m.group(2)
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    inv = conn.execute(
                        "SELECT * FROM inventions WHERE id = ? AND room_code = ?",
                        (inv_id, code),
                    ).fetchone()
                    if not inv:
                        self.send_error_json("没找到这条小发明", 404)
                        return
                    existing = conn.execute(
                        "SELECT 1 FROM invention_likes WHERE invention_id = ? AND resident_id = ?",
                        (inv_id, me_row["id"]),
                    ).fetchone()
                    if existing:
                        conn.execute(
                            "DELETE FROM invention_likes WHERE invention_id = ? AND resident_id = ?",
                            (inv_id, me_row["id"]),
                        )
                        liked = False
                    else:
                        conn.execute(
                            "INSERT INTO invention_likes (invention_id, resident_id, created_at) VALUES (?, ?, ?)",
                            (inv_id, me_row["id"], now_iso()),
                        )
                        liked = True
                    cnt = conn.execute(
                        "SELECT COUNT(*) FROM invention_likes WHERE invention_id = ?",
                        (inv_id,),
                    ).fetchone()[0]
                    if inv_id == "demo_inv_1":
                        cnt = cnt + 2
                    conn.execute("UPDATE inventions SET likes_count = ? WHERE id = ?", (cnt, inv_id))
                    self.send_json({"ok": True, "inventionId": inv_id, "liked": liked, "likesCount": cnt})
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/inventions/<ID>/reply — 接龙续写
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/inventions/([A-Za-z0-9_]+)/reply$", path)
        if m:
            code = m.group(1).upper()
            inv_id = m.group(2)
            token = self.get_auth_token(query)
            content, cerr = sanitize_text(data.get("content", ""), max_len=80, allow_empty=False)
            if cerr:
                self.send_error_json(cerr, 400)
                return
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    inv = conn.execute(
                        "SELECT * FROM inventions WHERE id = ? AND room_code = ?",
                        (inv_id, code),
                    ).fetchone()
                    if not inv:
                        self.send_error_json("没找到这条小发明", 404)
                        return
                    ts = now_iso()
                    rep_id = "rep_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO invention_replies
                           (id, invention_id, room_code, resident_id, nickname, avatar_color, badge, content, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (rep_id, inv_id, code, me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"], content, ts),
                    )
                    record_pair_interaction(conn, code, me_row["id"], inv["resident_id"], "relay", f"一起接龙「{inv['content'][:16]}」")
                    add_feed_event(
                        conn, code, "relay", "接龙续写", "sky",
                        me_row["nickname"],
                        f"{me_row['badge']} {me_row['nickname']} 接龙了 {inv['nickname']} 的脑洞",
                        f"“{content}”",
                    )
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "reply": {
                            "id": rep_id,
                            "residentId": me_row["id"],
                            "nickname": me_row["nickname"],
                            "avatarColor": me_row["avatar_color"],
                            "badge": me_row["badge"],
                            "content": content,
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/help — 发布“搭把手”互助便利贴
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/help$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            mood_tag = str(data.get("moodTag", "idea")).strip()
            if mood_tag not in VALID_HELP_MOODS:
                mood_tag = "idea"
            mood_label = VALID_HELP_MOODS[mood_tag]
            content, cerr = sanitize_text(data.get("content", ""), max_len=100, allow_empty=False)
            if cerr:
                self.send_error_json(cerr, 400)
                return
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    ts = now_iso()
                    nid = "hlp_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO help_notes
                           (id, room_code, resident_id, nickname, avatar_color, badge, mood_tag, mood_label, content, is_resolved, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)""",
                        (nid, code, me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"], mood_tag, mood_label, content, ts),
                    )
                    add_feed_event(
                        conn, code, "help", "搭把手", "amber",
                        me_row["nickname"],
                        f"{me_row['badge']} {me_row['nickname']} 贴了一张互助便利贴",
                        f"「{mood_label}」{content}",
                    )
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "note": {
                            "id": nid,
                            "residentId": me_row["id"],
                            "nickname": me_row["nickname"],
                            "avatarColor": me_row["avatar_color"],
                            "badge": me_row["badge"],
                            "moodTag": mood_tag,
                            "moodLabel": mood_label,
                            "content": content,
                            "isResolved": False,
                            "replies": [],
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/help/<ID>/reply — 我来帮一把
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/help/([A-Za-z0-9_]+)/reply$", path)
        if m:
            code = m.group(1).upper()
            note_id = m.group(2)
            token = self.get_auth_token(query)
            content, cerr = sanitize_text(data.get("content", ""), max_len=100, allow_empty=False)
            if cerr:
                self.send_error_json(cerr, 400)
                return
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    note = conn.execute(
                        "SELECT * FROM help_notes WHERE id = ? AND room_code = ?",
                        (note_id, code),
                    ).fetchone()
                    if not note:
                        self.send_error_json("没找到这张互助便利贴", 404)
                        return
                    ts = now_iso()
                    rep_id = "hrp_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO help_replies
                           (id, note_id, room_code, resident_id, nickname, avatar_color, badge, content, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (rep_id, note_id, code, me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"], content, ts),
                    )
                    conn.execute("UPDATE help_notes SET is_resolved = 1 WHERE id = ?", (note_id,))
                    record_pair_interaction(conn, code, me_row["id"], note["resident_id"], "assist", f"在「{note['mood_label']}」搭了把手")
                    add_feed_event(
                        conn, code, "assist", "暖心互助", "sage",
                        me_row["nickname"],
                        f"{me_row['badge']} {me_row['nickname']} 帮 {note['nickname']} 搭了把手",
                        f"海边灯塔又亮了一分！“{content}”",
                    )
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "reply": {
                            "id": rep_id,
                            "residentId": me_row["id"],
                            "nickname": me_row["nickname"],
                            "avatarColor": me_row["avatar_color"],
                            "badge": me_row["badge"],
                            "content": content,
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/gratitudes — 发送“谢谢你 / 刚刚想到你”
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/gratitudes$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            recipient_id = str(data.get("recipientId", "")).strip()
            token_type = str(data.get("tokenType", "thanks")).strip()
            if token_type not in VALID_GRATITUDE_TYPES:
                token_type = "thanks"
            token_label = VALID_GRATITUDE_TYPES[token_type]
            preset_label, perr = sanitize_text(data.get("presetLabel", ""), max_len=24, allow_empty=True)
            if perr:
                preset_label = ""
            message, merr = sanitize_text(data.get("message", ""), max_len=100, allow_empty=False)
            if merr:
                self.send_error_json(merr, 400)
                return

            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    rec = conn.execute(
                        "SELECT * FROM residents WHERE id = ? AND room_code = ?",
                        (recipient_id, code),
                    ).fetchone()
                    if not rec:
                        self.send_error_json("没找到这位同学", 404)
                        return
                    if rec["id"] == me_row["id"]:
                        self.send_error_json("挑一位同学送出你的微光谢谢吧～", 400)
                        return
                    ts = now_iso()
                    gid = "grt_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO gratitudes
                           (id, room_code, sender_id, sender_nickname, sender_color, sender_badge,
                            recipient_id, recipient_nickname, token_type, token_label, preset_label, message, is_read, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)""",
                        (
                            gid, code,
                            me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"],
                            rec["id"], rec["nickname"],
                            token_type, token_label, preset_label or "", message, ts,
                        ),
                    )
                    record_pair_interaction(conn, code, me_row["id"], rec["id"], "gratitude", f"送出「{token_label}」微光")
                    add_feed_event(
                        conn, code, "gratitude", "微光墙", "amber",
                        me_row["nickname"],
                        f"{me_row['badge']} {me_row['nickname']} 给 {rec['nickname']} 点亮了一句「{token_label}」",
                        f"“{message}”",
                    )
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "gratitude": {
                            "id": gid,
                            "senderId": me_row["id"],
                            "senderNickname": me_row["nickname"],
                            "senderColor": me_row["avatar_color"],
                            "senderBadge": me_row["badge"],
                            "recipientId": rec["id"],
                            "recipientNickname": rec["nickname"],
                            "tokenType": token_type,
                            "tokenLabel": token_label,
                            "presetLabel": preset_label or "",
                            "message": message,
                            "isRead": False,
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/gratitudes/<ID>/read
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/gratitudes/([A-Za-z0-9_]+)/read$", path)
        if m:
            code = m.group(1).upper()
            gid = m.group(2)
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    conn.execute(
                        "UPDATE gratitudes SET is_read = 1 WHERE id = ? AND room_code = ? AND recipient_id = ?",
                        (gid, code, me_row["id"]),
                    )
                    self.send_json({"ok": True})
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/postcards — 互寄 2036 明信片
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/postcards$", path)
        if m:
            code = m.group(1).upper()
            token = self.get_auth_token(query)
            recipient_id = str(data.get("recipientId", "")).strip()
            scent_tag = str(data.get("scentTag", "sea_mint")).strip()
            if scent_tag not in VALID_SCENTS:
                scent_tag = "sea_mint"
            scent_label = VALID_SCENTS[scent_tag]
            message, merr = sanitize_text(data.get("message", ""), max_len=120, allow_empty=False)
            if merr:
                self.send_error_json(merr, 400)
                return

            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    rec = conn.execute(
                        "SELECT * FROM residents WHERE id = ? AND room_code = ?",
                        (recipient_id, code),
                    ).fetchone()
                    if not rec:
                        self.send_error_json("没找到这位同学", 404)
                        return
                    if rec["id"] == me_row["id"]:
                        self.send_error_json("挑一位同班同学互寄明信片吧～", 400)
                        return
                    ts = now_iso()
                    cid = "pc_" + secrets.token_hex(6)
                    conn.execute(
                        """INSERT INTO postcards
                           (id, room_code, sender_id, sender_nickname, sender_color, sender_badge,
                            recipient_id, recipient_nickname, scent_tag, scent_label, message, is_read, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)""",
                        (
                            cid, code,
                            me_row["id"], me_row["nickname"], me_row["avatar_color"], me_row["badge"],
                            rec["id"], rec["nickname"],
                            scent_tag, scent_label, message, ts,
                        ),
                    )
                    record_pair_interaction(conn, code, me_row["id"], rec["id"], "postcard", f"互寄「{scent_label}」明信片")
                    # 私密交往：1-on-1 明信片仅双方可见，不写入全班公共快讯，仅默默点亮海边灯塔
                    town = compute_town_state(conn, code)
                    self.send_json({
                        "ok": True,
                        "postcard": {
                            "id": cid,
                            "senderId": me_row["id"],
                            "senderNickname": me_row["nickname"],
                            "senderColor": me_row["avatar_color"],
                            "senderBadge": me_row["badge"],
                            "recipientId": rec["id"],
                            "recipientNickname": rec["nickname"],
                            "recipientColor": rec["avatar_color"],
                            "pairAura": build_pair_aura(me_row["avatar_color"], rec["avatar_color"]),
                            "scentTag": scent_tag,
                            "scentLabel": scent_label,
                            "message": message,
                            "isRead": False,
                            "time": "刚刚",
                            "createdAt": ts,
                        },
                        "warmth": town["warmth"],
                    }, status=201)
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/postcards/<ID>/read — 标记已读
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/postcards/([A-Za-z0-9_]+)/read$", path)
        if m:
            code = m.group(1).upper()
            cid = m.group(2)
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    conn.execute(
                        "UPDATE postcards SET is_read = 1 WHERE id = ? AND room_code = ? AND recipient_id = ?",
                        (cid, code, me_row["id"]),
                    )
                    self.send_json({"ok": True})
                finally:
                    conn.close()
            return

        # POST /api/rooms/<CODE>/city — 切换房间现实锚定城市
        m = re.match(r"^/api/rooms/([A-Za-z0-9]{6})/city$", path)
        if m:
            code = m.group(1).upper()
            city_key = str(data.get("cityKey", "shanghai")).strip().lower()
            if city_key not in WEATHER_CITIES:
                self.send_error_json("暂不支持该城市", 400)
                return
            token = self.get_auth_token(query)
            with _db_lock:
                conn = get_conn()
                try:
                    room = conn.execute("SELECT * FROM rooms WHERE code = ?", (code,)).fetchone()
                    if not room:
                        self.send_error_json("房间不存在", 404)
                        return
                    me_row = self.find_resident_by_token(conn, code, token)
                    if not me_row:
                        self.send_error_json("请先入住房间", 401)
                        return
                    conn.execute("UPDATE rooms SET city_key = ? WHERE code = ?", (city_key, code))
                finally:
                    conn.close()
            weather = get_city_weather(city_key)
            self.send_json({
                "ok": True,
                "cityKey": city_key,
                "cityName": WEATHER_CITIES[city_key]["name"],
                "weather": weather,
            })
            return

        # POST /api/community/drift — 发布匿名跨城漂流慢信（严禁私密明信片内容）
        if path == "/api/community/drift":
            category = str(data.get("category", "reflection")).strip().lower()
            if category not in ("reflection", "invention", "wish"):
                self.send_error_json("漂流慢信仅支持公开微光分享哦", 400)
                return
            content, cerr = sanitize_text(data.get("content", ""), max_len=90, allow_empty=False)
            if cerr:
                self.send_error_json(cerr, 400)
                return
            city_key = str(data.get("cityKey", "shanghai")).strip().lower()
            if city_key not in WEATHER_CITIES:
                city_key = "shanghai"
            beacon_color = str(data.get("beaconColor", "#2563EB")).strip().upper()
            if beacon_color not in VALID_AVATAR_COLORS:
                beacon_color = "#2563EB"
            ts = now_iso()
            did = "drf_" + secrets.token_hex(6)
            with _db_lock:
                conn = get_conn()
                try:
                    conn.execute(
                        """INSERT INTO drift_notes (id, city_key, beacon_color, category, content, created_at)
                           VALUES (?, ?, ?, ?, ?, ?)""",
                        (did, city_key, beacon_color, category, content, ts),
                    )
                    conn.execute(
                        """DELETE FROM drift_notes
                           WHERE id NOT IN (SELECT id FROM drift_notes ORDER BY created_at DESC LIMIT 120)"""
                    )
                finally:
                    conn.close()
            self.send_json({
                "ok": True,
                "drift": {
                    "id": did,
                    "cityKey": city_key,
                    "cityName": WEATHER_CITIES[city_key]["name"],
                    "beaconColor": beacon_color,
                    "category": category,
                    "content": content,
                    "time": "刚刚",
                    "createdAt": ts,
                },
            }, status=201)
            return

        self.send_error_json("未知接口路径", 404)


def main():
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), QingyuHandler)
    sys.stderr.write(f"[qingyu] Server running on http://{HOST}:{PORT} (DATA_DIR={DATA_DIR})\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        sys.stderr.write("[qingyu] Shutting down...\n")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
