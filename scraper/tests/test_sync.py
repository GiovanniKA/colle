from sync_catalog import MAX_CARD_FAILURES, MAX_SET_FAILURES, SyncSummary, exit_code, github_annotations, sync
from tcgdex import TcgdexError


def make_card(card_id, set_id="sv03.5"):
    local = card_id.split("-")[-1]
    return {"id": card_id, "localId": local, "name": f"Card {local}", "set": {"id": set_id},
            "variants": {"normal": True}}


def make_set(set_id, series_id, card_ids):
    return {"id": set_id, "name": set_id, "serie": {"id": series_id, "name": series_id},
            "cardCount": {"official": len(card_ids), "total": len(card_ids)},
            "cards": [{"id": cid, "localId": cid.split("-")[-1]} for cid in card_ids]}


class FakeClient:
    def __init__(self, sets, cards, failing=()):
        self.sets = sets
        self.cards = cards
        self.failing = set(failing)
        self.requested_sets = []
        self.requested_cards = []

    async def get_series(self, series_id):
        return {"id": series_id,
                "sets": [{"id": s["id"]} for s in self.sets.values() if s["serie"]["id"] == series_id]}

    async def list_sets(self):
        return [{"id": sid} for sid in self.sets]

    async def get_set(self, set_id):
        self.requested_sets.append(set_id)
        return self.sets[set_id]

    async def get_card(self, card_id):
        self.requested_cards.append(card_id)
        if card_id in self.failing:
            raise TcgdexError(f"/cards/{card_id}")
        return self.cards[card_id]


class FakeStore:
    def __init__(self, existing=(), without_image=()):
        self.existing = {cid: True for cid in existing} | {cid: False for cid in without_image}
        self.sets = {}
        self.cards = {}
        self.calls = []

    def existing_cards(self):
        return dict(self.existing)

    def upsert_sets(self, rows):
        self.calls.append("sets")
        self.sets.update({r["id"]: r for r in rows})

    def upsert_cards(self, rows):
        self.calls.append("cards")
        self.cards.update({r["id"]: r for r in rows})


def world(failing=()):
    ids = ["sv03.5-001", "sv03.5-002", "sv03.5-003"]
    sets = {"sv03.5": make_set("sv03.5", "sv", ids), "A1": make_set("A1", "tcgp", ["A1-001"])}
    cards = {cid: make_card(cid) for cid in ids}
    cards["A1-001"] = make_card("A1-001", "A1")
    return FakeClient(sets, cards, failing)


async def test_skips_pocket_sets():
    client, store = world(), FakeStore()
    await sync(client, store)
    assert "A1" not in client.requested_sets
    assert "A1" not in store.sets
    assert not any(cid.startswith("A1-") for cid in store.cards)


async def test_only_new_cards_fetched():
    client, store = world(), FakeStore(existing={"sv03.5-001"})
    summary = await sync(client, store)
    assert sorted(client.requested_cards) == ["sv03.5-002", "sv03.5-003"]
    assert summary.new_cards == 2


async def test_full_refetches_all():
    client, store = world(), FakeStore(existing={"sv03.5-001"})
    await sync(client, store, full=True)
    assert sorted(client.requested_cards) == ["sv03.5-001", "sv03.5-002", "sv03.5-003"]


async def test_failed_card_is_reported_and_others_saved():
    client, store = world(failing={"sv03.5-002"}), FakeStore()
    summary = await sync(client, store)
    assert summary.failures == ["sv03.5-002"]
    assert "sv03.5-003" in store.cards
    assert "sv03.5-002" not in store.cards


async def test_malformed_card_is_reported():
    client, store = world(), FakeStore()
    del client.cards["sv03.5-003"]["localId"]
    summary = await sync(client, store)
    assert summary.failures == ["sv03.5-003"]
    assert "sv03.5-001" in store.cards


async def test_sets_upserted_before_cards():
    client, store = world(), FakeStore()
    summary = await sync(client, store)
    assert store.calls[0] == "sets"
    assert "cards" in store.calls
    assert summary.sets == 1


async def test_cards_without_image_are_fetched_again():
    client, store = world(), FakeStore(existing={"sv03.5-001"}, without_image={"sv03.5-002"})
    await sync(client, store)
    assert sorted(client.requested_cards) == ["sv03.5-002", "sv03.5-003"]


def test_exit_code_ok_with_few_card_failures():
    assert exit_code(SyncSummary(failures=["sv03.5-002"])) == 0


def test_exit_code_ok_with_one_failed_set():
    assert exit_code(SyncSummary(failed_sets=["swsh7"], failures=["coleção swsh7"])) == 0


def test_exit_code_fails_when_many_sets_fail():
    sets = [f"s{i}" for i in range(MAX_SET_FAILURES + 1)]
    assert exit_code(SyncSummary(failed_sets=sets, failures=[f"coleção {s}" for s in sets])) == 1


def test_exit_code_fails_with_many_card_failures():
    failures = [f"sv03.5-{i:03}" for i in range(MAX_CARD_FAILURES + 1)]
    assert exit_code(SyncSummary(failures=failures)) == 1


def test_annotations_list_failures():
    assert github_annotations(SyncSummary()) == []
    [line] = github_annotations(SyncSummary(failures=["sv03.5-002", "coleção x"]))
    assert line.startswith("::warning")
    assert "2 falhas: sv03.5-002, coleção x" in line


def test_annotation_newlines_are_escaped():
    [line] = github_annotations(SyncSummary(failures=["a\nb%"]))
    assert "\n" not in line
    assert "a%0Ab%25" in line


async def test_failed_set_is_recorded():
    client, store = world(), FakeStore()
    original = client.get_set

    async def get_set(set_id):
        if set_id == "sv03.5":
            raise TcgdexError("/sets/sv03.5")
        return await original(set_id)

    client.get_set = get_set
    summary = await sync(client, store)
    assert summary.failed_sets == ["sv03.5"]
    assert summary.failures == ["coleção sv03.5"]
