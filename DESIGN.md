# DESIGN — a marca do Collé

Como o app parece, fala e se comporta. Escrito para que qualquer pessoa (ou agente) mantenha o padrão.
Base: Apple Human Interface Guidelines (era Liquid Glass), com a pegada do **Apple Music**. Tokens em `web/src/index.css`.

## 1. Essência
- **O que é:** a coleção de Pokémon TCG tratada como uma carteira de investimentos, no jeito do iPhone.
- **Temática "Ouro":** preto e cinzas do iOS e um dourado sóbrio. O dourado lembra carta rara, foil e valor, e aparece só no que se toca ou está escolhido.
- **Pegada Apple Music:**
  - títulos grandes e em negrito;
  - a arte manda: nas telas de carta e de produto, a imagem desfocada tinge o topo, como numa página de artista;
  - listas limpas, sem caixas;
  - controles de vidro flutuando sobre o conteúdo.
- **Três ideias (HIG):**
  - **hierarquia:** o conteúdo (cartas, preços) vem primeiro, e os controles flutuam por cima;
  - **harmonia:** cantos concêntricos e um só ritmo de espaços;
  - **consistência:** os componentes do iPhone, nos lugares de sempre.
- **Regra de marca:** a marca cede lugar ao conteúdo. A arte das cartas é a estrela; o Ouro só aponta o caminho.

## 2. Cor
Toda cor tem 4 versões: claro, escuro e as duas com "Aumentar contraste". O app segue o aparelho, e a opção "Aparência" permite fixar uma (ver Desvios).

| Token (Tailwind) | Papel | Claro | Escuro | Claro + contraste | Escuro + contraste |
|---|---|---|---|---|---|
| `text` | Texto principal (label) | #000000 | #FFFFFF | = | = |
| `muted` | Texto secundário | #6C6C70 | #8E8E93 | #3A3A3F | #C7C7CC |
| `tertiary` | Placeholder, desativado | rgba(60,60,67,.3) | rgba(235,235,245,.3) | .6 | .6 |
| `bg` | Fundo da tela | #FFFFFF | #000000 | = | = |
| `surface` | Linhas agrupadas, janelas que sobem | #F2F2F7 | #1C1C1E | = | = |
| `elevated` | Algo sobre a superfície | #FFFFFF | #2C2C2E | = | = |
| `border` | Separador | #D1D1D6 | #38383A | #8E8E93 | #8E8E93 |
| `fill` | Fundo de campos, segmentos, botão secundário | rgba(118,118,128,.12) | .24 | = | = |
| **`accent`** | **Ouro**: ação principal, aba e item escolhidos, links | **#86630F** | **#D9AE4E** | #6A4C08 | #F0C869 |
| `on-accent` | Texto sobre o Ouro | #FFFFFF | #1A1203 | = | = |
| `ok` / `ok-bg` | Alta, sucesso | #1F7A35 / #E3F4E7 | #30D158 / #0F2A17 | #0F5C24 | #4AD968 |
| `loss` | Queda, apagar | #D70015 | #FF453A | #AD0012 | #FF6961 |

**Regras da cor**
- **Ouro com moderação:** só um botão Ouro (cheio) por tela, na ação mais provável. Os outros botões são secundários (`fill`) ou só texto.
- **Cor nunca sozinha:** alta e queda vêm sempre com seta e sinal (↑ 35%, −R$ 12). Preço de outra condição vem com "preço de D".
- **Um significado por cor:** Ouro = "toque aqui"; verde = alta; vermelho = queda ou apagar.
- **Contraste:** todo par texto/fundo tem pelo menos 4,5:1 nos 4 modos (tabela em `REBRANDING.md`).

## 3. Tipografia
- **Fonte:** a do sistema (`-apple-system, BlinkMacSystemFont, system-ui, …`): SF no iPhone e no Mac, a fonte de cada sistema nos outros. Nenhum arquivo de fonte é embutido. Uma família só.
- **Escala:** a do iPhone, em `rem`, para acompanhar o tamanho de texto do navegador. O espaçamento entre letras já vem com cada estilo.

| Classe | Tamanho/entrelinha | Uso |
|---|---|---|
| `text-large-title` + bold | 34/41 | Título da tela ("Coleção") e o valor grande (total, preço) |
| `text-title1` + bold | 28/34 | Título da página de carta ou produto |
| `text-title2` + bold | 22/28 | Título de seção (`SECTION_TITLE`: "Cartas", "Lista de desejos") |
| `text-title3` | 20/25 | Subtítulos raros |
| `text-body` | 17/22 | Texto padrão, nomes nas listas (semibold = Headline) |
| `text-callout` | 16/21 | Campos de texto (16 evita o zoom do teclado do iPhone) |
| `text-subhead` | 15/20 | Linha secundária das listas, resumos |
| `text-footnote` | 13/18 | Ajuda, explicações, nomes nas grades de cartas |
| `text-caption1` | 12/16 | Fontes de preço ("Liga", "cada") |
| `text-caption2` | 11/13 | Rótulos da barra de abas (o menor permitido) |

- **Hierarquia:** primeiro peso, depois tamanho, depois cor (`text` → `muted`).
- **Pesos usados:** regular, medium, semibold e bold. Nada de light ou thin.
- **Números:** sempre tabulares (`tabular-nums`), para os valores alinharem.

## 4. Espaço, forma e camadas
- **Espaços:** escala do Tailwind (múltiplos de 4 px). Margem lateral de 16 px (`px-4`). Entre seções, 32 px (`mt-8`).
- **Largura (17/10):** o app usa a largura da janela, até 1.680 px. Margens laterais que crescem com a tela: 16, 24 e 40 px (`GUTTER`; `BLEED` para faixas de ponta a ponta). As grades de cartas, lacrados e lojinha põem quantas colunas couberem (`CARD_GRID`, mínimo de 6,25 a 8,5 rem por carta). Coleção e Carteira ficam numa coluna de leitura de até 896 px; a página da carta, em até 672 px.
- **Alvos de toque:** pelo menos 44 px (`min-h-11`). Os controles compactos do iOS (segmentos, stepper, link "Editar" da lista) têm no mínimo 32 px.
- **Raios** (tokens, sempre concêntricos: raio de dentro = raio de fora − espaço entre eles):

| Classe | Raio | Uso |
|---|---|---|
| `rounded-control` | 10 | Campos, controle segmentado, stepper |
| `rounded-control-inner` | 8 | O segmento escolhido dentro deles (10 − 2) |
| `rounded-group` | 12 | Linhas agrupadas (estilo Ajustes) |
| `rounded-card` | 16 | Caixas e perguntas que sobem |
| `rounded-t-sheet` | 24 | Painel que sobe de baixo |
| `rounded-full` | cápsula | Botões, barra de abas, botões redondos |
| `rounded-[5%/3.6%]` | proporcional | A própria carta (proporção 63×88) |

- **Sombras:** só em coisas que flutuam (barra de abas, pergunta que sobe, carta na página). A profundidade vem das camadas.
- **Vidro (só nos controles, nunca no conteúdo):**
  - `.glass`: cápsula flutuante (barra de abas). Translúcida, com desfoque, saturação e um brilho de 1 px na borda.
  - `.glass-bar`: barra de topo. **Opaca**, na cor da tela, com um fio embaixo. A versão translúcida deixava os filtros aparecerem por trás da busca (decisão de 17/10).
  - Com "Reduzir transparência" ou "Aumentar contraste", as duas ficam opacas.
  - Botão de voltar sobre a arte: vidro escuro, que mantém a seta legível sobre qualquer imagem.

## 5. Componentes (em `web/src/components/ui.tsx`)
- **Botões (pílulas):**
  - `BTN_PRIMARY` (Ouro): a ação principal da tela, e só ela;
  - `BTN_SECONDARY` (`fill` + texto Ouro): ações de apoio;
  - `BTN_TEXT`: "Editar", "Cancelar";
  - apagar ou tirar em vermelho (`text-loss`), nunca como botão principal;
  - todo botão encolhe um pouco ao tocar (`active:scale-[0.97]`).
- **Barra de abas:** cápsula de vidro flutuante com 3 abas (Buscar, Coleção, Carteira), ícone e uma palavra. A aba escolhida fica em Ouro sobre uma pílula `fill`. Sempre visível, sem contadores.
- **Topo:** título grande da tela (`text-large-title` bold). Nas páginas de carta e produto, um botão redondo de voltar; depois de rolar, uma barra de vidro com o nome.
- **Listas:** linhas com separador fino (`ROW`), imagem à esquerda e preço alinhado à direita, sem caixas. Grupos de campos no estilo Ajustes (`FieldGroup`).
- **Controle segmentado:** para escolher entre poucas opções (Cartas | Lacrados, condição, versão).
- **Perguntas que sobem** (`BottomPrompt`): uma por vez, acima da barra de abas, sempre com "Cancelar" e uma ação.
- **Estado vazio:** explica e oferece o próximo passo ("Sua coleção começa aqui" + Buscar).
- **Carregando:** esqueleto (`Skeleton`) no lugar das cartas, e não um ícone girando.

## 6. Ícones e imagens
- **Ícones de interface:** desenhados em traço (SVG 24×24, traço de 1,75 a 2,5, pontas arredondadas). O mais grosso indica a aba escolhida. Metáforas comuns (lupa = buscar, seta = voltar). Todo ícone sem texto tem `aria-label`.
- **Cartas:** aparecem inteiras, na proporção real, com cantos proporcionais. Sem reserva de foto, um retângulo `placeholder`.
- **Lacrados (17/10):** a foto original, **nunca recortada**, numa bandeja clara e arredondada (`ProductPhoto`, cor `plate`, clara nos dois temas, como capa de álbum). O fundo branco da foto se mistura à bandeja (`mix-blend-multiply`). O recorte automático, inclusive por IA, comia caixas e blisters brancos.
- **Busca (17/10):** título, abas, pesquisa e seletor de expansão centralizados (largura de até 672 px). Os filtros quebram linha e ficam centralizados, em vez de rolar para o lado (no iPhone, o último parecia cortado). Cada pílula de seleção tem o tamanho do texto escolhido.
- **Logo (temporário, 17/10): Moldura.** A moldura de uma carta e o c de Collé cortados pelas mesmas pontes de estêncil, em Ouro `#D9AE4E` sobre preto. Aparece só no ícone do app, no favicon e na tela de início; não aparece dentro das telas. É temporário porque ainda é genérico. Processo e arquivos em `docs/marca/logo/r10/` (mestre em `final/moldura-simbolo.svg`).
- **Nome:** **Collé** (com acento; escolhido em 15/10): coleção + "colé", a gíria brasileira de cumprimento. Fala-se "co-LÉ". **Em uso no app desde 17/10** (uso pessoal); conferir registro (INPI, App Store, domínio) antes de abrir a outras pessoas. Processo em `docs/marca/`.
- **Nunca:** marcas da The Pokémon Company (Pokébola, personagens) no logo; nada que imite a Apple (logo, nomes de produtos).

## 7. Movimento
- Curto e com propósito: o painel sobe (220 ms) e o fundo escurece (150 ms).
- Com "Reduzir movimento", tudo vira instantâneo.
- Nada pisca e nada faz a pessoa esperar.

## 8. Voz e texto
- **Três adjetivos:** claro, calmo, de colecionador.
- **Botões começam com verbo:** "Pôr na lojinha", "Registrar compra", "Gerar link". Nada de "clique aqui"; no celular é "toque".
- **Maiúsculas:** só a primeira letra ("Lista de desejos", "Mudou muito na Liga").
- **Sem "seu/sua" desnecessário** ("Lista de desejos", não "Sua lista").
- **Erros:** perto do problema, sem culpa, sem "ops", dizendo como resolver ("Não deu para salvar. Tente de novo.").
- **Glossário:** carta, lacrado, cópia, condição (NM, SP, MP, HP, D), versão (Normal, Foil, Reverse e as especiais: Misprint, Promo (selo), Pre-Release, Staff, Shadowless, Poké Ball, Master Ball…), Liga (preço da LigaPokémon), lojinha, carteira, lista de desejos.
- **Fonte dos preços:** sempre visível. Para outras pessoas (lojinha pública), escrever "Fonte: LigaPokémon".

## 9. Acessibilidade (critério de pronto)
- Contraste de pelo menos 4,5:1 nos 4 modos.
- Texto em `rem`, que acompanha o tamanho de texto do navegador.
- Foco visível em Ouro, e todo controle funciona pelo teclado.
- Rótulo de leitor de tela em todo ícone sem texto.
- Todo gesto (arrastar o painel) tem um botão equivalente.
- Respeito a "Reduzir movimento", "Reduzir transparência" e "Aumentar contraste".

## 10. Desvios conscientes da HIG
- **Opção "Aparência" dentro do app** (Sistema, Claro, Escuro): a HIG desaconselha, mas o dono usa. O padrão é "Sistema".
- **Ícones próprios em vez de SF Symbols:** SF Symbols não pode ser usado na web.
- **Controles compactos de 32 a 36 px** (segmentos, stepper): seguem o tamanho dos controles do iOS. O mínimo da HIG é 28.
