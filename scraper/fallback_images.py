"""Fill fallback images from pokemontcg.io for cards that TCGdex has no image for.

Only cards without any image are looked up, so after the first run it costs a handful of
requests per week. Usage: python fallback_images.py
"""

import asyncio
import os
import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from catalog import normalize_name

# TCGdex set id -> pokemontcg.io set id, where they differ. Sets with the same id on both
# sites (sm6, svp, smp...) are found automatically. Sets missing from pokemontcg.io (most
# trainer kits, MEP promos, My First Battle...) simply stay without an image.
PTCG_SET_IDS = {
    "swsh4.5sv": "swsh45sv",
    "sm3.5": "sm35",
    "sm7.5": "sm75",
    "swsh12.5gg": "swsh12pt5gg",
    "hgssp": "hsp",
    "bog": "bp",
    "exu": "ex10",
    "cel25cc": "cel25c",
    "30th-c": "me55c",
    "tk-ex-latia": "tk1a",
    "tk-ex-latio": "tk1b",
    "tk-ex-p": "tk2a",
    "tk-ex-m": "tk2b",
    "2011bw": "mcd11",
    "2012bw": "mcd12",
    "2014xy": "mcd14",
    "2015xy": "mcd15",
    "2016xy": "mcd16",
    "2017sm": "mcd17",
    "2018sm": "mcd18",
    "2019sm": "mcd19",
    "2021swsh": "mcd21",
    "2022swsh": "mcd22",
}

# Classic-collection reprints keep their original numbers on pokemontcg.io (Charizard 4)
# but are numbered 001-025 on TCGdex, so they are matched by name instead.
MATCH_BY_NAME = {"cel25cc", "30th-c"}


def number_match_key(number: str) -> str:
    """'SV001' -> 'SV1', 'BW004' -> 'BW4', '085' -> '85', 'GG01' -> 'GG1'."""
    return re.sub(r"\d+", lambda m: str(int(m.group())), number.strip().upper())


def ptcg_set_for(tcgdex_set_id: str, ptcg_set_ids: set[str]) -> str | None:
    candidate = PTCG_SET_IDS.get(tcgdex_set_id, tcgdex_set_id)
    return candidate if candidate in ptcg_set_ids else None


def match_images(cards: list[dict], ptcg_cards: list[dict], by_name: bool = False) -> dict[str, dict]:
    """Our card id -> {'small', 'large'}. Only unambiguous matches: a number (or name) that
    appears exactly once on pokemontcg.io, and whose name starts with the same word as ours.
    Cards like Aquapolis 50a/50b find no '50a' there and stay without an image rather than
    getting the wrong one."""
    def our_key(card: dict) -> str:
        return normalize_name(card["name"]) if by_name else number_match_key(card["local_id"])

    def their_key(card: dict) -> str:
        return normalize_name(card["name"]) if by_name else number_match_key(card["number"])

    theirs: dict[str, list[dict]] = {}
    for p in ptcg_cards:
        theirs.setdefault(their_key(p), []).append(p)
    our_counts = Counter(our_key(c) for c in cards)

    images = {}
    for card in cards:
        k = our_key(card)
        found = theirs.get(k, [])
        if len(found) == 1 and our_counts[k] == 1 and _same_first_word(card["name"], found[0]["name"]):
            pics = found[0].get("images") or {}
            if pics.get("small") and pics.get("large"):
                images[card["id"]] = {"small": pics["small"], "large": pics["large"]}
    return images


def _same_first_word(a: str, b: str) -> bool:
    """Guards against a wrong set mapping: 'Pikachu & Zekrom-GX' ~ 'Pikachu & Zekrom GX'."""
    words_a, words_b = normalize_name(a).split(), normalize_name(b).split()
    return bool(words_a) and bool(words_b) and words_a[0] == words_b[0]


@dataclass
class FallbackSummary:
    found: int = 0
    not_found: int = 0
    sets_not_on_ptcg: list[str] = field(default_factory=list)
    failed_sets: list[str] = field(default_factory=list)


async def fill(client, store) -> FallbackSummary:
    summary = FallbackSummary()
    missing = store.cards_without_any_image()
    if not missing:
        return summary
    by_set: dict[str, list[dict]] = {}
    for card in missing:
        by_set.setdefault(card["set_id"], []).append(card)

    now = datetime.now(timezone.utc).isoformat()
    ptcg_set_ids = await client.list_set_ids()
    for set_id, cards in sorted(by_set.items()):
        ptcg_id = ptcg_set_for(set_id, ptcg_set_ids)
        if ptcg_id is None:
            summary.sets_not_on_ptcg.append(set_id)
            summary.not_found += len(cards)
            continue
        try:
            ptcg_cards = await client.get_set_cards(ptcg_id)
        except Exception:
            summary.failed_sets.append(set_id)
            summary.not_found += len(cards)
            continue
        images = match_images(cards, ptcg_cards, by_name=set_id in MATCH_BY_NAME)
        rows = [
            {**card, "fallback_image_small": images[card["id"]]["small"],
             "fallback_image_large": images[card["id"]]["large"], "updated_at": now}
            for card in cards if card["id"] in images
        ]
        if rows:
            store.upsert_cards(rows)
        summary.found += len(rows)
        summary.not_found += len(cards) - len(rows)
        print(f"  {set_id} -> {ptcg_id}: {len(rows)} de {len(cards)}", flush=True)
    return summary


def main() -> int:
    from dotenv import load_dotenv

    from ptcg import PtcgClient
    from store import SupabaseStore

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.")
        return 1

    async def run():
        async with PtcgClient(api_key=os.environ.get("POKEMONTCG_API_KEY")) as client:
            return await fill(client, SupabaseStore(url, key))

    try:
        summary = asyncio.run(run())
    except Exception as error:
        print(f"Imagens de reserva: erro {error}")
        if os.environ.get("GITHUB_ACTIONS"):
            print("::warning title=Imagens de reserva::Não deu para buscar as imagens de reserva nesta semana.")
        return 0  # nice to have: never turns the weekly run red

    print(f"\nImagens de reserva encontradas: {summary.found}")
    print(f"Cartas ainda sem imagem: {summary.not_found}")
    if summary.sets_not_on_ptcg:
        print(f"Coleções que a pokemontcg.io não tem: {', '.join(summary.sets_not_on_ptcg)}")
    if summary.failed_sets:
        print(f"Coleções que falharam (tenta de novo na semana que vem): {', '.join(summary.failed_sets)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
