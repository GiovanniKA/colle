import pytest

from catalog import (
    card_to_row,
    is_pocket_series,
    normalize_name,
    number_key,
    number_sort,
    set_to_row,
)

NORMALIZE_VECTORS = [
    ("Charizard ex", "charizard ex"),
    ("Flabébé", "flabebe"),
    ("Farfetch’d", "farfetchd"),
    ("Farfetch'd", "farfetchd"),
    ("  Mr.  Mime ", "mr mime"),
    ("Porygon-Z", "porygon z"),
    ("Ho-Oh", "ho oh"),
    ("Type: Null", "type null"),
    ("Nidoran♀", "nidoran♀"),
]

VARIANT_KEYS = ["has_normal", "has_holo", "has_reverse", "has_first_edition", "has_w_promo"]


@pytest.mark.parametrize("raw,expected", NORMALIZE_VECTORS)
def test_normalize_name(raw, expected):
    assert normalize_name(raw) == expected


@pytest.mark.parametrize(
    "raw,expected",
    [("004", "4"), ("199", "199"), ("TG01", "TG01"), ("swsh050", "SWSH050"), ("000", "0")],
)
def test_number_key(raw, expected):
    assert number_key(raw) == expected


@pytest.mark.parametrize(
    "raw,expected",
    [("004", 4), ("199", 199), ("TG01", 1), ("SWSH050", 50), ("XY-P", None)],
)
def test_number_sort(raw, expected):
    assert number_sort(raw) == expected


def test_pocket_series():
    assert is_pocket_series("tcgp")
    assert not is_pocket_series("sv")


def test_card_to_row_charizard_151(load):
    row = card_to_row(load("card_sv03.5-199.json"))
    assert row["id"] == "sv03.5-199"
    assert row["set_id"] == "sv03.5"
    assert row["local_id"] == "199"
    assert row["number_key"] == "199"
    assert row["number_sort"] == 199
    assert row["name"] == "Charizard ex"
    assert row["name_search"] == "charizard ex"
    assert row["category"] == "Pokemon"
    assert row["has_holo"] is True
    assert row["has_normal"] is row["has_reverse"] is row["has_first_edition"] is row["has_w_promo"] is False
    assert row["rarity"] == "Special illustration rare"
    assert row["image_url"] == "https://assets.tcgdex.net/en/sv/sv03.5/199"


def test_card_to_row_first_edition(load):
    assert card_to_row(load("card_base1-4.json"))["has_first_edition"] is True


def test_card_to_row_missing_optional_fields(load):
    card = load("card_sv03.5-199.json")
    del card["image"], card["rarity"], card["variants"]
    row = card_to_row(card)
    assert row["image_url"] is None
    assert row["rarity"] is None
    assert not any(row[k] for k in VARIANT_KEYS)


def test_set_to_row(load):
    row = set_to_row(load("set_sv03.5.json"))
    assert row == {
        **row,
        "id": "sv03.5",
        "name": "151",
        "series_id": "sv",
        "series_name": "Scarlet & Violet",
        "release_date": "2023-09-22",
        "card_count_official": 165,
        "card_count_total": 207,
    }
    assert "cards" not in row


def test_card_to_row_decodes_symbol_numbers(load):
    card = load("card_sv03.5-199.json")
    card["id"], card["localId"] = "exu-%3F", "%3F"
    row = card_to_row(card)
    assert row["id"] == "exu-%3F"
    assert row["local_id"] == "?"
    assert row["number_key"] == "?"


def test_card_to_row_rarity_none_text_is_empty(load):
    card = load("card_sv03.5-199.json")
    card["rarity"] = "None"
    assert card_to_row(card)["rarity"] is None


def test_card_to_row_applies_variant_fixes():
    card = {"id": "bw4-27", "localId": "27", "name": "Articuno", "set": {"id": "bw4"}, "variants": {"normal": True}}
    row = card_to_row(card)
    assert (row["has_normal"], row["has_holo"], row["has_reverse"]) == (False, True, True)
