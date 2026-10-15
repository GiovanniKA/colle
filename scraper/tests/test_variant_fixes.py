from variant_fixes import missing_variants


def test_missing_variants_are_the_tcgplayer_ones_the_catalog_lacks():
    card = {"tcgplayer": {"prices": {"holofoil": {"market": 3.1}, "reverseHolofoil": {"market": 2.0}}}}
    assert missing_variants({"normal"}, card) == {"holo", "reverse"}
    assert missing_variants({"holo", "reverse"}, card) == set()
    assert missing_variants({"normal"}, {"tcgplayer": None}) == set()
