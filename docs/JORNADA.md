# A jornada do Collé

## De onde veio
Eu queria saber quanto a minha coleção de Pokémon valia em reais, quanto tinha custado e quanto tinha valorizado. A LigaPokémon tem os preços, mas não acompanha o dinheiro de cada pessoa. Comecei como iniciante (Python e HTML básico), usando o Claude Code.

## O caminho
O grosso foi feito entre 05 e 18/10/2026.

1. **Base:** SPEC escrito antes do código, catálogo de cartas e busca.
2. **Dinheiro:** coleção, movimentações, rateio de lote e carteira. O app se chamava "Minhas Cartinhas".
3. **Preços:** coletor da LigaPokémon no Mac, preço por condição, lacrados.
4. **Mostrar para os outros:** lojinha com link público, imagem e PDF.
5. **Arrumar a casa:** identidade visual e nome novo (Collé), vistoria de segurança, troca, perfis separados e extensão do Chrome para a coleta.

Depois disso o app ficou rodando sozinho, atualizando catálogo, preços e backup.

## Problemas que ensinaram
- **A fonte de dados não é sua.** Em 16/10 a Liga passou a pedir verificação humana em cada página. A saída não foi burlar a proteção: foi estudar o caso ([estudo](estudos/2026-10-17-coleta-liga.md)) e passar a aproveitar as páginas abertas no meu navegador, por uma extensão.
- **Um preço sem contexto engana.** Carta gasta não vale o mesmo que carta nova. A regra virou: mesma condição; sem oferta, a próxima pior, nunca uma melhor, e o app avisa.
- **Catálogo público tem buracos.** Faltavam versões, fotos e nomes em português. Foi preciso combinar várias fontes e corrigir por cima.
- **Chave pessoal também é segurança.** Sem login, precisei limitar tentativas sem nunca trancar quem tem a chave certa, e filtrar cada função do banco pelo perfil.
- **Detalhe de aparelho importa.** Gerar imagem no iPhone, fotos bloqueadas por outro site, recorte que comia embalagens brancas.

## O que aprendi
- Escrever o que o produto faz antes de construir evita refazer.
- Uma funcionalidade por vez, com teste e commit, é o que permite mudar sem medo.
- "Pronto" é rodar um caso real, não só ver o teste passar.
- Valores em dinheiro se guardam em centavos.
- Histórico de movimentações e itens "removidos" sem apagar protegem contra erro.
- Backup precisa ser automático.
- Autorização para usar dados de terceiros se pede por escrito.
- Com IA escrevendo o código, meu trabalho foi decidir as regras, conferir o resultado e saber dizer o que não queria.

## Onde parou
- Publicado no Vercel, com o catálogo atualizado toda semana.
- Pronto mas não publicado: a extensão rodar a fila sozinha (ramo `estudo-coleta`).
- Faltam algumas fotos de cartas e lacrados, e anotar quem assinou a autorização da Liga.
- Antes de abrir para outras pessoas: contas de verdade, política de privacidade, revisão de segurança e rever imagens e marcas.
