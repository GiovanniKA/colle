# Relatório do rebranding (15/10/2026)

Adaptação do visual às Apple Human Interface Guidelines (intensidade "completo"), preservando a temática **Ouro** e a pegada **Apple Music**. A nova identidade está em `DESIGN.md`.

## Antes → depois
| Categoria | Antes | Depois |
|---|---|---|
| Cores | Tokens com nomes próprios, sem versão de alto contraste | Mesmos valores (o Ouro foi mantido), papéis no padrão Apple (`tertiary`, `elevated`) e 4 versões de cada cor |
| Tipografia | 156 tamanhos soltos (14, 15, 17, 34 px…) e `-0.01em` para tudo | Escala do iPhone em `rem`, com espaçamento por estilo; títulos de seção em Title 2 bold |
| Fonte | Pilha com "SF Pro Display/Text" e "Inter" (não carregada) | Pilha do sistema recomendada (SF no Apple, a do sistema nos outros) |
| Raios | 7, 9 e 10 px soltos, xl e 2xl | Tokens concêntricos (control 10 → inner 8, group 12, card 16, sheet 24) |
| Barra de abas | Faixa colada no rodapé, com fundo translúcido | Cápsula de vidro flutuante; aba escolhida em Ouro sobre uma pílula |
| Barras de topo | Fundo translúcido e borda | Cor da própria tela com desfoque (scroll edge); opacas com "Reduzir transparência" |
| Linhas secundárias | Cortadas com "…" | Quebram a linha (nada de informação escondida) |
| Toque | Link "Editar" da lista de desejos com 20 px | Mínimo de 32 px |

## O que foi preservado
- **Paleta Ouro:** os mesmos tons de dourado, preto e cinzas iOS. O Ouro continua só no que se toca.
- **Pegada Apple Music:** títulos grandes, arte desfocada tingindo o topo das páginas de carta e produto, listas sem caixas.
- **Funcionalidade:** nenhuma tela, fluxo ou texto mudou de função. Os 283 testes passam.

## Desvios da HIG (com motivo)
- **Opção "Aparência" mantida** (padrão "Sistema"): o dono usa.
- **Ícones próprios:** SF Symbols não pode ser usado na web.
- **Controles compactos de 32 a 36 px:** padrão dos controles do iOS (o mínimo da HIG é 28).
- **Exceções de valor fixo fora dos tokens:**
  - a forma da carta (`rounded-[5%/3.6%]`, proporcional à carta);
  - o cinza do espaço reservado no PNG da lojinha (`#8e8e93` dentro de uma imagem SVG, onde variável de CSS não funciona);
  - as cores do ícone do app.

## Verificação
- [x] **Valores fixos:** nenhum tamanho de texto ou raio solto fora dos tokens (conferido por script), exceto os listados acima.
- [x] **Contraste** (WCAG, calculado por script):

| Par | Claro | Escuro | Claro + contraste | Escuro + contraste |
|---|---|---|---|---|
| Texto | 21.0:1 | 21.0:1 | 21.0:1 | 21.0:1 |
| Texto na superfície | 18.8:1 | 17.0:1 | 18.8:1 | 17.0:1 |
| Texto secundário | 5.2:1 | 6.4:1 | 11.3:1 | 12.5:1 |
| Secundário na superfície | 4.7:1 | 5.2:1 | 10.1:1 | 10.1:1 |
| Ouro (links, abas) | 5.5:1 | 10.1:1 | 7.9:1 | 13.2:1 |
| Ouro na superfície | 4.9:1 | 8.2:1 | 7.1:1 | 10.7:1 |
| Texto no botão Ouro | 5.5:1 | 8.9:1 | 7.9:1 | 11.6:1 |
| Verde (alta) | 5.4:1 | 10.4:1 | 8.2:1 | 11.4:1 |
| Verde no aviso verde | 4.7:1 | 7.6:1 | 7.1:1 | 8.4:1 |
| Vermelho (queda) | 5.4:1 | 6.2:1 | 7.5:1 | 7.4:1 |

- [x] **Telas no tamanho do iPhone, claro e escuro:** Buscar, Coleção (com "Mudou muito", lista de desejos e aviso verde) e página da carta, com dados de teste.
- [x] **Alvos de toque:** 44 px nos botões; 32 a 36 px nos controles compactos.
- [x] **Movimento, transparência e contraste:** "Reduzir movimento" já estava coberto. "Reduzir transparência" e "Aumentar contraste" agora trocam o vidro por fundo opaco, e as cores pelas versões de alto contraste.
- [x] **Testes:** 283 passam (app + SQL), mais 117 do coletor.
- [ ] **Zoom de 200%:** o texto agora acompanha o navegador (rem), mas não foi testado tela por tela.
- [ ] **Auditoria `web-design-guidelines`:** não rodada nesta etapa.

## Pendências que dependem do dono
1. **Logo:** escolher entre as opções A, B e C em `docs/marca-opcoes.html`. Depois disso, trocar o ícone do app, o `apple-touch-icon` e o `favicon.svg` (que ainda é o raio roxo padrão do Vite).
2. **Nome:** manter "Minhas Cartinhas" ou escolher outro (opções no mesmo arquivo).
