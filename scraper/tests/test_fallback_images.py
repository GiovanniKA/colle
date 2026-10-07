from fallback_images import fill, match_images, number_match_key, ptcg_set_for


def ptcg(number, name="X", card_id=None):
    cid = card_id or f"set-{number}"
    return {"id": cid, "number": number, "name": name,
            "images": {"small": f"https://img/{cid}.png", "large": f"https://img/{cid}_hires.png"}}


def ours(card_id, local_id, name="X", set_id="sm3.5"):
    return {"id": card_id, "set_id": set_id, "local_id": local_id, "name": name, "image_url": None}


def test_number_match_key_ignores_leading_zeros():
    assert number_match_key("SV001") == "SV1"
    assert number_match_key("BW004") == number_match_key("BW04")
    assert number_match_key("085") == "85"
    assert number_match_key("gg01") == "GG1"
    assert number_match_key("?") == "?"


def test_ptcg_set_for_uses_exceptions_then_name_then_same_id():
    available = [{"id": "sm35", "name": "Shining Legends"}, {"id": "sm6", "name": "Forbidden Light"},
                 {"id": "mcd21", "name": "McDonald's Collection 2021"}, {"id": "sv3pt5", "name": "151"},
                 {"id": "base1", "name": "Base"}]
    assert ptcg_set_for("sm3.5", "Shining Legends", available) == "sm35"
    assert ptcg_set_for("2021swsh", "McDonald's Collection 2021", available) == "mcd21"
    assert ptcg_set_for("sv03.5", "151", available) == "sv3pt5"
    assert ptcg_set_for("sm6", "Forbidden Light", available) == "sm6"
    assert ptcg_set_for("base1", "Base Set", available) == "base1"
    assert ptcg_set_for("tk-xy-n", "XY trainer Kit (Noivern)", available) is None


def test_matches_by_number():
    images = match_images([ours("sm3.5-1", "1"), ours("sm3.5-10", "10")], [ptcg("1"), ptcg("10"), ptcg("10a")])
    assert images["sm3.5-1"] == {"small": "https://img/set-1.png", "large": "https://img/set-1_hires.png"}
    assert images["sm3.5-10"]["small"] == "https://img/set-10.png"


def test_letter_variants_without_their_own_image_are_skipped():
    # Aquapolis 50a/50b: pokemontcg.io only has "50", which is neither of them.
    images = match_images([ours("ecard2-50a", "50a"), ours("ecard2-50b", "50b")], [ptcg("50")])
    assert images == {}


def test_ambiguous_numbers_are_skipped():
    assert match_images([ours("a-15", "15")], [ptcg("15", card_id="x"), ptcg("15", card_id="y")]) == {}


def test_matches_by_name_for_classic_collections():
    cards = [ours("cel25cc-CC001", "CC001", "Charizard"), ours("cel25cc-CC002", "CC002", "Venusaur")]
    theirs = [ptcg("4", "Charizard", "cel25c-4_A"), ptcg("15", "Venusaur", "cel25c-15_A1"), ptcg("15", "Claydol", "cel25c-15_A4")]
    images = match_images(cards, theirs, by_name=True)
    assert images["cel25cc-CC001"]["small"] == "https://img/cel25c-4_A.png"
    assert images["cel25cc-CC002"]["small"] == "https://img/cel25c-15_A1.png"


class FakePtcg:
    def __init__(self, sets, failing=()):
        self.sets = sets
        self.failing = set(failing)
        self.requested = []

    async def list_sets(self):
        return [{"id": sid, "name": sid} for sid in self.sets]

    async def get_set_cards(self, set_id):
        self.requested.append(set_id)
        if set_id in self.failing:
            raise RuntimeError("502")
        return self.sets[set_id]


class FakeStore:
    def __init__(self, missing):
        self.missing = missing
        self.saved = {}

    def set_names(self):
        return {}

    def cards_without_any_image(self):
        return list(self.missing)

    def upsert_cards(self, rows):
        self.saved.update({r["id"]: r for r in rows})


async def test_fill_saves_full_rows_with_fallbacks():
    store = FakeStore([ours("sm3.5-1", "1"), ours("sm3.5-2", "2"), ours("tk-xy-n-1", "1", set_id="tk-xy-n")])
    client = FakePtcg({"sm35": [ptcg("1")]})
    summary = await fill(client, store)
    row = store.saved["sm3.5-1"]
    assert row["set_id"] == "sm3.5" and row["local_id"] == "1"
    assert row["fallback_image_large"] == "https://img/set-1_hires.png"
    assert set(store.saved) == {"sm3.5-1"}
    assert summary.found == 1
    assert summary.not_found == 2
    assert summary.sets_not_on_ptcg == ["tk-xy-n"]


async def test_fill_keeps_going_when_a_set_fails():
    store = FakeStore([ours("sm3.5-1", "1"), ours("sm6-82", "82", set_id="sm6")])
    client = FakePtcg({"sm35": [ptcg("1")], "sm6": [ptcg("82")]}, failing={"sm35"})
    summary = await fill(client, store)
    assert summary.failed_sets == ["sm3.5"]
    assert set(store.saved) == {"sm6-82"}


async def test_fill_does_nothing_without_missing_cards():
    client = FakePtcg({})
    summary = await fill(client, FakeStore([]))
    assert summary.found == 0
    assert client.requested == []


def test_number_match_with_a_different_name_is_skipped():
    assert match_images([ours("sm3.5-1", "1", "Pikachu")], [ptcg("1", "Bulbasaur")]) == {}


def test_tcgcsv_matches_by_number_and_name_and_skips_doubts():
    from fallback_images import match_tcgcsv

    def product(name, number=None, pid=1):
        ext = [{"name": "Number", "value": number}] if number else []
        return {"name": name, "extendedData": ext, "imageUrl": f"https://cdn/product/{pid}_200w.jpg"}

    kit = [product("Fletchling", "1/30", 1), product("Swirlix (#1)", "1/30", 2),
           product("Metal Energy (#2)", "2/30", 3), product("Pidgeotto (#2)", "2/30", 4)]
    cards = [ours("w-1", "1", "Swirlix"), ours("b-2", "2", "Metal Energy")]
    assert match_tcgcsv(cards, kit) == {
        "w-1": {"small": "https://cdn/product/2_200w.jpg", "large": "https://cdn/product/2_400w.jpg"},
        "b-2": {"small": "https://cdn/product/3_200w.jpg", "large": "https://cdn/product/3_400w.jpg"}}
    energy = [product("Basic Grass Energy - 001", "1", 5), product("Basic Grass Energy - 009 (30th Celebration)", "009", 6)]
    assert match_tcgcsv([ours("e-1", "001", "Grass Energy")], energy)["e-1"]["small"].endswith("5_200w.jpg")
    alt = [product("Jolteon EX - 28a/83", "028a/083", 7)]
    assert "a-28a" in match_tcgcsv([ours("a-28a", "28a", "Jolteon-EX")], alt)
    mew = [product("Ancient Mew", "1", 8), product("Ancient Mew (Japanese Exclusive Print)", "1", 9)]
    assert match_tcgcsv([ours("m-1", "001", "Ancient Mew")], mew)["m-1"]["small"].endswith("8_200w.jpg")
    no_numbers = [product("Bulbasaur", None, 10), product("Bulbasaur (Blue Border)", None, 11), product("Potion (Bulbasaur)", None, 12)]
    assert match_tcgcsv([ours("f-1", "1", "Bulbasaur"), ours("f-33", "33", "Potion")], no_numbers) == {
        "f-1": {"small": "https://cdn/product/10_200w.jpg", "large": "https://cdn/product/10_400w.jpg"}}
