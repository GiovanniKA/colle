"""Rodada 8: 10 protótipos rápidos do B (carta + c + acento lapidado), variando o desenho do c e a paleta.

    python3 docs/marca/logo/r8/prototipos.py      (da pasta do projeto)

Regra desta rodada (dono, 16/10): o c claro, a carta escura, o fundo de cor sólida e saturada (como as
referências), o acento lapidado do conceito C da rodada 7. A paleta da marca pode mudar: é teste.
Saída: p01.svg … p10.svg (ícone de app 256, com fundo) nesta pasta.
"""

import math
from pathlib import Path

HERE = Path(__file__).parent
f = lambda p: f'{p[0]:.2f},{p[1]:.2f}'  # noqa: E731

# Carta (de pé, proporção de carta) dentro do ícone.
X, Y, W, H, R = 74, 46, 108, 164, 22
CX, CY = 124, 140  # centro do c (um pouco à esquerda: o acento fica à direita)


def rrect(x, y, w, h, r):
    return (f'M{x + r},{y} H{x + w - r} A{r},{r} 0 0 1 {x + w},{y + r} V{y + h - r} A{r},{r} 0 0 1 {x + w - r},{y + h} '
            f'H{x + r} A{r},{r} 0 0 1 {x},{y + h - r} V{y + r} A{r},{r} 0 0 1 {x + r},{y} Z')


def P(cx, cy, rx, ry, deg):
    t = math.radians(deg)
    return (cx + rx * math.cos(t), cy + ry * math.sin(t))


# --- Desenhos do c ---------------------------------------------------------------------------
def c_redondo(R=42, r=19, gap=80, rx_scale=1.0):
    """Anel com pontas redondas (o c do B)."""
    a = gap / 2
    o1, o2 = P(CX, CY, R * rx_scale, R, -a), P(CX, CY, R * rx_scale, R, a)
    i1, i2 = P(CX, CY, r * rx_scale, r, -a), P(CX, CY, r * rx_scale, r, a)
    cap = (R - r) / 2
    return (f'M{f(o1)} A{R * rx_scale},{R} 0 1 0 {f(o2)} A{cap},{cap} 0 0 0 {f(i2)} '
            f'A{r * rx_scale},{r} 0 1 1 {f(i1)} A{cap},{cap} 0 0 0 {f(o1)} Z')


def c_reto(R=42, r=19, gap=80, rx_scale=1.0):
    """Anel com as pontas cortadas na horizontal (estilo Futura)."""
    a = gap / 2
    yt, yb = CY - R * math.sin(math.radians(a)), CY + R * math.sin(math.radians(a))
    xo = lambda y, rad: CX + math.sqrt(max(rad * rad - (y - CY) ** 2, 0)) * rx_scale  # noqa: E731
    o1, o2 = (xo(yt, R), yt), (xo(yb, R), yb)
    i1, i2 = (xo(yt, r), yt), (xo(yb, r), yb)
    if abs(yt - CY) >= r:  # the cut is above the counter: square end
        i1, i2 = (CX, yt), (CX, yb)
    return (f'M{f(o1)} A{R * rx_scale},{R} 0 1 0 {f(o2)} L{f(i2)} A{r * rx_scale},{r} 0 1 1 {f(i1)} Z')


def c_diagonal(R=42, r=19, gap=70):
    """Anel com as pontas cortadas em diagonal (radial)."""
    a = gap / 2
    return (f'M{f(P(CX, CY, R, R, -a))} A{R},{R} 0 1 0 {f(P(CX, CY, R, R, a))} L{f(P(CX, CY, r, r, a))} '
            f'A{r},{r} 0 1 1 {f(P(CX, CY, r, r, -a))} Z')


def c_quadrado(s=84, t=24, rr=22):
    """c quadrado de cantos redondos, aberto à direita (estilo Keyfort)."""
    x0, y0 = CX - s / 2, CY - s / 2
    outer = (f'M{x0 + s},{y0} H{x0 + rr} A{rr},{rr} 0 0 0 {x0},{y0 + rr} V{y0 + s - rr} A{rr},{rr} 0 0 0 {x0 + rr},{y0 + s} '
             f'H{x0 + s} V{y0 + s - t} H{x0 + t + 8} A8,8 0 0 1 {x0 + t},{y0 + s - t - 8} V{y0 + t + 8} '
             f'A8,8 0 0 1 {x0 + t + 8},{y0 + t} H{x0 + s} Z')
    return outer


def c_contraste(R=44, r=24, gap=78, shift=7):
    """Contraste de traço (grosso à esquerda, fino em cima e embaixo): miolo deslocado para a direita."""
    a = gap / 2
    icx = CX + shift
    o1, o2 = P(CX, CY, R, R, -a), P(CX, CY, R, R, a)
    i1, i2 = P(icx, CY, r, r, -a + 4), P(icx, CY, r, r, a - 4)
    return f'M{f(o1)} A{R},{R} 0 1 0 {f(o2)} L{f(i2)} A{r},{r} 0 1 1 {f(i1)} Z'


def c_estencil():
    """O c redondo com dois cortes de estêncil (como letreiro de caixa de colecionador)."""
    return c_redondo(gap=76)


def c_bola(R=42, r=19, gap=84):
    """Anel com uma bolinha na ponta de cima (estilo Tinkertrail)."""
    base = c_diagonal(R, r, gap)
    bc = P(CX, CY, (R + r) / 2, (R + r) / 2, -gap / 2 + 4)
    br = (R - r) / 2 + 5
    return base + f' M{bc[0] + br:.2f},{bc[1]:.2f} A{br},{br} 0 1 0 {bc[0] - br:.2f},{bc[1]:.2f} A{br},{br} 0 1 0 {bc[0] + br:.2f},{bc[1]:.2f} Z'


def accent(cx=154, cy=70, L=24, d=30, axis=-60):
    """A lasca lapidada (acento agudo) com ângulos limpos: arestas a 90° e 150°."""
    ax, dd = math.radians(axis), math.radians(d)
    tip = (cx + L * math.cos(ax), cy + L * math.sin(ax))
    tail = (cx - L * math.cos(ax), cy - L * math.sin(ax))
    w = L * math.tan(dd)
    n = (-math.sin(ax), math.cos(ax))
    return 'M' + ' L'.join(f(p) for p in (tip, (cx + n[0] * w, cy + n[1] * w), tail, (cx - n[0] * w, cy - n[1] * w))) + ' Z'


# --- 10 protótipos: (nome, desenho do c, extra, fundo, carta, c, acento) -----------------------
PROTOS = [
    ('Âmbar · redondo', c_redondo(), '', '#F5A900', '#16110A', '#FFF4DC', '#E8452C'),
    ('Rosa · pontas retas', c_reto(R=43, r=16, gap=76), '', '#FF3B7B', '#1A0F2E', '#FFF4DC', '#FFC93C'),
    ('Cobalto · quadrado', c_quadrado(), '', '#3A2EFF', '#0D0A33', '#FFF4DC', '#FFC93C'),
    ('Esmeralda · diagonal', c_diagonal(), '', '#11A36A', '#062A1C', '#FFF4DC', '#FFD448'),
    ('Laranja · contraste', c_contraste(), '', '#FF5A1F', '#1A0D05', '#FFF4DC', '#FFD448'),
    ('Violeta · itálico', c_redondo(), 'skew', '#7A2BFF', '#150A2E', '#FFF4DC', '#FFC93C'),
    ('Tomate · condensado', c_reto(R=44, r=21, gap=72, rx_scale=0.78), '', '#EC4A2C', '#1A0B07', '#FFF4DC', '#FFD448'),
    ('Ciano · estêncil', c_estencil(), 'stencil', '#00B2C9', '#05272D', '#FFF4DC', '#FFD448'),
    ('Ouro · bolinha', c_bola(), '', '#E2A419', '#120D05', '#FFF4DC', '#E8452C'),
    ('Vinho · fino', c_redondo(R=42, r=27, gap=84), '', '#8C1D3B', '#2A0712', '#FFF4DC', '#F5C04A'),
]


def svg(name, cpath, extra, bg, card, ccol, acc, size=256):
    c_svg = f'<path fill="{ccol}" d="{cpath}"/>'
    if extra == 'skew':
        c_svg = f'<g transform="translate({CX * 0.21:.1f} 0) skewX(-12)">{c_svg}</g>'
    if extra == 'stencil':  # two bars of card colour cut the ring (stencil bridges)
        c_svg += (f'<rect x="{CX - 3}" y="{CY - 46}" width="6" height="28" fill="{card}"/>'
                  f'<rect x="{CX - 3}" y="{CY + 18}" width="6" height="28" fill="{card}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="{size}" height="{size}">'
            f'<title>Collé · {name}</title><rect width="256" height="256" rx="57" fill="{bg}"/>'
            f'<g transform="translate(128 128) scale(1.12) translate(-128 -128)">'
            f'<path fill="{card}" d="{rrect(X, Y, W, H, R)}"/>{c_svg}<path fill="{acc}" d="{accent()}"/></g></svg>')


def main():
    for i, (name, cpath, extra, bg, card, ccol, acc) in enumerate(PROTOS, 1):
        (HERE / f'p{i:02d}.svg').write_text(svg(name, cpath, extra, bg, card, ccol, acc))
    print('ok')


if __name__ == '__main__':
    main()
