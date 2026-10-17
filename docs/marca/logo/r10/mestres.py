"""Rodada 10: competição entre duas equipes. Desenhos-mestre em preto (256×256, sem fundo).

    python3 docs/marca/logo/r10/mestres.py      (da pasta do projeto)

Equipe Moldura (conceito 14): contorno grosso de carta + c estêncil centralizado, sem acento.
Equipe Leque (conceito 19): duas cartas em leque, c estêncil vazado na carta da frente.
Saída: moldura-v1..v3.svg, leque-v1..v3.svg.

Construção (grade de 4 unidades, ângulos de 0/15/90°, raios reaproveitados):
- carta: retângulo 128×192 (proporção de carta ~2:3), raio 28, centrada no quadro;
- c estêncil: anel com raio externo R e interno r, abertura de 76° à direita, pontas redondas,
  duas pontes de 8 unidades em cima e embaixo (as "ligações" de um estêncil de pintura).
"""

import math
from pathlib import Path

HERE = Path(__file__).parent
f = lambda p: f'{p[0]:.2f},{p[1]:.2f}'  # noqa: E731


def rrect(x, y, w, h, r):
    return (f'M{x + r},{y} H{x + w - r} A{r},{r} 0 0 1 {x + w},{y + r} V{y + h - r} A{r},{r} 0 0 1 {x + w - r},{y + h} '
            f'H{x + r} A{r},{r} 0 0 1 {x},{y + h - r} V{y + r} A{r},{r} 0 0 1 {x + r},{y} Z')


def stencil_c(cx, cy, R, r, gap=76, bridge=8):
    """The stencil c as filled pieces: a ring open on the right (round terminals), cut by two
    vertical bridges of constant width at the top and bottom (parallel sides, like a real stencil)."""
    a = gap / 2
    cap = (R - r) / 2
    P = lambda rad, deg: (cx + rad * math.cos(math.radians(deg)), cy + rad * math.sin(math.radians(deg)))  # noqa: E731
    hb = bridge / 2
    on = lambda rad, sx, sy: (cx + sx * hb, cy + sy * math.sqrt(rad * rad - hb * hb))  # noqa: E731  point at x = cx ± hb
    # piece 1: top terminal → left of top bridge; piece 2: left side; piece 3: right of bottom bridge → bottom terminal
    p1 = (f'M{f(P(R, -a))} A{R},{R} 0 0 0 {f(on(R, 1, -1))} L{f(on(r, 1, -1))} A{r},{r} 0 0 1 {f(P(r, -a))} '
          f'A{cap},{cap} 0 0 0 {f(P(R, -a))} Z')
    p2 = (f'M{f(on(R, -1, -1))} A{R},{R} 0 0 0 {f(on(R, -1, 1))} L{f(on(r, -1, 1))} A{r},{r} 0 0 1 {f(on(r, -1, -1))} Z')
    p3 = (f'M{f(on(R, 1, 1))} A{R},{R} 0 0 0 {f(P(R, a))} A{cap},{cap} 0 0 0 {f(P(r, a))} A{r},{r} 0 0 1 {f(on(r, 1, 1))} Z')
    return f'{p1} {p2} {p3}'


def svg(title, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" '
            f'aria-labelledby="t"><title id="t">{title}</title>{body}</svg>')


CARD = (64, 32, 128, 192, 28)


# --- Equipe Moldura ---------------------------------------------------------------------------
def moldura(t, R, r, stencil_frame=False):
    x, y, w, h, rad = CARD
    frame = f'{rrect(x, y, w, h, rad)} {rrect(x + t, y + t, w - 2 * t, h - 2 * t, max(rad - t, 4))}'
    body = f'<path fill="#000" fill-rule="evenodd" d="{frame}"/>'
    if stencil_frame:  # the frame cut by the same 8-unit bridges as the c: two brackets, one stencil system
        ri = max(rad - t, 4)
        left = (f'M124,{y} H{x + rad} A{rad},{rad} 0 0 0 {x},{y + rad} V{y + h - rad} A{rad},{rad} 0 0 0 {x + rad},{y + h} '
                f'H124 V{y + h - t} H{x + t + ri} A{ri},{ri} 0 0 1 {x + t},{y + h - t - ri} V{y + t + ri} '
                f'A{ri},{ri} 0 0 1 {x + t + ri},{y + t} H124 Z')
        mirror = lambda d: __import__('re').sub(r'(?<=[MHLA ])(\d+(?:\.\d+)?)(?=,)', lambda m: f'{256 - float(m.group(1)):g}', d)
        right = (f'M132,{y} H{256 - x - rad} A{rad},{rad} 0 0 1 {256 - x},{y + rad} V{y + h - rad} A{rad},{rad} 0 0 1 {256 - x - rad},{y + h} '
                 f'H132 V{y + h - t} H{256 - x - t - ri} A{ri},{ri} 0 0 0 {256 - x - t},{y + h - t - ri} V{y + t + ri} '
                 f'A{ri},{ri} 0 0 0 {256 - x - t - ri},{y + t} H132 Z')
        body = f'<path fill="#000" d="{left} {right}"/>'
    return body + f'<path fill="#000" d="{stencil_c(128, 128, R, r)}"/>'


# --- Equipe Leque ------------------------------------------------------------------------------
def leque(back_rot, front_rot, R, r, gap=8, three=False):
    x, y, w, h, rad = 74, 40, 116, 172, 26
    piv = (128, 236)
    def card(rot, grow=0):
        return f'<path d="{rrect(x - grow, y - grow, w + 2 * grow, h + 2 * grow, rad + grow)}" transform="rotate({rot} {piv[0]} {piv[1]})"/>'
    backs = [back_rot] + ([-back_rot] if three else [])
    mask = (f'<defs><mask id="g"><rect width="256" height="256" fill="white"/><g fill="black">{card(front_rot, gap)}</g></mask></defs>')
    back = f'<g fill="#000" mask="url(#g)">{"".join(card(b) for b in backs)}</g>'
    cx, cy = 128, 126
    # front card with the stencil c as a real hole (pieces of the c subtracted with evenodd)
    front = (f'<path fill="#000" fill-rule="evenodd" transform="rotate({front_rot} {piv[0]} {piv[1]})" '
             f'd="{rrect(x, y, w, h, rad)} {stencil_c(cx, cy, R, r)}"/>')
    return mask + back + front


VERSIONS = {
    'moldura-v1': ('Moldura v1: contorno 14 + c estêncil', moldura(14, 46, 22)),
    'moldura-v2': ('Moldura v2: contorno 18, c com folga', moldura(18, 40, 18)),
    'moldura-v3': ('Moldura v3: contorno e c com as mesmas pontes', moldura(18, 40, 18, stencil_frame=True)),
    'leque-v1': ('Leque v1: carta de trás a -12°', leque(-12, 0, 44, 20)),
    'leque-v2': ('Leque v2: duas cartas atrás, simétrico', leque(-15, 0, 44, 20, three=True)),
    'leque-v3': ('Leque v3: frente a +6°, trás a -15°', leque(-15, 6, 46, 21)),
}


def main():
    for name, (title, body) in VERSIONS.items():
        (HERE / f'{name}.svg').write_text(svg(f'Collé · {title}', body))
    print('ok')


if __name__ == '__main__':
    main()
