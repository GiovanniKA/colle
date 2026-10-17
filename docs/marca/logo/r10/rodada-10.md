# Rodada 10: competição Moldura × Leque (16/10/2026)

O dono escolheu o **14** (moldura da carta + c estêncil; centralizado e **sem acento**) e o **19** (duas cartas em leque + c estêncil). Duas equipes desenvolveram cada um pelo processo completo da skill `logo-design`, nas cores da marca. As equipes e a banca são **personagens simulados**, não pessoas.

## Processo (igual para as duas)
1. **Desenho-mestre em preto** (`mestres.py`): grade de 4 unidades, carta 128×192 com raio 28, c estêncil com abertura de 76° e pontas redondas. As pontes do estêncil têm 8 unidades e **laterais paralelas**; a primeira tentativa saiu em cunha e foi corrigida.
2. **Três versões por equipe**, comparadas na prancha de rascunho.
3. **Finalista de cada equipe:**
   - **Moldura v3:** a moldura cortada pelas mesmas pontes do c, formando um sistema só.
   - **Leque v2:** três cartas simétricas, mais a versão pequena só com a carta da frente.
4. **Testes** (`testes.png`, da folha da skill):
   - **Auditoria:** 98 a 100/100.
   - **16 px:** a Moldura segura a silhueta, mas o c vira mancha. O Leque precisa da versão pequena.
   - **Uma cor, negativo e "olhos semicerrados":** as duas passam.
   - **Espelhado e de cabeça para baixo:** o c vira "ↄ", sem leitura estranha.
5. **Cores Ouro** (`final/`): ícone escuro (Ouro sobre preto), sobre Ouro (tinta `#1A1203`), claro (Ouro escuro `#86630F`) e negativo (branco). O Leque usa o Ouro escuro nas cartas de trás.
6. **Nome ao lado do símbolo** (`final/*-assinatura-*.svg`): Collé em negrito na fonte do sistema, só para apresentar. Na arte final, o nome precisa ser desenhado em letras próprias.
7. **Variantes de entrega** (`final/variantes/`): preto, branco, uma cor em Ouro e Ouro escuro, quadrado, favicon e ícone do app.
8. **Pranchas** (`slides/`, `apresentacao.html`): conceito, aplicações (cartão, ícone no iPhone, site, rede social, cartão de visita, aba do navegador) e lado a lado.

## Banca (6) e notas (1 a 5)
| Critério | Moldura | Leque |
|---|---|---|
| Ideia clara em uma frase | 4 | 4 |
| Distinção (não parece outro) | 5 | 3 |
| Simplicidade | 5 | 4 |
| Tamanho pequeno (16 a 32 px) | 3 | 4 (com a versão pequena) |
| Encaixe com o nome Collé | 4 | 4 |
| Positivo / negativo / uma cor | 5 | 4 |
| Vira sistema (padrão, ícones) | 5 | 3 |
| **Total** | **31/35** | **26/35** |

| Jurado | Comentário |
|---|---|
| Designer de ícones | A Moldura é o desenho mais "resolvido": as pontes repetidas na moldura e no c são a assinatura. |
| Diretor de arte | O Leque é mais caloroso e conta "coleção", mas leque de cartas é comum em apps de baralho e pôquer. |
| Especialista em HIG | As duas funcionam como ícone. A Moldura pede um c um pouco maior no favicon. |
| Colecionador | O estêncil lembra a etiqueta da caixa de cartas: tem cultura de colecionador. |
| Publicitário | A Moldura cria um padrão (os colchetes) que dá para usar na marca inteira. |
| Leigo | Entendeu os dois como "carta com C". Achou o Leque mais bonito no ícone dourado e a Moldura mais fácil de lembrar. |

## Veredito
**Vence a Moldura (31 × 26)**, por distinção e por virar um sistema: os colchetes e as pontes podem aparecer em ícones, padrões e na lojinha.

**Riscos:**
- **Moldura:** de longe, o contorno de carta pode lembrar um celular; o c precisa crescer na versão de favicon.
- **Leque:** é o mais bonito no ícone dourado, mas o mais comum.

## Próximo passo (se o dono aprovar a vencedora)
1. Versão pequena da Moldura, com o c maior e a moldura mais fina, para 16 px.
2. O nome Collé desenhado em letras próprias, com as mesmas pontas redondas do c.
3. Kit final: ícones do app e da web, troca no app e um guia de uso de uma página.
