"""Rodada 9: 20 designs a partir do 08 (c estêncil + acento).

    python3 docs/marca/logo/r9/designs.py      (da pasta do projeto)

10 variações de cor do 08 · 5 parecidos (o estêncil em outros lugares) · 5 totalmente novos.
Regras: carta + c claro + acento, fundo sólido saturado, ângulos limpos, sem faísca, legível em 16 px.
Saída: d01.svg … d20.svg e designs.png (prancha) nesta pasta.
"""

import math
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'r8'))
from prototipos import CX, CY, H, R, W, X, Y, c_redondo, f, rrect  # noqa: E402

STROKE = 23


def capsule(p1, p2, r):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * r, dx / L * r
    return (f'M{f((p1[0] + nx, p1[1] + ny))} L{f((p2[0] + nx, p2[1] + ny))} A{r},{r} 0 0 0 {f((p2[0] - nx, p2[1] - ny))} '
            f'L{f((p1[0] - nx, p1[1] - ny))} A{r},{r} 0 0 0 {f((p1[0] + nx, p1[1] + ny))} Z')


def along(c, deg, half):
    t = math.radians(deg)
    return (c[0] - math.cos(t) * half, c[1] - math.sin(t) * half), (c[0] + math.cos(t) * half, c[1] + math.sin(t) * half)


def bridge(p_a, p_b, color, w=6, frac=0.5):
    m = (p_a[0] + (p_b[0] - p_a[0]) * frac, p_a[1] + (p_b[1] - p_a[1]) * frac)
    ang = math.degrees(math.atan2(p_b[1] - p_a[1], p_b[0] - p_a[0]))
    return f'<rect x="{m[0] - w / 2:.2f}" y="{m[1] - 20:.2f}" width="{w}" height="40" fill="{color}" transform="rotate({ang:.2f} {m[0]:.2f} {m[1]:.2f})"/>'


ACC_C = (156, 72)
A1, A2 = along(ACC_C, -60, 15)


def c_stencil(fill, gapcolor, bridges=((-90,), (90,)), R_=42, r_=19, cx=CX, cy=CY):
    """The stencil c: round ring with bridges (gaps) at the given angles."""
    from prototipos import c_redondo as cr
    import prototipos as pr
    old = pr.CX, pr.CY
    pr.CX, pr.CY = cx, cy
    d = cr(R=R_, r=r_, gap=76)
    pr.CX, pr.CY = old
    out = f'<path fill="{fill}" d="{d}"/>'
    for (deg,) in bridges:
        t = math.radians(deg)
        mx, my = cx + (R_ + r_) / 2 * math.cos(t), cy + (R_ + r_) / 2 * math.sin(t)
        out += f'<rect x="{mx - 3:.2f}" y="{my - 16:.2f}" width="6" height="32" fill="{gapcolor}" transform="rotate({deg + 90:.2f} {mx:.2f} {my:.2f})"/>'
    return out


def acc(kind, color, card, bg):
    if kind == 'capsula':
        return f'<path fill="{color}" d="{capsule(A1, A2, STROKE / 2)}"/>'
    if kind == 'ponte':
        return f'<path fill="{color}" d="{capsule(A1, A2, STROKE / 2)}"/>' + bridge(A1, A2, card)
    if kind == 'pilula':
        return f'<path fill="{color}" d="{capsule(*along(ACC_C, -60, 8), STROKE / 2 + 2)}"/>'
    if kind == 'reta':
        return (f'<g transform="rotate(30 {ACC_C[0]} {ACC_C[1]})"><rect x="{ACC_C[0] - STROKE / 2:.1f}" y="{ACC_C[1] - 17}" '
                f'width="{STROKE}" height="34" fill="{color}"/></g>')
    if kind == 'saindo':
        return f'<path fill="{color}" stroke="{bg}" stroke-width="6" d="{capsule(*along((176, 52), -60, 15), STROKE / 2)}"/>'
    raise ValueError(kind)


def tile(bg, inner, size=256):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="{size}" height="{size}">'
            f'<rect width="256" height="256" rx="57" fill="{bg}"/>'
            f'<g transform="translate(128 128) scale(1.12) translate(-128 -128)">{inner}</g></svg>')


def v08(bg, card, cfill, acolor, kind):
    return tile(bg, f'<path fill="{card}" d="{rrect(X, Y, W, H, R)}"/>' + c_stencil(cfill, card) + acc(kind, acolor, card, bg))


# --- 1) 10 variações de cor do 08 -----------------------------------------------------------
VARS = [
    ('Ciano · c branco · acento coral', v08('#00B2C9', '#05272D', '#FFFFFF', '#FF5A4E', 'ponte')),
    ('Ciano fundo · c amarelo · acento branco', v08('#00B2C9', '#05272D', '#FFD448', '#FFFFFF', 'capsula')),
    ('Lima · c creme · acento magenta', v08('#C6F432', '#15210A', '#FFF4DC', '#FF3B7B', 'ponte')),
    ('Azul · c creme · acento amarelo', v08('#2D6BFF', '#0A1638', '#FFF4DC', '#FFD448', 'pilula')),
    ('Coral · c creme · acento ciano', v08('#FF5A4E', '#22090A', '#FFF4DC', '#2EE6F2', 'ponte')),
    ('Girassol · c creme · acento ciano', v08('#FFC21A', '#1A1407', '#FFF4DC', '#00B2C9', 'reta')),
    ('Violeta · c creme · acento lima', v08('#6E3BFF', '#140B33', '#FFF4DC', '#C6F432', 'ponte')),
    ('Ciano · c ciano-claro · acento amarelo', v08('#00B2C9', '#05272D', '#B9F4FA', '#FFD448', 'saindo')),
    ('Verde · c creme · acento laranja', v08('#0DB06E', '#06261A', '#FFF4DC', '#FF7A1A', 'ponte')),
    ('Magenta · c creme · acento amarelo', v08('#E6197A', '#26061A', '#FFF4DC', '#FFD448', 'capsula')),
]


# --- 2) 5 parecidos: o estêncil em outros lugares --------------------------------------------
def s1():  # more stencil: three bridges
    bg, card = '#00B2C9', '#05272D'
    return tile(bg, f'<path fill="{card}" d="{rrect(X, Y, W, H, R)}"/>' +
                c_stencil('#FFF4DC', card, bridges=((-90,), (90,), (180,))) + acc('ponte', '#FFD448', card, bg))


def s2():  # no card: big stencil c on the background, accent above
    bg = '#00B2C9'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><rect width="256" height="256" rx="57" fill="{bg}"/>'
            f'<g transform="translate(128 140) scale(1.75) translate(-124 -140)">{c_stencil("#05272D", bg)}</g>'
            f'<path fill="#FFF4DC" d="{capsule(*along((176, 62), -60, 18), 14)}"/>{bridge(*along((176, 62), -60, 18), bg, w=7)}</svg>')


def s3():  # the card itself is cut by a stencil bridge (top piece + body)
    bg, card = '#2D6BFF', '#0A1638'
    cut = f'<rect x="{X - 4}" y="{Y + 42}" width="{W + 8}" height="7" fill="{bg}"/>'
    return tile(bg, f'<path fill="{card}" d="{rrect(X, Y, W, H, R)}"/>{cut}' + c_stencil('#FFF4DC', card) + acc('reta', '#FFD448', card, bg))


def s4():  # card outline (frame) with the stencil c inside
    bg, ink = '#FF5A4E', '#22090A'
    frame = f'<path fill="{ink}" fill-rule="evenodd" d="{rrect(X, Y, W, H, R)} {rrect(X + 12, Y + 12, W - 24, H - 24, R - 10)}"/>'
    return tile(bg, frame + c_stencil(ink, bg) + acc('pilula', '#FFF4DC', ink, bg))


def s5():  # stencil c whose top half is offset: the "pull" of a card
    bg, card = '#C6F432', '#15210A'
    c = c_stencil('#FFF4DC', card)
    return tile(bg, f'<path fill="{card}" d="{rrect(X, Y, W, H, R)}"/>'
                f'<clipPath id="top"><rect x="0" y="0" width="256" height="{CY}"/></clipPath><clipPath id="bot"><rect x="0" y="{CY}" width="256" height="200"/></clipPath>'
                f'<g clip-path="url(#top)" transform="translate(8 0)">{c}</g><g clip-path="url(#bot)">{c}</g>' + acc('capsula', '#FF3B7B', card, bg))


SIMILAR = [('Estêncil com três pontes', s1()), ('Só o c estêncil, sem carta', s2()), ('A carta cortada em estêncil', s3()),
           ('Moldura da carta + c estêncil', s4()), ('Metade de cima deslocada (puxar a carta)', s5())]


# --- 3) 5 totalmente novos (mesmas regras: carta + c claro + acento, fundo saturado) ---------------
def n1():  # C built from three cards: a tall one on the left, two lying cards at top and bottom
    bg = '#FFC21A'
    tall = f'<path fill="#1A1407" d="{rrect(58, 46, 64, 164, 18)}"/>'
    lying = ''.join(f'<path fill="#FFF4DC" stroke="{bg}" stroke-width="7" d="{rrect(96, y, 104, 60, 16)}"/>' for y in (46, 150))
    return tile(bg, '<g transform="translate(0 14) scale(.92) translate(10 0)">' + tall + lying + '</g>'
                + f'<path fill="#E8452C" d="{capsule(*along((196, 40), -60, 10), 9)}"/>')


def n2():  # a sleeve shaped like a C holding a card: collecting
    bg, ink = '#0DB06E', '#06261A'
    sleeve = (f'<path fill="{ink}" fill-rule="evenodd" d="{rrect(62, 54, 132, 152, 30)} M120,94 H194 V166 H120 A20,20 0 0 1 100,146 V114 A20,20 0 0 1 120,94 Z"/>')
    card = f'<path fill="#FFF4DC" d="{rrect(118, 104, 52, 52, 10)}"/>'
    return tile(bg, sleeve + card + f'<path fill="#FFD448" d="{capsule(*along((168, 62), -60, 12), 10)}"/>')


def n3():  # big bold c with a small card as the accent
    bg = '#6E3BFF'
    import prototipos as pr
    old = pr.CX, pr.CY
    pr.CX, pr.CY = 120, 148
    c = c_redondo(R=62, r=30, gap=76)
    pr.CX, pr.CY = old
    acc_card = f'<g transform="rotate(30 172 64)"><path fill="#C6F432" d="{rrect(154, 40, 36, 50, 8)}"/></g>'
    return tile(bg, f'<path fill="#FFF4DC" d="{c}"/>{acc_card}')


def n4():  # two cards in a fan, the c spans both
    bg, card = '#E6197A', '#26061A'
    back = f'<g transform="rotate(-12 128 220)"><path fill="#7A0A3E" d="{rrect(X, Y, W, H, R)}"/></g>'
    return tile(bg, back + f'<path fill="{card}" d="{rrect(X + 10, Y + 6, W, H, R)}"/>' + c_stencil('#FFF4DC', card, cx=CX + 10, cy=CY + 6)
                + acc('ponte', '#FFD448', card, bg).replace('156', '166'))


def n5():  # a big cream c biting a dark card: the card goes into the collection
    bg = '#FF7A1A'
    import prototipos as pr
    old = pr.CX, pr.CY
    pr.CX, pr.CY = 118, 136
    c = c_redondo(R=70, r=34, gap=84)
    pr.CX, pr.CY = old
    card = f'<g transform="rotate(-15 168 136)"><path fill="#2A1003" stroke="{bg}" stroke-width="7" d="{rrect(142, 100, 54, 76, 11)}"/></g>'
    return tile(bg, f'<path fill="#FFF4DC" d="{c}"/>' + card + f'<path fill="#FFF4DC" d="{capsule(*along((170, 44), -60, 12), 10)}"/>')


NEW = [('C de três cartas', n1()), ('Capinha em C guardando a carta', n2()), ('c grande com a carta de acento', n3()),
       ('Duas cartas em leque', n4()), ('c mordendo a carta', n5())]


def main():
    groups = [('Variações de cor do 08', VARS), ('Parecidos, mas diferentes', SIMILAR), ('Totalmente novos', NEW)]
    n, html_groups = 0, ''
    for title, items in groups:
        cells = ''
        for name, s in items:
            n += 1
            (HERE / f'd{n:02d}.svg').write_text(s)
            big = s.replace('width="256" height="256"', 'width="180" height="180"', 1)
            sm = ''.join(s.replace('width="256" height="256"', f'width="{z}" height="{z}"', 1) for z in (32, 16))
            cells += f'<figure>{big}<figcaption><b>{n:02d}</b> {name}<span>{sm}</span></figcaption></figure>'
        html_groups += f'<h2>{title}</h2><div class="g">{cells}</div>'
    html = ('<!doctype html><html><head><meta charset="utf-8"><title>Collé, rodada 9</title><style>'
            'body{margin:0;background:#161616;color:#fff;font:600 15px -apple-system,BlinkMacSystemFont,system-ui,sans-serif}'
            'main{padding:40px 56px}h1{font-size:40px;margin:0 0 4px}h2{font-size:22px;margin:28px 0 14px;color:#cfcfcf}'
            '.g{display:grid;grid-template-columns:repeat(5,200px);gap:26px 40px}figure{margin:0}'
            'figcaption{margin-top:10px;display:flex;align-items:flex-start;gap:6px;line-height:1.25}'
            'figcaption span{margin-left:auto;display:flex;gap:5px;align-items:center;flex-shrink:0}</style></head><body><main>'
            f'<h1>Collé · 20 designs</h1>{html_groups}</main></body></html>')
    (HERE / 'designs.html').write_text(html)
    print('ok', n)


if __name__ == '__main__':
    main()
