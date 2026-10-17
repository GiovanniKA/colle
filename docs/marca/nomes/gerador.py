"""Rodada 3 de nomes: gera dezenas de milhares de candidatos, filtra e dá a nota da banca automática.

    python3 docs/marca/nomes/gerador.py          (da pasta do projeto)

Saída: docs/marca/nomes/rodada-3-gerados.csv (todos os aprovados no filtro, com as notas).
A nota automática só ordena; a banca e o público revisam a lista curta à mão (rodada-3.md).
"""

import csv
import itertools
import re
from pathlib import Path

HERE = Path(__file__).parent
ENGLISH = {w.strip().lower() for w in open('/usr/share/dict/words')}

# Raízes: som → (tema, quão reconhecível 0-3). Temas viram afinidade com cada logo.
ROOTS = {
    # brilho (logo Faísca)
    'brill': ('brilho', 3), 'bril': ('brilho', 3), 'glim': ('brilho', 2), 'glint': ('brilho', 2), 'spark': ('brilho', 3),
    'lux': ('brilho', 2), 'lumi': ('brilho', 3), 'luz': ('brilho', 3), 'fais': ('brilho', 2), 'cintil': ('brilho', 2),
    'shin': ('brilho', 2), 'star': ('brilho', 3), 'stel': ('brilho', 2), 'nova': ('brilho', 2), 'glow': ('brilho', 3),
    # holo / foil / prisma (logo Prisma)
    'holo': ('holo', 3), 'hol': ('holo', 2), 'foil': ('holo', 3), 'kira': ('holo', 2), 'prism': ('holo', 3),
    'iris': ('holo', 2), 'opal': ('holo', 2), 'chroma': ('holo', 2), 'refrac': ('holo', 1), 'spectr': ('holo', 2),
    # cartas e TCG (todos)
    'card': ('carta', 3), 'kard': ('carta', 3), 'cart': ('carta', 3), 'carta': ('carta', 3), 'deck': ('carta', 3),
    'pack': ('carta', 3), 'pull': ('carta', 2), 'chase': ('carta', 2), 'hit': ('carta', 1), 'boost': ('carta', 2),
    'sleev': ('carta', 2), 'slab': ('carta', 2), 'bind': ('carta', 2), 'trade': ('carta', 2), 'gem': ('carta', 3),
    'mint': ('carta', 3), 'rare': ('carta', 3), 'raro': ('carta', 3), 'promo': ('carta', 2), 'set': ('carta', 1),
    # colecionismo brasileiro
    'figu': ('coleção', 3), 'figur': ('coleção', 3), 'bafo': ('coleção', 3), 'tazo': ('coleção', 3), 'album': ('coleção', 2),
    'repe': ('coleção', 2), 'troca': ('coleção', 3), 'cole': ('coleção', 3), 'colec': ('coleção', 3), 'coll': ('coleção', 3),
    'acerv': ('coleção', 2), 'leque': ('coleção', 2), 'monte': ('coleção', 2),
    # valor e alta (logo Leque que sobe)
    'cofre': ('valor', 3), 'cofri': ('valor', 3), 'grana': ('valor', 3), 'lucro': ('valor', 3), 'valor': ('valor', 3),
    'val': ('valor', 2), 'ouro': ('valor', 3), 'gold': ('valor', 3), 'aur': ('valor', 2), 'joia': ('valor', 3),
    'tesour': ('valor', 2), 'cota': ('valor', 2), 'alta': ('valor', 2), 'stonk': ('valor', 2), 'rend': ('valor', 2),
    'up': ('valor', 2), 'sobe': ('valor', 2), 'pico': ('valor', 2),
    # inspiração em Pokémon famosos (só som; o advogado corta o que lembrar demais)
    'pika': ('pokémon', 3), 'chari': ('pokémon', 3), 'eev': ('pokémon', 3), 'mew': ('pokémon', 3), 'geng': ('pokémon', 2),
    'umbr': ('pokémon', 2), 'rayq': ('pokémon', 1), 'snor': ('pokémon', 2), 'luca': ('pokémon', 2), 'evo': ('pokémon', 2),
    'trein': ('pokémon', 2), 'ginas': ('pokémon', 1), 'insig': ('pokémon', 1), 'ovo': ('pokémon', 1), 'shiny': ('pokémon', 2),
    # onomatopeias e sensação
    'tcham': ('som', 2), 'uau': ('som', 2), 'ploc': ('som', 1), 'zing': ('som', 2), 'ping': ('som', 2), 'pling': ('som', 2),
    'woo': ('som', 1), 'opa': ('som', 2),
}
SUFFIXES = ['i', 'y', 'o', 'a', 'u', 'ê', 'ô', 'é', 'ie', 'io', 'ia', 'ix', 'ox', 'ex', 'ly', 'li', 'lli', 'zz', 'zi', 'ki', 'ko',
            'ka', 'ra', 'ri', 'ro', 'na', 'ni', 'no', 'ta', 'ti', 'to', 'da', 'di', 'mi', 'mo', 'ba', 'bi', 'va', 'vi', 'lo',
            'la', 'nu', 'zu', 'is', 'us', 'os', 'ah', 'eh', 'oo', 'ee', 'ito', 'inha', 'ete', 'ola', 'ina', 'ino', 'ara', 'era']

# Fora: marcas da The Pokémon Company e nomes confundíveis, marcas conhecidas, palavras com sentido ruim.
BANNED_PARTS = ['poke', 'poké', 'dex', 'pikachu', 'charizard', 'eevee', 'gengar', 'umbreon', 'rayquaza', 'snorlax', 'lucario',
                'mewtwo', 'pokemon', 'nintendo', 'apple', 'paki', 'nazi', 'cu', 'kkk', 'fdp', 'puta', 'merd', 'bost', 'pint']
BRANDS = {'brillo', 'cardi', 'carti', 'goldie', 'holi', 'folia', 'bindi', 'minty', 'flippy', 'lumi', 'lumio', 'nova', 'glow',
          'sparky', 'starry', 'iris', 'opal', 'chroma', 'prisma', 'joia', 'cota', 'pico', 'tazo', 'bafo', 'mimo', 'luxo',
          'kirby', 'pixel', 'kiro', 'kira', 'gemma', 'gema', 'rara', 'raro', 'evo', 'ovo', 'pika', 'mew', 'figo', 'fofo',
          'cofre', 'grana', 'lucro', 'valor', 'ouro', 'alta', 'troca', 'leque', 'monte', 'album', 'sobe', 'uau', 'opa',
          'trello', 'trivago', 'nubank', 'picpay', 'inter', 'stelo', 'stella', 'luca', 'lucas', 'gemini', 'shiny', 'shein'}


def sylls(name):
    return len(re.findall(r'[aeiouyáéíóúâêôãõ]+', name))


def candidates():
    out = {}
    roots = list(ROOTS.items())
    for root, (theme, rec) in roots:  # 1. nova grafia: raiz + final de nome (Belli)
        bases = {root, root.rstrip('aeiou') or root}
        if root[-1] in 'lnmtkprs':
            bases.add(root + root[-1])
        for base, suf in itertools.product(bases, SUFFIXES):
            out.setdefault(base + suf, ('nova grafia', theme, rec, root))
    for (r1, (t1, c1)), (r2, (t2, c2)) in itertools.permutations(roots, 2):  # 2. junção de duas raízes
        if t1 == t2 == 'som':
            continue
        for a, b in {(r1, r2), (r1[:3], r2), (r1, r2[-3:]), (r1[:2], r2), (r1[:4], r2[1:])}:
            name = a + b
            if a[-1] == b[0]:
                name = a + b[1:]  # sobreposição: holo+lote → hololote → hololote
            out.setdefault(name, ('junção', f'{t1}+{t2}', min(c1, c2), f'{r1}+{r2}'))
    for root, (theme, rec) in roots:  # 3. repetição (kirakira) e 4. corte + repetição
        out.setdefault(root + root, ('repetição', theme, rec, root))
        out.setdefault(root[:2] + root[:2], ('repetição', theme, rec - 1, root))
    return out


def judge(name, info):
    technique, theme, rec, origin = info
    n = name.lower()
    plain = re.sub('[éêô]', lambda m: {'é': 'e', 'ê': 'e', 'ô': 'o'}[m.group()], n)
    if not 3 <= len(n) <= 9 or n in ENGLISH or plain in ENGLISH or plain in BRANDS:
        return None
    if any(b in plain for b in BANNED_PARTS):
        return None
    if re.search(r'([^aeiou])\1\1|[aeiou]{3}|[^aeiouy]{3}', plain):
        return None  # três consoantes ou vogais seguidas: difícil de falar
    s = sylls(n)
    # 1 Fonoaudióloga: um brasileiro fala de primeira
    fono = 3 - (1 if re.search(r'(sh|ck|ee|oo|w|th)', plain) else 0) - (0 if 2 <= s <= 3 else 1)
    # 2 Linguista: escreve certo só de ouvir
    ling = 3 - len(re.findall(r'(y|k|zz|ll|ph|x|ê|ô|é)', n)) // 1
    # 3 Colecionador: ouve a carta/brilho/valor
    cole = rec
    # 4 Jogador: tem a cultura do TCG
    jog = 3 if theme in ('carta', 'holo') or 'carta' in theme or 'holo' in theme else (2 if 'pokémon' in theme else 1)
    # 5 Publicitário: gruda (2 sílabas, final em vogal, letra dobrada, repetição)
    pub = (s == 2) + (n[-1] in 'aeiouyéêô') + bool(re.search(r'(.)\1', n) or technique == 'repetição')
    # 6 Naming: inventado e marcante (não é palavra; não é raiz pura)
    nam = 3 if plain != origin and technique != 'repetição' else 2
    # 7 Advogado: longe de Pokémon e de marcas
    adv = 1 if 'pokémon' in theme else 3
    # 8 Designer: fica bonito escrito (4 a 7 letras)
    des = 3 if 4 <= len(n) <= 7 else 1
    # 9 App Store: curto, cabe sob o ícone e é buscável
    app = 3 if len(n) <= 7 else 2 if len(n) <= 9 else 0
    scores = [max(x, 0) for x in (fono, ling, cole, jog, pub, nam, adv, des, app)]
    return [name.capitalize(), technique, theme, origin, *scores, sum(scores)]


def main():
    cands = candidates()
    rows = [r for name, info in cands.items() if (r := judge(name, info))]
    rows.sort(key=lambda r: (-r[-1], len(r[0])))
    out = HERE / 'rodada-3-gerados.csv'
    with open(out, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['nome', 'tecnica', 'tema', 'origem', 'fono', 'linguista', 'colecionador', 'jogador', 'publicitario',
                    'naming', 'advogado', 'designer', 'appstore', 'total'])
        w.writerows(rows)
    print(f'gerados: {len(cands)} · aprovados no filtro: {len(rows)} · arquivo: {out.name}')


if __name__ == '__main__':
    main()
