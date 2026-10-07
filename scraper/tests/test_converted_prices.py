from datetime import date

import httpx
import respx

from converted_prices import collect, quotes_for_card
from ptax import URL, latest_usd_rate

CARD = {"id": "sv03.5-199", "set_id": "sv03.5", "local_id": "199", "name": "Charizard ex", "variants": {"holo"}}
PTCG = {"id": "sv3pt5-199", "number": "199", "name": "Charizard ex",
        "tcgplayer": {"url": "https://prices.pokemontcg.io/tcgplayer/sv3pt5-199",
                      "prices": {"holofoil": {"low": 90.0, "market": 110.5}, "normal": {"market": 1.0}}}}


def test_converts_the_market_price_and_keeps_the_original():
    [quote] = quotes_for_card(CARD, {"holo"}, PTCG, 5.2132, date(2026, 10, 5), "now")
    assert quote["variant"] == "holo"
    assert quote["source"] == "tcgplayer"
    assert quote["price_cents"] == round(110.5 * 5.2132 * 100)
    assert quote["original_amount"] == 110.5
    assert quote["original_currency"] == "USD"
    assert quote["fx_date"] == "2026-10-05"


def test_only_owned_variants_with_a_price():
    assert quotes_for_card(CARD, {"reverse"}, PTCG, 5.0, date(2026, 10, 5), "now") == []
    both = quotes_for_card(CARD, {"holo", "normal"}, PTCG, 5.0, date(2026, 10, 5), "now")
    assert sorted(q["variant"] for q in both) == ["holo", "normal"]


class FakePtcg:
    async def list_sets(self):
        return [{"id": "sv3pt5", "name": "151"}]

    async def get_set_cards(self, set_id, fields):
        assert "tcgplayer" in fields
        return [PTCG]


class FakeStore:
    def __init__(self, cards, tracked=()):
        self.cards = cards
        self.tracked = list(tracked)
        self.inserted = []

    def tracked_cards(self):
        return self.tracked

    def all_cards(self):
        return self.cards

    def latest_converted(self):
        return getattr(self, "latest", {})

    def set_names(self):
        return {"sv03.5": "151"}

    def collection_cards(self):
        return self.cards

    def insert_quotes(self, rows):
        self.inserted.extend(rows)


async def test_collect_saves_quotes_and_lists_cards_without_price():
    other = {"id": "sv03.5-001", "set_id": "sv03.5", "local_id": "001", "name": "Bulbasaur", "variants": {"normal"}}
    store = FakeStore([CARD, other])
    summary = await collect(FakePtcg(), store, 5.0, date(2026, 10, 5))
    assert summary.saved == 1
    assert summary.cards_without_price == ["sv03.5-001"]
    assert store.inserted[0]["card_id"] == "sv03.5-199"


async def test_collect_also_prices_the_popular_cards_without_repeating():
    popular = {**CARD, "variants": {"holo", "normal"}}
    store = FakeStore([CARD], tracked=[popular])
    summary = await collect(FakePtcg(), store, 5.0, date(2026, 10, 5))
    assert sorted(q["variant"] for q in store.inserted) == ["holo", "normal"]
    assert summary.saved == 2


async def test_whole_catalog_saves_only_what_changed():
    from datetime import datetime, timedelta, timezone

    store = FakeStore([CARD])
    recent = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
    store.latest = {("sv03.5-199", "holo"): {"original_amount": 110.5, "collected_at": recent}}
    summary = await collect(FakePtcg(), store, 5.0, date(2026, 10, 5), everything=True)
    assert summary.saved == 0 and summary.cards_without_price == []  # same US$, recent: skip
    store.latest = {("sv03.5-199", "holo"): {"original_amount": 99.0, "collected_at": recent}}
    assert (await collect(FakePtcg(), store, 5.0, date(2026, 10, 5), everything=True)).saved == 1
    old = (datetime.now(timezone.utc) - timedelta(days=40)).isoformat()
    store.latest = {("sv03.5-199", "holo"): {"original_amount": 110.5, "collected_at": old}}
    assert (await collect(FakePtcg(), store, 5.0, date(2026, 10, 5), everything=True)).saved == 1


async def test_collect_with_empty_collection():
    store = FakeStore([])
    summary = await collect(FakePtcg(), store, 5.0, date(2026, 10, 5))
    assert summary.saved == 0 and store.inserted == []


@respx.mock
def test_ptax_asks_for_the_newest_rate():
    route = respx.get(URL).respond(json={"value": [{"cotacaoVenda": 5.1, "dataHoraCotacao": "2026-09-30 13:05:00.1"},
                                                   {"cotacaoVenda": 5.3, "dataHoraCotacao": "2026-10-02 13:05:00.1"}]})
    with httpx.Client() as http:
        assert latest_usd_rate(date(2026, 10, 5), http) == (5.3, date(2026, 10, 2))
    params = route.calls[0].request.url.params
    assert "$orderby" not in params
    assert params["@dataInicial"] == "'09-28-2026'"


def test_old_unlimited_holos_get_a_price():
    old = {"tcgplayer": {"prices": {"unlimitedHolofoil": {"market": 400.0}}}}
    [quote] = quotes_for_card({"id": "base1-4"}, {"holo"}, old, 5.0, date(2026, 10, 5), "now")
    assert quote["variant"] == "holo"


async def test_classic_collection_matches_by_name_not_number():
    # TCGdex numbers Celebrations Classic Collection 001-025; pokemontcg.io keeps the originals.
    class Ptcg:
        async def list_sets(self):
            return [{"id": "cel25c", "name": "Celebrations: Classic Collection"}]

        async def get_set_cards(self, set_id, fields):
            return [
                {"id": "cel25c-4_A", "number": "4", "name": "Charizard", "tcgplayer": {"prices": {"holofoil": {"market": 300.0}}}},
                {"id": "cel25c-2_A", "number": "2", "name": "Blastoise", "tcgplayer": {"prices": {"holofoil": {"market": 50.0}}}},
            ]

    blastoise = {"id": "cel25cc-CC004", "set_id": "cel25cc", "local_id": "CC004", "name": "Blastoise", "variants": {"holo"}}
    store = FakeStore([blastoise])
    store.set_names = lambda: {"cel25cc": "Celebrations Classic Collection"}
    await collect(Ptcg(), store, 5.0, date(2026, 10, 5))
    assert [q["original_amount"] for q in store.inserted] == [50.0]


async def test_failed_set_is_reported():
    class Broken(FakePtcg):
        async def get_set_cards(self, set_id, fields):
            raise RuntimeError("502")

    summary = await collect(Broken(), FakeStore([CARD]), 5.0, date(2026, 10, 5))
    assert summary.failed_sets == ["sv03.5"]
    assert summary.cards_without_price == ["sv03.5-199"]


async def test_whole_catalog_still_lists_cards_without_price():
    no_price = {**PTCG, "tcgplayer": {}}

    class NoPrice(FakePtcg):
        async def get_set_cards(self, set_id, fields):
            return [no_price]

    summary = await collect(NoPrice(), FakeStore([CARD]), 5.0, date(2026, 10, 5), everything=True)
    assert summary.cards_without_price == ["sv03.5-199"]


def test_after_liga_runs_the_converted_prices_outside_the_running_loop(monkeypatch):
    import asyncio

    import collect_liga
    import converted_prices

    class Summary:
        saved = 3

    async def fake_go():
        return Summary()

    monkeypatch.setattr(converted_prices, "run", lambda everything=False: asyncio.run(fake_go()))

    class Db:
        def rpc(self, *args):
            return self

        def execute(self):
            return None

    async def inside_a_loop():  # like the Liga's Playwright
        return collect_liga.after_liga(Db())

    assert "3 valores novos" in asyncio.run(inside_a_loop())
