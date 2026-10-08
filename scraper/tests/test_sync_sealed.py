from sync_sealed import product_row, sealed_kind


def test_sealed_kind_keeps_the_agreed_types():
    assert sealed_kind("Mega Evolution Elite Trainer Box [Mega Gardevoir]") == "ETB"
    assert sealed_kind("Mega Evolution Pokemon Center Elite Trainer Box (Exclusive) [Mega Lucario]") == "ETB Pokémon Center"
    assert sealed_kind("Mega Evolution Enhanced Booster Box") == "Booster Box"
    assert sealed_kind("Mega Evolution Booster Bundle") == "Booster Bundle"
    assert sealed_kind("Mega Evolution 3 Pack Blister [Golduck]") == "Blister"
    assert sealed_kind("Mega Evolution Premium Checklane Blister [Tyranitar]") == "Blister"
    assert sealed_kind("Mega Heroes Mini Tin [Mega Latias]") == "Lata"
    assert sealed_kind("Mega Evolution Build & Battle Box") == "Build & Battle"
    assert sealed_kind("Pokemon TCG: Trainer's Toolkit (2024)") == "Trainer's Toolkit"
    assert sealed_kind("League Battle Deck [Zacian V]") == "Deck"
    assert sealed_kind("Mega Lucario ex Premium Collection") == "Caixa especial"
    for left_out in ("Mega Evolution Booster Box Case", "Mega Heroes Mini Tin Display", "Code Card - Mega Evolution Booster Pack",
                     "Mega Evolution Booster Pack", "Mega Evolution Sleeved Booster Pack Art Bundle [Set of 4]"):
        assert sealed_kind(left_out) is None, left_out


def test_product_row_converts_the_market_price():
    group = {"groupId": 24380, "name": "ME01: Mega Evolution", "publishedOn": "2025-09-26T00:00:00"}
    product = {"productId": 644298, "name": "Mega Evolution Booster Box", "extendedData": [{"name": "UPC", "value": "1"}],
               "imageUrl": "https://cdn/644298_200w.jpg", "url": "https://tcgplayer.com/p/644298"}
    row = product_row(product, group, {644298: 250.0}, 5.0, "2026-10-06")
    assert row["id"] == 644298 and row["kind"] == "Booster Box" and row["set_name"] == "ME01: Mega Evolution"
    assert row["released_on"] == "2025-09-26" and row["image_url"].endswith("_400w.jpg")
    assert (row["price_usd"], row["price_cents"], row["fx_date"]) == (250.0, 125000, "2026-10-06")
    assert product_row({**product, "extendedData": [{"name": "Number", "value": "1/2"}]}, group, {}, 5.0, "x") is None


def test_cut_white_removes_the_background_around_the_product_only():
    import io

    from PIL import Image

    from sync_sealed import cut_white

    img = Image.new("RGB", (40, 40), "white")
    img.paste((200, 30, 30), (10, 10, 30, 30))  # the box
    img.paste((255, 255, 255), (18, 18, 22, 22))  # white printed on the box: must stay
    out = Image.open(io.BytesIO(cut_white(_png(img))))
    assert out.mode == "RGBA" and out.size == (20, 20)  # trimmed to the product
    assert out.getpixel((0, 0))[3] == 255 and out.getpixel((10, 10)) == (255, 255, 255, 255)
    framed = Image.new("RGB", (40, 40), "white")
    framed.paste((200, 30, 30), (10, 10, 30, 30))
    corner = Image.open(io.BytesIO(cut_white(_png(framed), trim=False))).getpixel((0, 0))
    assert corner[3] == 0


def test_cut_white_keeps_white_cardboard_that_touches_the_photo_edge():
    import io

    from PIL import Image

    from sync_sealed import cut_white

    blister = Image.new("RGB", (60, 100), "white")  # tight photo: the card fills the width
    blister.paste((242, 242, 240), (0, 10, 60, 95))  # white cardboard, a shade darker than the backdrop
    blister.paste((30, 30, 160), (15, 30, 45, 80))  # the cards inside
    out = Image.open(io.BytesIO(cut_white(_png(blister), trim=False)))
    assert out.getpixel((2, 20))[3] == 255  # the cardboard stays
    assert out.getpixel((30, 3))[3] == 0  # the backdrop above goes


def test_cut_white_keeps_a_white_box_face_the_backdrop_leaks_into():
    import io

    from PIL import Image

    from sync_sealed import cut_white

    box = Image.new("RGB", (100, 100), "white")
    box.paste((200, 30, 30), (10, 10, 90, 90))  # the box outline...
    box.paste((255, 255, 255), (14, 14, 86, 86))  # ...with a pure white face
    box.paste((255, 255, 255), (10, 48, 14, 52))  # and a gap in the outline, open to the backdrop
    out = Image.open(io.BytesIO(cut_white(_png(box), trim=False)))
    assert out.getpixel((50, 30))[3] == 255  # the face stays (all but the gap's own rows)
    assert out.getpixel((5, 50))[3] == 0  # the backdrop goes


def test_cut_white_opens_the_hang_hole_of_a_blister():
    import io

    from PIL import Image

    from sync_sealed import cut_white

    blister = Image.new("RGB", (100, 100), "white")
    blister.paste((30, 30, 160), (10, 5, 90, 95))
    blister.paste((255, 255, 255), (40, 8, 60, 16))  # the hole to hang it, enclosed by the card
    blister.paste((255, 255, 255), (40, 60, 60, 70))  # white printed lower down: stays
    out = Image.open(io.BytesIO(cut_white(_png(blister), trim=False)))
    assert out.getpixel((50, 12))[3] == 0
    assert out.getpixel((50, 65))[3] == 255


def _png(img):
    import io

    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def test_miscellaneous_products_have_no_release_date():
    group = {"groupId": 2374, "name": "Miscellaneous Cards & Products", "publishedOn": "2026-10-06T00:00:00"}
    product = {"productId": 1, "name": "Pokemon TCG: Trainer's Toolkit (2025)", "extendedData": [], "imageUrl": None, "url": None}
    assert product_row(product, group, {}, 5.0, "x")["released_on"] is None
