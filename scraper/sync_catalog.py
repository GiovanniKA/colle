"""Copy the TCGdex English catalog (without TCG Pocket) into Supabase.

Usage: python sync_catalog.py [--full]
"""

import argparse
import asyncio
import os
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from catalog import POCKET_SERIES_ID, card_to_row, is_pocket_series, set_to_row


# Single failures are usually TCGdex hiccups and get retried next week, so they only show as
# warnings. More than this means something is really broken: the run fails and GitHub emails the owner.
MAX_SET_FAILURES = 3
MAX_CARD_FAILURES = 50


@dataclass
class SyncSummary:
    sets: int = 0
    new_cards: int = 0
    failed_sets: list[str] = field(default_factory=list)
    failures: list[str] = field(default_factory=list)


async def sync(client, store, full: bool = False) -> SyncSummary:
    summary = SyncSummary()
    pocket = await client.get_series(POCKET_SERIES_ID)
    pocket_ids = {s["id"] for s in pocket.get("sets", [])}
    set_ids = [s["id"] for s in await client.list_sets() if s["id"] not in pocket_ids]

    set_details = []
    for set_id in set_ids:
        try:
            detail = await client.get_set(set_id)
        except Exception:
            summary.failed_sets.append(set_id)
            summary.failures.append(f"coleção {set_id}")
            continue
        if not is_pocket_series((detail.get("serie") or {}).get("id", "")):
            set_details.append(detail)

    now = datetime.now(timezone.utc).isoformat()
    store.upsert_sets([{**set_to_row(d), "updated_at": now} for d in set_details])
    summary.sets = len(set_details)

    # Cards copied before TCGdex had their image are fetched again until complete.
    existing = set() if full else {cid for cid, has_image in store.existing_cards().items() if has_image}
    for detail in set_details:
        wanted = [c["id"] for c in detail.get("cards", []) if c["id"] not in existing]
        if not wanted:
            continue
        results = await asyncio.gather(*(_fetch_row(client, cid) for cid in wanted))
        rows = []
        for card_id, row in zip(wanted, results):
            if row is None:
                summary.failures.append(card_id)
            else:
                rows.append({**row, "updated_at": now})
        if rows:
            store.upsert_cards(rows)
            summary.new_cards += len(rows)
        print(f"  {detail['name']}: {len(rows)} cartas", flush=True)
    return summary


def exit_code(summary: SyncSummary) -> int:
    failed_cards = len(summary.failures) - len(summary.failed_sets)
    if len(summary.failed_sets) > MAX_SET_FAILURES or failed_cards > MAX_CARD_FAILURES:
        return 1
    return 0


def _escape(text: str) -> str:
    """GitHub workflow commands end at a newline, so encode it (and %, the escape char)."""
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def github_annotations(summary: SyncSummary) -> list[str]:
    """Lines that GitHub Actions shows as warnings on the run page."""
    if not summary.failures:
        return []
    shown = ", ".join(summary.failures[:20])
    more = f" e mais {len(summary.failures) - 20}" if len(summary.failures) > 20 else ""
    return [f"::warning title=Catálogo::{_escape(f'{len(summary.failures)} falhas: {shown}{more}')}"]


async def _fetch_row(client, card_id: str) -> dict | None:
    try:
        return card_to_row(await client.get_card(card_id))
    except Exception:
        return None


def main() -> int:
    from dotenv import load_dotenv

    from store import SupabaseStore
    from tcgdex import TcgdexClient, TcgdexError

    parser = argparse.ArgumentParser(description="Copia o catálogo do TCGdex para o Supabase.")
    parser.add_argument("--full", action="store_true", help="recopiar todas as cartas")
    args = parser.parse_args()

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        _error("Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.")
        return 1

    async def run():
        async with TcgdexClient() as client:
            return await sync(client, SupabaseStore(url, key), full=args.full)

    try:
        summary = asyncio.run(run())
    except TcgdexError as error:
        _error(f"Não deu para falar com o TCGdex: {error}")
        return 1
    except Exception as error:
        _error(f"Erro ao gravar no Supabase: {error}")
        return 1

    print(f"\nColeções: {summary.sets}")
    print(f"Cartas novas: {summary.new_cards}")
    print(f"Falhas: {len(summary.failures)}")
    for failure in summary.failures:
        print(f"  - {failure}")
    if os.environ.get("GITHUB_ACTIONS"):
        for line in github_annotations(summary):
            print(line)
    return exit_code(summary)


def _error(message: str) -> None:
    print(message)
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::error title=Catálogo::{_escape(message)}")


if __name__ == "__main__":
    sys.exit(main())
