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


def test_plain_photo_keeps_white_packaging_and_trims_only_the_outer_margin():
    import io

    from PIL import Image, ImageDraw

    from sync_sealed import plain_photo

    # 1000×1000 white backdrop; a box at 300..700 with a pure-white lid (the part a cut-out lost).
    img = Image.new("RGB", (1000, 1000), "white")
    draw = ImageDraw.Draw(img)
    draw.rectangle((300, 300, 700, 700), fill=(200, 30, 40), outline=(120, 120, 120), width=3)
    draw.rectangle((303, 303, 697, 380), fill="white")
    out = Image.open(io.BytesIO(plain_photo(_png(img))))
    assert out.format == "JPEG" and out.mode == "RGB"
    assert 400 < out.width < 460 and 400 < out.height < 460  # the box plus 4% of air on each side
    lid = out.getpixel((out.width // 2, round(out.height * 0.15)))
    assert min(lid) > 240  # the white lid is still there, white
    assert max(Image.open(io.BytesIO(plain_photo(_png(img), max_side=200))).size) <= 200


def _png(img):
    import io

    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def test_miscellaneous_products_have_no_release_date():
    group = {"groupId": 2374, "name": "Miscellaneous Cards & Products", "publishedOn": "2026-10-06T00:00:00"}
    product = {"productId": 1, "name": "Pokemon TCG: Trainer's Toolkit (2025)", "extendedData": [], "imageUrl": None, "url": None}
    assert product_row(product, group, {}, 5.0, "x")["released_on"] is None
