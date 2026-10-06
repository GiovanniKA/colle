"""Last-resort prices: TCGplayer (USD, via pokemontcg.io) converted with the official PTAX rate.

For the cards in the owner's collection and the popular ones (tracked_cards), or, with
everything=True, for the whole catalog — then only what changed (or got older than 30 days) is
saved, so the table doesn't grow with repeated values. Always saved as source='tcgplayer' with the
original value and the rate, so the app can show "≈ R$ X · US$ Y × rate". Usage:
python converted_prices.py
"""

import asyncio
import os
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from fallback_images import MATCH_BY_NAME, match_cards, ptcg_set_for

# pokemontcg.io TCGplayer price keys -> our variants (first one found wins).
TCGPLAYER_VARIANTS = {
    "normal": "normal",
    "unlimited": "normal",
    "holofoil": "holo",
    "unlimitedHolofoil": "holo",
    "reverseHolofoil": "reverse",
    "1stEditionHolofoil": "first_edition",
    "1stEditionNormal": "first_edition",
}


def quotes_for_card(card: dict, wanted_variants: set[str], ptcg_card: dict, rate: float, rate_date: date, now: str) -> list[dict]:
    prices = (ptcg_card.get("tcgplayer") or {}).get("prices") or {}
    quotes = {}
    for key, variant in TCGPLAYER_VARIANTS.items():
        market = (prices.get(key) or {}).get("market")
        if variant not in wanted_variants or not market or variant in quotes:
            continue
        quotes[variant] = {
            "card_id": card["id"],
            "variant": variant,
            "source": "tcgplayer",
            "kind": "market",
            "price_cents": round(market * rate * 100),
            "original_amount": round(market, 2),
            "original_currency": "USD",
            "fx_rate": round(rate, 4),
            "fx_date": rate_date.isoformat(),
            "url": (ptcg_card.get("tcgplayer") or {}).get("url"),
            "collected_at": now,
        }
    return list(quotes.values())


@dataclass
class ConvertedSummary:
    saved: int = 0
    cards_without_price: list[str] = field(default_factory=list)
    failed_sets: list[str] = field(default_factory=list)


REFRESH_AFTER = timedelta(days=30)


def changed(quote: dict, latest: dict | None, now: datetime) -> bool:
    """Worth saving: new, different US$ value, or the last one is old (the R$ rate moved)."""
    if latest is None or latest.get("original_amount") is None:
        return True
    if round(float(latest["original_amount"]), 2) != quote["original_amount"]:
        return True
    return now - datetime.fromisoformat(latest["collected_at"]) > REFRESH_AFTER


async def collect(client, store, rate: float, rate_date: date, everything: bool = False) -> ConvertedSummary:
    summary = ConvertedSummary()
    wanted: dict[str, dict] = {}  # card id -> {id, set_id, local_id, name, variants: set}
    cards = store.all_cards() if everything else store.collection_cards() + store.tracked_cards()
    latest = store.latest_converted() if everything else {}
    for card in cards:
        if card["id"] in wanted:
            wanted[card["id"]]["variants"] |= card["variants"]
        else:
            wanted[card["id"]] = {**card, "variants": set(card["variants"])}
    by_set: dict[str, list[dict]] = {}
    for card in wanted.values():
        by_set.setdefault(card["set_id"], []).append(card)
    ptcg_sets = await client.list_sets()
    set_names = store.set_names()
    now_dt = datetime.now(timezone.utc)
    now = now_dt.isoformat()
    rows = []
    for set_id, cards in sorted(by_set.items()):
        ptcg_id = ptcg_set_for(set_id, set_names.get(set_id, ""), ptcg_sets)
        matches = {}
        if ptcg_id:
            try:
                ptcg_cards = await client.get_set_cards(ptcg_id, "id,number,name,tcgplayer")
                # Same rules as the fallback images, so a price never lands on the wrong card.
                matches = match_cards(cards, ptcg_cards, by_name=set_id in MATCH_BY_NAME)
            except Exception:
                summary.failed_sets.append(set_id)
        for card in cards:
            theirs = matches.get(card["id"])
            quotes = quotes_for_card(card, card["variants"], theirs, rate, rate_date, now) if theirs else []
            if everything:
                quotes = [q for q in quotes if changed(q, latest.get((q["card_id"], q["variant"])), now_dt)]
                if theirs and not quotes:
                    continue  # same price as before: nothing to save, but it has one
            if quotes:
                rows.extend(quotes)
            else:
                summary.cards_without_price.append(card["id"])
        # Saved set by set: a slow answer late in a long run doesn't lose what was done.
        if rows:
            store.insert_quotes(rows)
            summary.saved += len(rows)
            rows = []
    return summary


def run(everything: bool = False) -> ConvertedSummary:
    """Fetches the PTAX rate and the TCGplayer prices, and saves them (used by the Liga collector)."""
    from dotenv import load_dotenv

    from ptax import latest_usd_rate
    from ptcg import PtcgClient
    from store import SupabaseStore

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")

    async def go():
        rate, rate_date = latest_usd_rate()
        async with PtcgClient(api_key=os.environ.get("POKEMONTCG_API_KEY")) as client:
            store = SupabaseStore(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
            return await collect(client, store, rate, rate_date, everything)

    return asyncio.run(go())


def main() -> int:
    from dotenv import load_dotenv

    from ptax import latest_usd_rate
    from ptcg import PtcgClient
    from store import SupabaseStore

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.")
        return 1

    async def run():
        rate, rate_date = latest_usd_rate()
        print(f"PTAX: US$ 1 = R$ {rate:.4f} ({rate_date:%d/%m/%Y})")
        async with PtcgClient(api_key=os.environ.get("POKEMONTCG_API_KEY")) as client:
            return await collect(client, SupabaseStore(url, key), rate, rate_date, "--all" in sys.argv)

    try:
        summary = asyncio.run(run())
    except Exception as error:
        print(f"Preços convertidos: erro {error}")
        if os.environ.get("GITHUB_ACTIONS"):
            print("::warning title=Preços convertidos::Não deu para buscar os preços convertidos hoje.")
        return 0  # last resort: never turns the daily run red

    print(f"Preços convertidos gravados: {summary.saved}")
    if summary.cards_without_price:
        print(f"Cartas sem preço no TCGplayer: {len(summary.cards_without_price)}")
    if summary.failed_sets:
        print(f"Coleções que falharam (tenta de novo na próxima coleta): {', '.join(summary.failed_sets)}")
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::warning title=Preços convertidos::Falharam: {', '.join(summary.failed_sets)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
