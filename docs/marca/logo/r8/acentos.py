"""Rodada 8b: o protótipo 08 (c estêncil, ciano) com o acento adaptado ao desenho do c.

    python3 docs/marca/logo/r8/acentos.py      (da pasta do projeto)

Saída: a01.svg … a08.svg e acentos.png (prancha) nesta pasta.
"""

import math
import re
from pathlib import Path

from prototipos import CX, CY, H, R, W, X, Y, c_redondo, f, rrect

HERE = Path(__file__).parent
BG, CARD, CREAM, GOLD = '#00B2C9', '#05272D', '#FFF4DC', '#FFD448'
STROKE = 42 - 19  # grossura do traço do c


def capsule(p1, p2, r):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * r, dx / L * r
    return (f'M{f((p1[0] + nx, p1[1] + ny))} L{f((p2[0] + nx, p2[1] + ny))} A{r},{r} 0 0 0 {f((p2[0] - nx, p2[1] - ny))} '
            f'L{f((p1[0] - nx, p1[1] - ny))} A{r},{r} 0 0 0 {f((p1[0] + nx, p1[1] + ny))} Z')


def along(c, deg, half):
    """Two points on a line through c at `deg` (accent leaning right = -60°)."""
    t = math.radians(deg)
    return (c[0] - math.cos(t) * half, c[1] - math.sin(t) * half), (c[0] + math.cos(t) * half, c[1] + math.sin(t) * half)


ACC_C = (156, 72)  # centro do acento (acima e à direita do c)
p1, p2 = along(ACC_C, -60, 15)
STENCIL = (f'<rect x="{CX - 3}" y="{CY - 46}" width="6" height="28" fill="{CARD}"/>'
           f'<rect x="{CX - 3}" y="{CY + 18}" width="6" height="28" fill="{CARD}"/>')
C = f'<path fill="{CREAM}" d="{c_redondo(gap=76)}"/>' + STENCIL


def bridge_on(p_a, p_b, frac=0.5, w=6, color=CARD):
    """A stencil bridge across a capsule, perpendicular to it."""
    m = (p_a[0] + (p_b[0] - p_a[0]) * frac, p_a[1] + (p_b[1] - p_a[1]) * frac)
    ang = math.degrees(math.atan2(p_b[1] - p_a[1], p_b[0] - p_a[0]))
    return f'<rect x="{m[0] - w / 2:.2f}" y="{m[1] - 20:.2f}" width="{w}" height="40" fill="{color}" transform="rotate({ang:.2f} {m[0]:.2f} {m[1]:.2f})"/>'


def arc_piece():
    """A piece of the ring itself (same radius and stroke), flung up to be the accent."""
    Ro, Ri, a0, a1 = 42, 19, -150, -110
    P = lambda rad, deg: (rad * math.cos(math.radians(deg)), rad * math.sin(math.radians(deg)))  # noqa: E731
    cap = (Ro - Ri) / 2
    d = (f'M{f(P(Ro, a0))} A{Ro},{Ro} 0 0 1 {f(P(Ro, a1))} A{cap},{cap} 0 0 1 {f(P(Ri, a1))} '
         f'A{Ri},{Ri} 0 0 0 {f(P(Ri, a0))} A{cap},{cap} 0 0 1 {f(P(Ro, a0))} Z')
    return f'<g transform="translate(186 98) rotate(28)"><path fill="{GOLD}" d="{d}"/></g>'


ACCENTS = [
    ('Cápsula do mesmo traço', f'<path fill="{GOLD}" d="{capsule(p1, p2, STROKE / 2)}"/>'),
    ('Cápsula com ponte de estêncil', f'<path fill="{GOLD}" d="{capsule(p1, p2, STROKE / 2)}"/>' + bridge_on(p1, p2)),
    ('Vazado na carta (mostra o ciano)', f'<path fill="{BG}" d="{capsule(p1, p2, STROKE / 2)}"/>'),
    ('Creme, da cor do c', f'<path fill="{CREAM}" d="{capsule(p1, p2, STROKE / 2)}"/>'),
    ('Creme com ponte de estêncil', f'<path fill="{CREAM}" d="{capsule(p1, p2, STROKE / 2)}"/>' + bridge_on(p1, p2)),
    ('Pílula curta e grossa', f'<path fill="{GOLD}" d="{capsule(*along(ACC_C, -60, 8), STROKE / 2 + 2)}"/>'),
    ('Ponta reta (corte de estêncil)', f'<g transform="rotate(30 {ACC_C[0]} {ACC_C[1]})"><rect x="{ACC_C[0] - STROKE / 2:.1f}" y="{ACC_C[1] - 17}" width="{STROKE}" height="34" fill="{GOLD}"/></g>'),
    ('Saindo da carta (sobre o ciano)', f'<path fill="{GOLD}" stroke="{BG}" stroke-width="6" d="{capsule(*along((176, 52), -60, 15), STROKE / 2)}"/>'),
]


def svg(name, acc, size=256):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="{size}" height="{size}">'
            f'<title>Collé · 08 · {name}</title><rect width="256" height="256" rx="57" fill="{BG}"/>'
            f'<g transform="translate(128 128) scale(1.12) translate(-128 -128)">'
            f'<path fill="{CARD}" d="{rrect(X, Y, W, H, R)}"/>{C}{acc}</g></svg>')


def main():
    cells = ''
    for i, (name, acc) in enumerate(ACCENTS, 1):
        s = svg(name, acc)
        (HERE / f'a{i:02d}.svg').write_text(s)
        sizes = ''.join(s.replace('width="256" height="256"', f'width="{z}" height="{z}"', 1) for z in (32, 16))
        cells += (f'<figure>{s.replace("width=\"256\" height=\"256\"", "width=\"200\" height=\"200\"", 1)}'
                  f'<figcaption><b>{i:02d}</b> {name}<span>{sizes}</span></figcaption></figure>')
    html = ('<!doctype html><html><head><meta charset="utf-8"><title>Collé, acentos</title><style>'
            'body{margin:0;background:#161616;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,system-ui,sans-serif}'
            'main{padding:48px 64px}h1{font-size:44px;margin:0 0 6px}p{color:#9a9a9a;font-weight:400;margin:0 0 32px}'
            '.g{display:grid;grid-template-columns:repeat(4,240px);gap:36px 48px}figure{margin:0}'
            'figcaption{margin-top:12px;display:flex;align-items:center;gap:8px;font-size:15px}'
            'figcaption span{margin-left:auto;display:flex;gap:6px;align-items:center}</style></head><body><main>'
            '<h1>Collé · o acento do 08</h1><p>O c estêncil fica igual; o acento muda para combinar com ele. Ao lado: 32 e 16 px.</p>'
            f'<div class="g">{cells}</div></main></body></html>')
    (HERE / 'acentos.html').write_text(html)
    print('ok')


if __name__ == '__main__':
    main()
