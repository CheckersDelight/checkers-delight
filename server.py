import http.server
import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

PORT = 8000
APP_DIR = Path(__file__).resolve().parent
SHOP_API_URL = "https://fortnite-api.com/v2/shop"
CACHE_SECONDS = 300  # 5 minutos de cache em memória

_cache_lock = threading.Lock()
_shop_cache = {"timestamp": 0.0, "payload": None}


def safe_int_price(entry: dict) -> int:
    raw_price = entry.get("finalPrice")
    if raw_price is None:
        raw_price = entry.get("regularPrice")
    try:
        return int(raw_price or 0)
    except (TypeError, ValueError):
        return 0


def map_category(raw_type: str) -> str:
    t = raw_type.lower()
    if "outfit" in t or "traje" in t or "skin" in t:
        return "outfit"
    if "emote" in t or "gesto" in t:
        return "emote"
    if "pickaxe" in t or "picareta" in t:
        return "pickaxe"
    if "track" in t or "jam" in t or "música" in t:
        return "track"
    if "bundle" in t or "pacote" in t:
        return "bundle"
    return "other"


def normalize_shop(raw: dict) -> dict:
    data = raw.get("data")
    if not isinstance(data, dict):
        data = {}

    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []

    items_by_key = {}

    def push_item(item_obj: dict):
        key = (item_obj["id"], item_obj["name"], item_obj["category"])
        if not item_obj["name"]:
            return
        existing = items_by_key.get(key)
        if existing is None:
            items_by_key[key] = item_obj
            return
        # Prefere sempre a entrada avulsa ou o menor preço válido
        if existing.get("inBundle") and not item_obj.get("inBundle"):
            items_by_key[key] = item_obj
        elif (
            item_obj.get("inBundle") == existing.get("inBundle")
            and item_obj["price"] > 0
            and (existing["price"] == 0 or item_obj["price"] < existing["price"])
        ):
            items_by_key[key] = item_obj

    for entry in entries:
        if not isinstance(entry, dict):
            continue

        price = safe_int_price(entry)
        offer_id = str(entry.get("offerId") or "")
        bundle = entry.get("bundle")
        is_bundle_entry = isinstance(bundle, dict) and bool(bundle.get("name"))

        if is_bundle_entry:
            push_item(
                {
                    "id": offer_id,
                    "name": str(bundle.get("name") or ""),
                    "category": "bundle",
                    "type": "Bundle",
                    "price": price,
                    "image": str(bundle.get("image") or ""),
                    "inBundle": False,
                }
            )

        for item in entry.get("brItems") or []:
            if not isinstance(item, dict):
                continue
            images = item.get("images") if isinstance(item.get("images"), dict) else {}
            item_type = item.get("type") if isinstance(item.get("type"), dict) else {}
            raw_val = str(item_type.get("value") or item_type.get("displayValue") or "")
            disp_val = str(item_type.get("displayValue") or "Item")
            push_item(
                {
                    "id": str(item.get("id") or ""),
                    "name": str(item.get("name") or ""),
                    "category": map_category(raw_val),
                    "type": f"{disp_val} (em Bundle)" if is_bundle_entry else disp_val,
                    "price": price,
                    "image": str(images.get("icon") or images.get("smallIcon") or ""),
                    "inBundle": is_bundle_entry,
                }
            )

        for track in entry.get("tracks") or []:
            if not isinstance(track, dict):
                continue
            title = str(track.get("title") or "")
            artist = str(track.get("artist") or "")
            full_name = f"{title} — {artist}" if artist else title
            push_item(
                {
                    "id": str(track.get("id") or ""),
                    "name": full_name,
                    "rawName": title,
                    "category": "track",
                    "type": "Jam Track (em Bundle)" if is_bundle_entry else "Jam Track",
                    "price": price,
                    "image": str(track.get("albumArt") or ""),
                    "inBundle": is_bundle_entry,
                }
            )

        for group_key, label in (("instruments", "Instrumento"), ("cars", "Carro")):
            for sub in entry.get(group_key) or []:
                if not isinstance(sub, dict):
                    continue
                images = sub.get("images") if isinstance(sub.get("images"), dict) else {}
                push_item(
                    {
                        "id": str(sub.get("id") or ""),
                        "name": str(sub.get("name") or ""),
                        "category": "other",
                        "type": f"{label} (em Bundle)" if is_bundle_entry else label,
                        "price": price,
                        "image": str(images.get("icon") or images.get("smallIcon") or ""),
                        "inBundle": is_bundle_entry,
                    }
                )

    items = list(items_by_key.values())

    return {
        "ok": True,
        "source": SHOP_API_URL,
        "date": str(data.get("date") or ""),
        "entries_count": len(entries),
        "items_count": len(items),
        "items": items,
    }

    def push_item(item_obj: dict):
        key = (item_obj["id"], item_obj["name"], item_obj["price"], item_obj["category"])
        if key in seen or not item_obj["name"]:
            return
        seen.add(key)
        items.append(item_obj)

    for entry in entries:
        if not isinstance(entry, dict):
            continue

        price = safe_int_price(entry)
        offer_id = str(entry.get("offerId") or "")
        bundle = entry.get("bundle")

        if isinstance(bundle, dict) and bundle.get("name"):
            push_item(
                {
                    "id": offer_id,
                    "name": str(bundle.get("name") or ""),
                    "category": "bundle",
                    "type": "Bundle",
                    "price": price,
                    "image": str(bundle.get("image") or ""),
                }
            )

        for item in entry.get("brItems") or []:
            if not isinstance(item, dict):
                continue
            images = item.get("images") if isinstance(item.get("images"), dict) else {}
            item_type = item.get("type") if isinstance(item.get("type"), dict) else {}
            raw_val = str(item_type.get("value") or item_type.get("displayValue") or "")
            disp_val = str(item_type.get("displayValue") or "Item")
            push_item(
                {
                    "id": str(item.get("id") or ""),
                    "name": str(item.get("name") or ""),
                    "category": map_category(raw_val),
                    "type": disp_val,
                    "price": price,
                    "image": str(images.get("icon") or images.get("smallIcon") or ""),
                }
            )

        for track in entry.get("tracks") or []:
            if not isinstance(track, dict):
                continue
            title = str(track.get("title") or "")
            artist = str(track.get("artist") or "")
            full_name = f"{title} — {artist}" if artist else title
            push_item(
                {
                    "id": str(track.get("id") or ""),
                    "name": full_name,
                    "rawName": title,
                    "category": "track",
                    "type": "Jam Track",
                    "price": price,
                    "image": str(track.get("albumArt") or ""),
                }
            )

        for group_key, label in (("instruments", "Instrumento"), ("cars", "Carro")):
            for sub in entry.get(group_key) or []:
                if not isinstance(sub, dict):
                    continue
                images = sub.get("images") if isinstance(sub.get("images"), dict) else {}
                push_item(
                    {
                        "id": str(sub.get("id") or ""),
                        "name": str(sub.get("name") or ""),
                        "category": "other",
                        "type": label,
                        "price": price,
                        "image": str(images.get("icon") or images.get("smallIcon") or ""),
                    }
                )

    return {
        "ok": True,
        "source": SHOP_API_URL,
        "date": str(data.get("date") or ""),
        "entries_count": len(entries),
        "items_count": len(items),
        "items": items,
    }


def fetch_shop_cached(force_refresh: bool = False) -> dict:
    now = time.time()
    with _cache_lock:
        if (
            not force_refresh
            and _shop_cache["payload"] is not None
            and (now - _shop_cache["timestamp"]) < CACHE_SECONDS
        ):
            return {**_shop_cache["payload"], "cached": True}

    req = urllib.request.Request(
        SHOP_API_URL,
        headers={
            "User-Agent": "SolverTracker/0.3",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    payload = normalize_shop(raw)
    with _cache_lock:
        _shop_cache["timestamp"] = now
        _shop_cache["payload"] = payload

    return {**payload, "cached": False}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def guess_type(self, path):
        ext = Path(path).suffix.lower()
        fixed_types = {
            ".svg": "image/svg+xml",
            ".js": "application/javascript",
            ".css": "text/css",
            ".json": "application/json",
            ".mp3": "audio/mpeg",
        }
        if ext in fixed_types:
            return fixed_types[ext]
        return super().guess_type(path)

    def send_json(self, status_code: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/shop":
            qs = urllib.parse.parse_qs(parsed.query)
            force = "1" in qs.get("refresh", [])
            try:
                payload = fetch_shop_cached(force_refresh=force)
                self.send_json(200, payload)
            except urllib.error.HTTPError as err:
                self.send_json(502, {"ok": False, "error": f"Erro HTTP {err.code} da API da loja."})
            except urllib.error.URLError as err:
                self.send_json(502, {"ok": False, "error": f"Sem conexão com a API: {err.reason}"})
            except Exception as err:
                self.send_json(502, {"ok": False, "error": str(err)})
            return

        super().do_GET()


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("", PORT), Handler) as httpd:
        print(f"SOLVER TRACKER rodando em http://localhost:{PORT}")
        httpd.serve_forever()