"""Rodada 10: arte final das duas finalistas (cores Ouro, versão pequena, nome ao lado).

    python3 docs/marca/logo/r10/finais.py      (da pasta do projeto, depois de mestres.py)

Saída em final/: <equipe>-simbolo.svg (preto), <equipe>-pequeno.svg, ícones de app em 4 cores e as
assinaturas horizontais (símbolo + nome). O nome está em <text> com a fonte do sistema: serve para
apresentar; na arte final ele precisa virar contorno (desenho de letra próprio).
"""

import re
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE / 'final'
OUT.mkdir(exist_ok=True)

OURO, OURO_ESCURO, TINTA, PRETO, BRANCO = '#D9AE4E', '#86630F', '#1A1203', '#000000', '#FFFFFF'


def inner(svg):
    return svg[svg.index('</title>') + 8:svg.rindex('</svg>')]


def recolor(body, fg, back=None):
    """One colour for everything; Leque's back cards can take a second (darker) colour."""
    body = body.replace('fill="#000"', f'fill="{fg}"')
    if back:
        body = body.replace(f'<g fill="{fg}" mask=', f'<g fill="{back}" mask=')
    return body


def tile(body, bg, size=256, scale=.92):
    off = 128 * (1 - scale)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="{size}" height="{size}">'
            f'<rect width="256" height="256" rx="57" fill="{bg}"/><g transform="translate({off:.1f} {off:.1f}) scale({scale})">{body}</g></svg>')


def lockup(body, fg, bg=None):
    bgrect = f'<rect width="820" height="256" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 256" width="820" height="256">{bgrect}'
            f'<g transform="translate(8 28) scale(.78)">{body}</g>'
            f'<text x="236" y="172" font-family="-apple-system, BlinkMacSystemFont, system-ui, sans-serif" font-weight="700" '
            f'font-size="148" letter-spacing="-4" fill="{fg}">Collé</text></svg>')


TEAMS = {
    'moldura': ('moldura-v3.svg', None),
    'leque': ('leque-v2.svg', 'leque-pequeno'),
}


def main():
    for team, (master, small) in TEAMS.items():
        src = (HERE / master).read_text()
        (OUT / f'{team}-simbolo.svg').write_text(src)
        body = inner(src)
        back = OURO_ESCURO if team == 'leque' else None
        for name, bg, fg, b in [('escuro', PRETO, OURO, back), ('ouro', OURO, TINTA, None),
                                ('claro', BRANCO, OURO_ESCURO, None), ('negativo', PRETO, BRANCO, None)]:
            (OUT / f'{team}-icone-{name}.svg').write_text(tile(recolor(body, fg, b), bg))
        (OUT / f'{team}-assinatura-claro.svg').write_text(lockup(recolor(body, OURO_ESCURO), TINTA))
        (OUT / f'{team}-assinatura-escuro.svg').write_text(lockup(recolor(body, OURO, OURO_ESCURO if team == 'leque' else None), BRANCO, PRETO))
        # small-size cut: Leque drops the back cards (only the front card with the c) below 32 px
        if small:
            front_only = re.sub(r'<defs>.*?</defs><g fill="#000" mask="url\(#g\)">.*?</g>', '', body, flags=re.S)
            (OUT / f'{team}-pequeno.svg').write_text(src.replace(body, front_only))
        else:
            (OUT / f'{team}-pequeno.svg').write_text(src)
    print('ok')


if __name__ == '__main__':
    main()
