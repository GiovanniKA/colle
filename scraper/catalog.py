"""Convert TCGdex JSON into rows for our `sets` and `cards` tables."""

import re
import unicodedata

POCKET_SERIES_ID = "tcgp"


def normalize_name(name: str) -> str:
    """Lowercase, no accents, single spaces. Must match web/src/search/normalize.ts."""
    decomposed = unicodedata.normalize("NFKD", name)
    no_accents = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    no_accents = no_accents.replace("’", "'").replace("‘", "'")
    return " ".join(no_accents.lower().split())


def number_key(local_id: str) -> str:
    """'004' -> '4', 'tg01' -> 'TG01'. Lets 'charizard 4' match card 004."""
    key = local_id.strip().upper()
    if key.isdigit():
        return key.lstrip("0") or "0"
    return key


def number_sort(local_id: str) -> int | None:
    match = re.search(r"\d+", local_id)
    return int(match.group()) if match else None


def is_pocket_series(series_id: str) -> bool:
    return series_id == POCKET_SERIES_ID


def set_to_row(set_json: dict) -> dict:
    serie = set_json.get("serie") or {}
    counts = set_json.get("cardCount") or {}
    return {
        "id": set_json["id"],
        "name": set_json["name"],
        "series_id": serie.get("id"),
        "series_name": serie.get("name"),
        "release_date": set_json.get("releaseDate"),
        "card_count_official": counts.get("official"),
        "card_count_total": counts.get("total"),
        "logo_url": set_json.get("logo"),
        "symbol_url": set_json.get("symbol"),
    }


def card_to_row(card_json: dict) -> dict:
    variants = card_json.get("variants") or {}
    local_id = card_json["localId"]
    return {
        "id": card_json["id"],
        "set_id": card_json["set"]["id"],
        "local_id": local_id,
        "number_key": number_key(local_id),
        "number_sort": number_sort(local_id),
        "name": card_json["name"],
        "name_search": normalize_name(card_json["name"]),
        "category": card_json.get("category"),
        "rarity": card_json.get("rarity"),
        "image_url": card_json.get("image"),
        "has_normal": bool(variants.get("normal")),
        "has_holo": bool(variants.get("holo")),
        "has_reverse": bool(variants.get("reverse")),
        "has_first_edition": bool(variants.get("firstEdition")),
        "has_w_promo": bool(variants.get("wPromo")),
    }
