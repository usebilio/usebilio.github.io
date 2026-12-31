# Bilio — Changelog & Versão Base

> Documento oficial de histórico de versões e decisões do projeto **Bilio** (`https://usebilio.github.io`).
> Consulte antes de qualquer alteração e atualize ao finalizar cada nova versão.

## Versão Atual & Ponto de Restauração
- **Versão Atual em Produção:** `v3.38.0` (`usebilio/usebilio.github.io` · `106` módulos JS, `0` erros em `scripts/validate-arch.py`)
- **Âncora Estável Anterior (Restore `.rar`):** `v3.17.0` (Commit `174d7f3ffa`)
- **Versão Base Original (Restore `.rar`):** `v3.5.2` (Commit `1ae492537e`)
- **Arquitetura:** Zero-build modular ES Modules (Caminho 1)
- **Produção:** https://usebilio.github.io (Firebase project `match-tracker-b2d8b`)

---

## Registro de Sessões

### 2026-12-31 — `v3.38.0`: Bilio Recap (Wrapped) Multi-Formato Unificado
- **Contabilização global de todos os formatos (`recap.service.js`):**
  - `getRecapAvailableYears()` e `buildRecapData()` agora agregam todas as partidas de todos os formatos jogados (`getAllMatches()`) no período selecionado (`Ano` ou `Geral`), separando decks de mesmo nome por formato e calculando o detalhamento completo de cada formato (`formatsBreakdown`).
- **Novo Slide "Seus Formatos" (8 slides no total) (`recap.view.js`, `recap.canvas.js`):**
  - Capa exibe resumo multi-formato com pílulas dos formatos jogados e contagem de formatos, decks e oponentes.
  - Slide 2 dedicado (**Seus Formatos**) lista todos os formatos jogados com participação (`%`), partidas, placar (`V-D-E`), Win Rate, delta vs. `1/N`, quantidade de decks e o **Deck #1** de cada formato — sem precisar alternar perfis.
  - Slides de Deck MVP, Poster Resumo e o PNG 1080×1920 para Stories agora exibem o formato dos decks e a faixa **Formatos Jogados**.
- **Acesso universal (`empty-state.view.js`, `overview.view.js`):**
  - Botão **Bilio Recap (Todos os Formatos)** disponível mesmo ao visualizar um formato sem partidas registradas.

### 2026-12-30 — `v3.37.0`: Deckbuilder Competitivo 60 + 15 (Modern & Pauper) — Fase 1
- **Motor de Análise Competitiva 60 + 15 (`constructed-60.analysis.js`):**
  - Classificação por arquétipo de 60 cartas (**Aggro**, **Midrange**, **Control**, **Combo**, **Tempo / Ramp**), meta de terrenos por arquétipo, validação automática de **60+ Mainboard**, **≤ 15 Sideboard** e limite de **4 cópias** por carta.
  - Matemática de **Frank Karsten para 60 cartas** (fontes coloridas necessárias por turno na curva) e **Índice de Consistência Competitiva (0–100)** com alertas práticos de construção.
- **Bancada 60 + 15 + Guia de Sideboard In/Out (`deck-constructed-60.view.js`, `deck-detail-cards.view.js`, `deck-detail-analysis.view.js`, `decks.handlers.js`, `decklist-storage.service.js`, `store.js`):**
  - Nova Bancada de 3 pilares para formatos 1v1 (Modern, Pauper, Standard, Pioneer, Legacy, Vintage, Premodern): **Curva & Motor**, **Base de Mana (Karsten)** e **Sideboard & Guia In/Out** (com cadastro persistente por matchup e atalhos Scryfall filtrados por formato `f:modern` / `f:pauper`).
  - Botão rápido **`×4` (Playset)** nos cards da decklist em formatos de 4 cópias para ajustar quantidades em 1 clique.
  - Novo **Raio-X Competitivo 1v1** na aba `Análise & Goldfish` junto ao Simulador de Mão Inicial.

### 2026-12-30 — `v3.36.0`: Hotfix Busca Exata de Comandantes (`flavor_name`) + Seletor de Arte no Contador de Vida
- **Correção da busca de comandantes (`scryfall-autocomplete.service.js`, `scryfall-art.service.js`):**
  - Removido fallback `|| flList[0]` em buscas `is:flavorname` que fazia nomes canônicos como `Edgar Markov` caírem erroneamente em reskins com texto parecido no verso (ex.: `Dracula the Voyager // Casket of Native Earth`).
  - Adicionada consulta exata (`/cards/named?exact=`) antes da consulta aproximada (`fuzzy`).
- **Trocar arte direto no Contador de Vida (`life-counter.view.js`, `life-counter.handlers.js`, `life-counter.service.js`):**
  - Adicionado botão **`Trocar arte`** no painel do jogador no Contador de Vida, exibindo todas as impressões oficiais do Scryfall (`art_crop` + coleção `#num` + paginação `Carregar mais artes`) para escolher a arte desejada do comandante na mesa.

### 2026-12-26 — `v3.35.0`: Seletor de Artes Pro (Filtros Scryfall por Coleção/Artista/Estilo + Paginação Completa)
- **Busca & filtros nativos do Scryfall em "Escolher arte" (`scryfall-collection.service.js`, `deck-detail-modals.view.js`, `decks.handlers.js`, `store.js`):**
  - Removido o limite fixo de 60 impressões e adicionada paginação real via `next_page` do Scryfall (`Carregar mais artes` + contador `X de Y impressões`).
  - Adicionada barra de busca inteligente por código ou nome da coleção (ex.: `NEO`, `SLD`, `Kamigawa`, `Unfinity`), artista (`John Avon`), número (`#296`) ou sintaxe Scryfall direta (`year:2024`, `e:mh3`).
  - Adicionados atalhos rápidos de 1 clique: `Todas` · `Full Art` · `Borderless` · `Retro` · `Showcase` · `Secret Lair`.

### 2026-12-26 — `v3.34.0`: Repaginação Limpa da Aba de Decks (Progressive Disclosure) + Botão `Editar Deck` + Tutorial Interativo
- **Garagem de Decks simplificada (`decks.view.js`, `store.js`, `decks.handlers.js`):**
  - Barra principal reduzida para 4 controles (`+ Novo Deck`, Busca, `Filtros & Ordem` com contador de ativos e `? Como usar`), agrupando Ordenação, Visualização, Mín. jogos, Favoritos, Bracket e Pastas em uma gaveta limpa sob demanda.
- **Cabeçalho do Deck & Barra da Decklist (`deck-detail.view.js`, `deck-detail-cards.view.js`, `deck-builder-tools.view.js`):**
  - Cabeçalho enxuto com Regra 1-2-3 (`+ Registrar partida`, `Compartilhar`, `?` e menu `⋯` agrupando ações secundárias) + botão **`Editar Deck`** em destaque terracota (`#D7653A`) ao lado das abas para abrir o editor de texto/colagem em 1 clique.
  - Barra da Decklist em linha única (`+ Adicionar cartas`, Busca, seletor compacto `Agrupar`, `Imagens | Texto`, `Filtros`, `↶/↷` condicionais e menu `Ferramentas ⋯` com Checklist, Lista de Compras, Mão Inicial, Primer, Changelog e Editar texto).
- **Bancada de Construção 2.0 por pilares (`deck-detail-builder.view.js`):**
  - Seletores compactos de `MV` e `Bracket`, botão `Recolher/Expandir` e 4 abas clicáveis de resumo (*Temas 8×8 · Utilidade · Base de Mana · Game Changers*) exibindo um pilar por vez.
- **Tutorial Interativo de Navegação (`deck-guide-modal.view.js`):**
  - Novo guia passo a passo em 5 etapas sempre acessível pelo botão `? Como usar` / `?` (e convite discreto dispensável em decks vazios).

### 2026-12-24 — `v3.33.1`: Hotfix Catálogo de Game Changers + Remoção de Cartas Não Encontradas
- **Catálogo completo de 59 Game Changers (`scryfall-collection.service.js`):**
  - Corrigido `ensureOfficialGameChangersCatalog` para ler as 59 Game Changers diretamente do `daCardCache` populado em 1 único batch `/cards/collection` (em vez de iterar o retorno `not_found`), eliminando o rate-limit (HTTP 429) e o cache incompleto com apenas 2 cartas.
- **Remoção cirúrgica de cartas não encontradas (`decks.handlers.js`, `scryfall-collection.service.js`):**
  - `rebuildLiveCardsFromRaw` agora preserva `stillNotFound` ao remover 1 carta não encontrada — removendo apenas aquela linha em 0ms sem apagar as demais nem disparar recarga travada do Scryfall.
  - `loadDeckCardsForPage` nunca mais oculta as imagens já carregadas em caso de erro temporário do Scryfall.

### 2026-12-22 — `v3.33.0`: Títulos Alternativos (`flavor_name` UB/Secret Lair) + Arte Selecionada no Compartilhamento
- **Busca e preservação de `flavor_name` em todo o Magic (`scryfall-autocomplete.service.js`, `scryfall-collection.service.js`, `decks.handlers.js`, `decks.view.js`):**
  - Autocomplete do Contador de Vida e busca de comandantes em **Novo Deck** agora consultam `is:flavorname` em paralelo no Scryfall.
  - Cartas *Universes Beyond* / *Secret Lair* (ex.: Miku, Skeletor, Godzilla, Marvel, Drácula) mantêm seu título alternativo (`flavor_name`) e arte oficial da edição no Contador de Vida, Reportar Partida, Histórico e Garagem de Decks em vez de serem sobrescritas pelo nome canônico.
- **Arte selecionada do deck no compartilhamento e exportação (`decklist-share-modal.view.js`, `decklist-storage.service.js`, `scryfall-art.service.js`):**
  - O **Card do Deck (PNG + QR)** prioriza a arte personalizada escolhida no deck (`cardPrints` / `artCrop`) em vez da arte padrão do Scryfall.
  - Exportações (link interativo `#deck=`, página pública `?d=`, texto e `.txt`) preservam automaticamente `(SET) Nº` das artes selecionadas no deck.

### 2026-12-22 — `v3.32.0`: Contador de Vida — UX de Mesa (Botões Maiores, Roleta de Sorteio, Menu Rotacionado & Segurar ±10)
- **Botões maiores e mais fáceis de tocar à distância (`life-counter.view.js`, `components.css`):**
  - Áreas de toque ampliadas para Dano de Comandante, Veneno, Passar Turno, Conceder, K.O., `−`/`+` (`48px–56px`) e `−5`/`+5`, além dos controles internos do painel do jogador.
- **Roleta visual ao Sortear Jogador (`life-counter.handlers.js`, `life-counter.view.js`, `life-counter.service.js`, `components.css`):**
  - Fecha o Hub automaticamente e percorre os quadrantes com destaque desacelerando até travar no jogador sorteado, exibindo o selo **"COMEÇA JOGANDO!"** na orientação dele.
- **Menu de Dano de Comandante na orientação do jogador (`life-counter.view.js`, `components.css`):**
  - O painel do jogador agora rotaciona (`0°`, `180°`, `+90°`, `-90°`) acompanhando o quadrante de quem abriu, com **Dano de Comandante** e **Veneno** movidos para o topo do menu.
- **Segurar `−` ou `+` para `−10` / `+10` (`life-counter.handlers.js`, `components.css`):**
  - Pressão longa (~420ms) em `−` ou `+` altera 10 de vida (com repetição contínua se mantido pressionado, supressão do clique `±1` ao soltar e bloqueio de seleção/menu de contexto no celular).

### 2026-12-22 — `v3.31.0`: Blindagem Anti-Sobrescrita de Decks + Backup Automático de Segurança
- **Proteção contra colisão de nomes/comandantes (`deck-style.service.js`, `decks.handlers.js`, `decks.view.js`, `decklist-share-modal.view.js`):**
  - Adicionados helpers `resolveUniqueNewDeckKey` e `findCollidingDeckKey` checando todos os decks existentes (registrados, metadados, decklists salvas e partidas, case-insensitive).
  - Cadastrar um novo deck (ou importar um deck compartilhado) com o mesmo comandante/nome de um deck existente **nunca mais sobrescreve o original**: o Bilio aloca automaticamente uma chave única (`Nome #2`, `#3`, etc.), mantém o comandante real no deck e preserva a lista e metadados do original intactos.
  - Sugestão automática de nome único ao selecionar comandante repetido no Scryfall + aviso inline ao vivo no formulário **Novo Deck** quando há colisão de nome.
- **Backup automático de segurança (`decklist-storage.service.js`, `storage.service.js`):**
  - Antes de qualquer substituição brusca de uma decklist existente, o Bilio salva automaticamente um snapshot local (`cmt_decklist_safety_v1`, ring buffer dos últimos 8 snapshots).

### 2026-12-20 — `v3.30.0`: Deckbuilder Pro (Pacotes 1, 2 & 3) + Vitória Automática em 1v1
- **Pacote 1 — Controle Total de Edição (`deck-builder-tools.view.js`, `deck-detail-builder.view.js`, `deck-detail-cards.view.js`, `deck-card-browser-modal.view.js`, `decks.handlers.js`, `decklist-storage.service.js`):**
  - Edição direta de quantidade (`−`, campo numérico direto para digitar ex.: `32`, `+`, `+5`) no card visual, modo texto, menu `···` e Navegador Paginado.
  - **Painel Manual de Terrenos Básicos** (*Plains, Island, Swamp, Mountain, Forest, Wastes* + modo *Snow-Covered*) na Bancada (`3. Base de Mana`).
  - **`⇄ Substituir carta (Swap)`** no menu `···`, **Undo/Redo multi-passos** (até 25 passos via `↶`/`↷` e `Ctrl+Z`/`Ctrl+Y`) e botão flutuante limpo de Desfazer no Preencher.
- **Pacote 2 — Preço, Filtros & Lista de Compras (`deck-builder-tools.view.js`, `deck-card-browser-modal.view.js`, `deck-detail-cards.view.js`, `decks.handlers.js`):**
  - Preço estimado em **`$USD`** por carta (Scryfall) e valor total do deck + filtros **`Ocultar no deck`** e **`≤ $1 / $5 / $10`** no Navegador Paginado.
  - **Checklist `Tenho / Comprar`** por carta com progresso (`X/Y tenho`) e exportação **`Lista de Compras (.txt)`** apenas das cartas faltantes.
- **Pacote 3 — Playtest, Tags Múltiplas, Primer & Changelog (`deck-builder-tools.view.js`, `deck-detail-modals.view.js`, `deck-detail-analysis.view.js`, `decklist-storage.service.js`, `decks.handlers.js`):**
  - **Simulador de Mão Inicial + Mulligan London** (7 → 6 → 5, fundo do grimório, *Comprar +1* com artes reais).
  - **Múltiplas tags** por carta, **Primer / Plano de Jogo** editável e **Changelog automático** de adições/remoções.
- **Correção 1v1 (2 Jogadores) (`report.handlers.js`, `report.service.js`, `friends.cloud.js`):** ao reportar Derrota (`D`, não empate) em partida de 2 jogadores, o único oponente é marcado automaticamente como Vencedor (`V`) no Report e no convite enviado ao amigo.
- **Versão & Cache-Busting atualizados** para `3.30.0` (`index.html`, `feedback-modal.view.js`, `metrics.cloud.js`).

### 2026-12-17 — `v3.29.0`: Operational Threshold (MV) Persistente & Sincronizado com Análise do Deck
- **Persistência por Deck (`decklist-storage.service.js`):** adicionados `getDeckOperationalThreshold` e `setDeckOperationalThreshold` salvando `deckMeta[deckKey].operationalThreshold` (sincronizado automaticamente na nuvem).
- **Sincronização Completa Bancada ↔ Decklist ↔ Navegador ↔ Análise (`deck-detail-builder.view.js`, `deck-detail-cards.view.js`, `deck-card-browser-modal.view.js`, `deck-analysis-results.view.js`, `decks.handlers.js`, `performance.handlers.js`):** seletor **`MV: Auto | 2 | 3 | 4 | 5 | 6`** integrado diretamente no card **Curva de Mana vs. Ideal** e sincronizado em tempo real com a Bancada de Construção, o Navegador Paginado e o recálculo da análise.
- **Motor de Scoring & Schema `v5` (`deck-scoring.js`, `deck-analysis-meta.js`, `deck-analysis-upgrade.service.js`):** corrigido o tratamento de `thresholdOverride` nulo/vazio (`Number(null)` não força mais MV 2), schema atualizado para `v5` e migração automática em segundo plano respeitando o Operational Threshold salvo de cada deck.
- **Versão & Cache-Busting atualizados** para `3.29.0` (`index.html`, `feedback-modal.view.js`, `metrics.cloud.js`).

### 2026-12-17 — `v3.28.0`: Função "Eu concedo" (Vida), "Jogador concedeu?" (Report) & Análises de Concessão
- **Função `"Eu concedo"` na Aba Vida (`life-counter.icons.js`, `life-counter.service.js`, `life-counter.view.js`, `life-counter.handlers.js`):** botão rápido **`Conceder`** (ícone de bandeira) na barra de cada jogador e **`Eu concedo (Sair sem ser derrotado)`** na ficha do jogador; exibe carimbo vermelho **`CONCEDEU`** preservando os pontos de vida, botão **`Desfazer concessão`**, passagem automática de turno e transferência automática das concessões para o formulário de Report.
- **Botão `"Jogador concedeu?"` no Report, Histórico & Convites (`report.view.js`, `report.service.js`, `report.handlers.js`, `history.view.js`, `matches.repository.js`, `i18n.service.js`, `friends.cloud.js`, `store.js`, `main.js`):** botão toggle em cada oponente (e **`Eu concedi?`** na derrota) que fica em **vermelhinho Bilio (`#D7653A`)** exibindo **`Concedeu`** ao ser selecionado, atualizado em tempo real no Resumo, TSV, Histórico (com destaque em vermelhinho) e convites enviados para amigos.
- **Análises de Concessões (`stats.utils.js`, `deck-detail.view.js`, `opponents.view.js`, `performance.view.js`):**
  - **Raio-X do Deck:** card **`Pressão & Concessões`** separando Vitórias K.O., Vitórias c/ Concessão e Suas Concessões.
  - **Raio-X & Tabela de Oponentes:** contador e taxa de concessões de cada jogador (`Concedeu em Xx · Y% das mesas`) + selo compacto vermelhinho na tabela.
  - **Aba Performance:** painel **`Concessões na Mesa`** comparando Vitórias até o Fim (K.O.) vs. Vitórias com Concessão (incluindo turno médio) e suas concessões, mantendo o Win Rate oficial intacto pelas regras do Magic.
- **Versão & Cache-Busting atualizados** para `3.28.0` (`index.html`, `feedback-modal.view.js`, `metrics.cloud.js`).

### 2026-12-16 — `v3.27.0`: Blindagem contra Decks Fantasmas (Amigos), Mesclar/Mover Jogos & Métricas Admin (Donos + Exportação)
- **Proteção contra Decks Fantasmas em Convites de Partidas (`friends.cloud.js`, `friends.view.js`, `friends.handlers.js`, `main.js`):** todo convite de partida compartilhada passa a verificar o deck recebido contra os decks reais do destinatário (`resolveInviteDeckMatch`) e exibe o seletor obrigatório **`Vincular ao meu deck:`** (com status `✓ Deck reconhecido`, `Sugestão — confira abaixo` ou `! Escolha seu deck`). Impede a criação silenciosa de decks fantasmas na conta de amigos, permitindo vincular a um deck real, marcar como emprestado (`__borrowed__`) ou criar novo deck apenas mediante escolha explícita (`__new__`), além de preservar o deck já vinculado em convites de atualização (`kind === 'update'`).
- **Ferramenta `Mesclar / Mover` na Página do Deck (`matches.repository.js`, `store.js`, `deck-detail.view.js`, `decks.handlers.js`):** botão **`Mesclar / Mover`** em qualquer deck com partidas registradas para transferir todos os jogos para o deck correto (ou marcar como emprestado), preservando a decklist caso o destino esteja vazio, e remover o registro duplicado/fantasma da garagem com tombstone na nuvem (`unregisterDeck`).
- **Métricas Admin com Donos de Cada Deck & Exportação para Divulgação (`metrics.cloud.js`, `data-hub-modal.view.js`, `store.js`):** resolução automática do nome público do dono de cada deck (`publicProfiles/{uid}.displayName` + fallback `preferences.playerName`, sem expor e-mails/notas privadas), card **`Destaques da Plataforma`** (Maior Win Rate mín. 3j, Deck Mais Jogado, Comandante Mais Popular), alternância **`Decks & Donos`** / **`Comandantes`** pesquisável por dono/deck/comandante e 3 exportações em 1 clique (**`Copiar Resumo (Divulgação)`**, **`Exportar CSV (Decks & Donos)`** e **`Exportar JSON`**).
- **Versão & Cache-Busting atualizados** para `3.27.0` (`index.html`, `feedback-modal.view.js`, `metrics.cloud.js`).

### 2026-12-16 — `v3.26.0`: Unificação do Logo Blueprint v2 (Cores Laguna) Dentro e Fora do App
- **Ícones Externos, Favicon & PWA (`logo.svg`, `icon-maskable.svg`, `icon-512.png`, `icon-192.png`, `manifest.webmanifest`, `index.html`, `scripts/build-standalone.py`):** substituídos todos os antigos ícones arredondados pelo **Logo Blueprint v2 oficial nas cores Sun-Washed Laguna** (`rx="0"`, traços `square`/`miter`, `#F1D27A`, `#FCF8F0`, `#D7653A`, `#E2A64B`, `#4E3626`), com cache-busting `?v=3.26.0` e inlining automático do novo favicon no bundle standalone offline.
- **Marca Unificada Dentro do App (`components.css`, `match-share-card.canvas.js`, `deck-share-card.canvas.js`, `recap.canvas.js`, `recap.view.js`):** preservadas as cores Laguna do Logo Blueprint v2 inclusive no tema Noturno (Midnight), atualizado o selo nos Cards PNG de Partida e Bilio Recap para cantos vivos `0px`, e substituída a letra simples `B` no Card PNG de Deck pelo Logo Blueprint v2 vetorial completo.
- **Versão do Feedback Modal atualizada** para `3.26.0`.

### 2026-12-15 — `v3.25.1`: Card Pop-up de Novidades dos Brackets (Ativo até 21/12/2026)
- **Modal de Anúncio de Atualização (`src/components/ui/whats-new-modal.view.js`, `storage.service.js`, `index.html`, `main.js`):** card pop-up bilíngue (PT/EN) na estética Blueprint v2 anunciando os novos Brackets (dez/2026), o recálculo automático, a explicação `Por quê?`, as 59 Game Changers em 5 categorias e o Navegador GC na Bancada 2.0, com atalho **`Ver meus Decks →`**.
- **Expiração automática e exibição única:** programado para desativar automaticamente após `21/12/2026 23:59:59`, exibido apenas 1 vez por aparelho (`cmt_whats_new_seen_v1`), sem interromper links públicos de decks (`?d=...`) nem convites de amigo.
- **Versão do Feedback Modal atualizada** para `3.25.1`.

### 2026-12-15 — `v3.25.0`: Commander Brackets (Dez/2026), 59 Game Changers (5 Categorias), Seção & Navegador GC + Recálculo Automático
- **Motor Oficial de Brackets (Dez/2026) (`commander-brackets.data.js`, `card-classifier.js`, `deck-scoring.js`, `deck-legality.js`, `deck-analysis-meta.js`):**
  - Novos nomes e limites oficiais: **B1 Exibição (`0` GC)**, **B2 Battlecruiser (`0` GC)**, **B3 Clash (`≤3` GC, `0` Fast Mana Permanente, `0` combos de 2 cartas)**, **B4 High-Power (`≤6` GC, `≤3` Fast Mana Permanente, combos liberados, `0` MLD)** e **B5 Unlimited (sem limites / cEDH)**.
  - **Lista oficial de 59 Game Changers** organizada nas 5 categorias (*Disruption `17`, Tutores `15`, Vantagem de Recursos `11`, Fast Mana Permanente `12` e Peças de Combo `4`*), incluindo os desbanimentos **Griselbrand** e **Sylvan Primordial** (liberados no verificador de legalidade) e removendo cartas deslistadas (*Consecrated Sphinx*, *Coalition Victory*, *Panoptic Mirror*, *Biorhythm*).
  - Detecção automática de **Fast Mana Permanente**, **Combos de 2 cartas**, **Mass Land Denial (MLD)** e **Turnos Extras**, com registro detalhado dos motivos de classificação (`bracket.reasons`).
- **Seção Recolhível `Game Changers` & Bancada 2.0 (`deck-detail-cards.view.js`, `deck-detail-builder.view.js`, `deck-card-browser-modal.view.js`, `scryfall-collection.service.js`, `decks.handlers.js`):**
  - Seção recolhível `Game Changers` logo abaixo da Zona de Comando com contador dinâmico (`3/3`, `4/6`, `∞`), selo de Fast Mana, botão `+` e selo `GC` no canto inferior esquerdo de cada Game Changer (visual e texto).
  - Seletor de **Bracket Alvo** (`Auto · B1–B5`) e bloco **`4. Game Changers (Brackets)`** na Bancada 2.0 com atalhos das 5 categorias oficiais + modo dedicado no **Navegador Visual Paginado** carregando todas as 59 cartas em 1 lote Scryfall (`searchOfficialGameChangersPaginated`) com troca instantânea (`0ms`) entre categorias e avisos informativos sem bloquear a autonomia do jogador.
  - Sintaxe `is:gamechanger` e `is:fastmana` na busca da Decklist.
- **Recálculo Automático & Explicação Completa `"Por que este Bracket?"` (`deck-analysis-upgrade.service.js`, `main.js`, `deck-power-card.view.js`, `decks.view.js`):**
  - Migração automática em segundo plano (e imediata ao abrir qualquer deck) para todos os decks que já possuem decklist salva com análise anterior (`version < 4`).
  - Painel clicável **`Por quê?`** no Card de Poder exibindo resumo oficial do Bracket, placar das 4 regras, lista de todos os fatores detectados, Game Changers agrupadas pelas 5 categorias, MLD e Turnos Extras.
  - Versão do Feedback Modal atualizada para `3.25.0`.

### 2026-12-13 / 2026-12-14 — Fechamento do Dia (`v3.22.0` → `v3.24.0`)
- **Entregas da sessão (`v3.24.0` — Temas Dinâmicos por Comandante, Bancada em Decks Vazios & Auditoria das 53 Queries Scryfall):**
  - **Motor Dinâmico de Temas por Comandante (`theme-packages.data.js`, `deck-detail-builder.view.js`):** extração automática de qualquer tribo/subtipo da `typeLine` do(s) comandante(s) (250+ tribos do Magic com busca `t:<tribo> or o:"<tribo>"` e auto-detecção local de cartas já presentes na decklist) + análise semântica expandida para ~40 mecânicas reais de Commander; exibe apenas sugestões relevantes ao comandante (com link recolhido **`+ Ver catálogo completo`**).
  - **Bancada de Construção 2.0 sempre liberada em decks existentes sem decklist (`deck-detail-cards.view.js`, `deck-detail-builder.view.js`, `scryfall-collection.service.js`, `decks.handlers.js`):** pré-carregamento automático do(s) comandante(s) no Scryfall (`loadCommanderPreviewCards`), botão **`+ Iniciar com Comandante`** e semeadura automática do comandante na Zona de Comando ao adicionar a primeira carta via Navegador/Busca/Preencher.
  - **Auditoria ao vivo 53/53 queries Scryfall + precedência `or` + migração automática (`theme-packages.data.js`, `scryfall-collection.service.js`, `decklist-storage.service.js`):** corrigidas `Ganho de Vida` (`otag:lifegain-payoff` → `otag:lifegain-matters or ...`), `Tokens` (`otag:token-generator` → `otag:repeatable-token-generator or ...`) e `Terrenos · Untapped` (`is:untapped` → `-o:"enters tapped" ...`), envolvidas queries com `or` em `(...)` antes de `f:commander id<=...` e adicionada migração automática para pacotes já salvos.
- **Também publicado nesta sessão:**
  - **`v3.23.0` (Commit `a0e6d5ea14`):** blindagem completa do Cloud Sync (merge não-destrutivo CRDT-like em `src/lib/data/cloud-merge.js`, tombstones `deletedDecks`/`deletedMatches`, reconexão segura via `reconcileHubWithCloud()`, flag persistente `dirty`, flush em `pagehide`/`visibilitychange`/`signOut` e banner de alerta de Sync com guarda de 1 MB).
  - **`v3.22.0` (Commit `e835a140fe`):** reconhecimento em cascata de `flavor_name` (Universes Beyond — Marvel, LOTR, Godzilla, Secret Lair), separação fiel de artes (`daResolveCanonicalNonFlavorPrint`), banner interativo de escolha de versão em duplicatas (zero decisões automáticas pelo jogador), banner visível de Cartas Não Encontradas com `Buscar / Substituir` in-place e contador alinhado na aba `Decklist & Cartas`.
- **Pendências / lembretes para a próxima sessão:** acompanhar retorno dos usuários (Rafael e usuário do Brago), decidir próximos recursos de produto (Mão Inicial & London Mulligan interativo, preço estimado USD/R\$ do deck, Service Worker PWA offline) e revogar o token temporário do GitHub quando encerrar os deploys assistidos.

### 2026-12-14 — `v3.23.0`: Blindagem Completa do Cloud Sync (Merge Não-Destrutivo, Tombstones & Reconexão Segura)
- **Motivação:** bug reportado via Feedback Inbox de desaparecimento de deck recém-cadastrado na conta Google após dias sem acesso — auditoria revelou que o login/hidratação mesclava apenas `matches` (sobrescrevendo `registeredDecks`/`deckMeta`), o evento `online` fazia `setDoc` cego em abas antigas, e faltava flag persistente `dirty` + flush em `pagehide`/`visibilitychange`.
- **Entregas:**
  - **Engine pura de Merge Não-Destrutivo (`src/lib/data/cloud-merge.js`):** união CRDT-like (LWW Set + Maps) de `registeredDecks`, `deckMeta` (preservando `cardPrints`, `cardCategories`, `cardPackages`), `deckStyles`, `decklists`, `favorites`, `deckFolders` e `matches`, respeitando exclusões explícitas via tombstones com timestamp (`deletedDecks` / `deletedMatches`, limpos após 90 dias).
  - **Reconexão segura (`reconcileHubWithCloud` em `firebase.service.js`):** `window.addEventListener('online')` agora primeiro baixa e mescla a nuvem antes de subir, eliminando sobrescritas por abas/dispositivos antigos; `onSnapshot` também mescla quando há alterações locais pendentes.
  - **Flag persistente `dirty` + envio rápido + flush ao sair (`storage.service.js`, `firebase.service.js`):** registra `cmt_cloud_sync_dirty_v1` mesmo durante o boot antes do login concluir, acelera envio de mutações críticas para `220ms`, e força flush em `visibilitychange (hidden)`, `pagehide` e antes de `signOutFromCloud()`.
  - **Banner visível de alerta de Sync + guarda de 1 MB + aviso no Modo Demo (`index.html`, `main.js`):** exibe alerta no topo com **`Sincronizar agora`** (ou **`Exportar Backup JSON`** se atingir o limite de 1 MB do Firestore) e avisa usuários logados quando o Modo Demo está pausando o sync.
  - **Versão do Feedback Modal atualizada** para `3.23.0` (`feedback-modal.view.js`).

### 2026-12-13 — `v3.22.0`: Reconhecimento de `flavor_name` (Universes Beyond), Separação de Artes & Controle Total do Jogador
- **Motivação:** bug reportado via Feedback Inbox em decks do Moxfield contendo cartas com nome alternativo (`flavor_name`, ex.: Marvel *Awesome Android* / *Loki's Double* e reprints de *Senhor dos Anéis* como *The Party Tree*), que falhavam silenciosamente no `POST /cards/collection` do Scryfall e causavam divergência `100 → 98` (e `102 → 100` após cadastro manual).
- **Entregas:**
  - **Resolução em cascata para `flavor_name`, apóstrofos curvos e nomes localizados (`decklist-parser.js`, `scryfall-collection.service.js`):** normalização tipográfica (`’` → `'`, tags `*F*`/`*E*` do Moxfield) + fallback automático `is:flavorname` (preservando a edição/arte alternativa), seguido de `/cards/named?fuzzy=` e `lang:any` exato.
  - **Separação fiel entre arte `flavor_name` e edição oficial de Magic (`daResolveCanonicalNonFlavorPrint`):** linhas com nome alternativo (ex.: `1 Awesome Android`) mantêm a arte alternativa (`MSC #284`), enquanto linhas com o nome oficial sem código de set (ex.: `1 Containment Construct`) buscam a edição oficial não-flavor (`-is:flavorname`) em vez de duplicar o reskin mais recente.
  - **Banner interativo de escolha de versão em duplicatas de nomes diferentes (`deck-legality.js`, `deck-detail-cards.view.js`, `decks.handlers.js`):** o Bilio nunca decide nem apaga cartas sozinho — quando um deck singleton (Commander) possui a mesma carta cadastrada sob dois nomes diferentes, exibe ambas as versões/artes lado a lado com o botão **`Manter esta versão`** em 1 clique. Em formatos de 60 cartas (4 cópias), somam normalmente contra o limite de 4.
  - **Banner visível de Cartas Não Encontradas + modo Substituir no mesmo lugar (`deck-detail-cards.view.js`, `deck-detail-builder.view.js`, `decks.handlers.js`):** qualquer linha que não exista no Scryfall passa a ser listada explicitamente no topo com **`Buscar / Substituir`** (troca a linha in-place sem inflar a contagem) e **`Remover linha`**.
  - **Contador alinhado na aba `Decklist & Cartas` (`deck-detail.view.js`):** conta apenas o deck principal (excluindo Wishlist/Sideboard) e exibe selo explícito **`! N`** quando houver cartas não reconhecidas.
  - **Versão do Feedback Modal atualizada** para `3.22.0` (`feedback-modal.view.js`).

### 2026-12-12 — Fechamento do Dia (`v3.21.0`)
- **Publicação atômica no GitHub Pages:** `v3.21.0` publicada ao vivo em `usebilio/usebilio.github.io` (Commit **`7cfd1daef9`** · `117` arquivos limpos, `98` módulos JS, `0` erros em `scripts/validate-arch.py`).
- **Entregas do dia:**
  - **Pastas reais navegáveis na aba `Decks`:** ao mover um deck para dentro de uma pasta, ele sai da raiz de `Decks` e passa a viver dentro do Card de Pasta (com contagem de decks, Winrate agregado, histórico `V–D` e prévia dos decks). Clicar na pasta abre a tela interna com `← Voltar para Decks` (integrado ao `history-nav.js` e swipe-back no celular), enquanto busca/filtros de Bracket/Favoritos continuam encontrando decks dentro de pastas e a pílula `Ver todos` oferece visão plana opcional.
  - **Auto-detecção de cartas existentes nos Pacotes de Tema (`8×8`):** `resolveThemePackageAssignments` em `theme-packages.data.js` escaneia instantaneamente o texto oracle, tipos, keywords e sintaxe Scryfall (`o:`, `t:`, `otag:`, `mv<=`, `or`, `-` + sinônimos PT→EN) das cartas já carregadas do deck tanto para os 26 pacotes do catálogo quanto para `+ Novo Pacote` customizados — atualizando live os contadores da Bancada, do Navegador de Cartas e do `Preencher` automático sem duplicar o total `X/24`.
  - **Correção da Base de Mana na Bancada:** corrigida a busca de chave singular/plural (`'land'` vs `'lands'`) em `deck-detail-builder.view.js`, restaurando a contagem exata de terrenos (`ex.: 35/36`) em `3. Base de Mana (Terrenos)`.
- **Pendências / próximos passos sugeridos:** escolher quais itens da revisão geral priorizar (Mão Inicial & London Mulligan interativo, preço estimado USD/R\$ do deck, changelog de cartas ligado ao `⚑`, Service Worker PWA offline, ou exclusão individual de cartas auto-detectadas nos pacotes `8×8`) e revogar o token temporário do GitHub quando encerrar os deploys assistidos.

### 2026-12-10 / 2026-12-11 — Fechamento do Dia (`v3.13.0` → `v3.20.0`)
- **Publicação atômica no GitHub Pages:** `v3.20.0` publicada ao vivo em `usebilio/usebilio.github.io` (Commit **`e10b9ce110`** · `117` arquivos limpos, `98` módulos JS, `0` erros em `scripts/validate-arch.py`).
- **Âncora estável criada e verificada (`Rar.exe t` → Tudo OK):** `bilio-v3.17.0-ancora-estavel.rar` (510 KB · Commit `174d7f3ffa`).
- **Regra permanente estabelecida:** **Fluxo Test-First** — toda novidade é desenvolvida primeiro em staging isolado e compilada no arquivo fixo `bilio-testes.html` (com cópia no chat) para teste prévio antes de promover para `commander-match-tracker/` e subir no GitHub Pages.
- **Entregas do dia:**
  - `v3.13.0` → `v3.13.2`: link clicável de convite de amigo direcionado ao perfil, compartilhamento de decklist, limpeza automática da caixa de decklist ao abrir novo deck, som de clique em todos os botões/cards clicáveis do app e link do canal da Rebell Lily (`https://www.youtube.com/@RebellLily`) no rodapé.
  - `v3.14.0` → `v3.14.1`: **Card Visual de Compartilhamento de Deck (`1080 × 1350 PNG`)** com QR Code (corrigido travamento com timeout de 4,5s na arte Scryfall), **Sistema de Pastas** (criar/renomear/excluir + mover/remover direto nos cards), **Filtro por Bracket (`B1–B5`)**, **Ordenação de Decks** (Volume, Winrate, Alfabética × Crescente/Decrescente), **Busca de Comandante no Scryfall + colar/construir do 0** no cadastro de novo deck e **Filtro Multi-Oponentes** (ver jogos com 2+ amigos juntos).
  - `v3.16.0`: **Páginas Públicas de Decks (Modo Espectador + Link Curto `?d=...`)** usando a coleção `publicDecks/{deckId}` no Firestore (`firestore.rules v3.16.0` publicadas no Firebase Console).
  - `v3.17.0`: **Bancada de Construção 2.0** — 26 Pacotes de Tema `8×8` + `+ Novo Pacote`, **Navegador Visual Paginado** (`← Anterior` / `Próxima →`, `Ampliar 3×`, preços USD, patch cirúrgico in-place sem piscada e sem pulo de rolagem), **Preencher automático (`Auto-Fill`) + Barra Flutuante `Desfazer`**, atalhos de base de mana e clique tátil exclusivo em botões-chave (`bilio-key-press`).
  - `v3.18.0`: **Nova Estética Oficial Blueprint v2 (Sun-Washed Laguna & Midnight Periwinkle)** — malha milimetrada dupla, moldura perimetral dupla, cantos vivos `0px`, faixas técnicas, `Space Grotesk` + `JetBrains Mono`, responsividade para celulares estreitos e **QR Code Pixel-Perfect ISO** (`#000000` sobre `#FFFFFF`, `quietModules = 4`, `296 × 296 px` + alerta 1-clique **`Gerar QR Curto (Público)`**).
  - `v3.19.0`: **Contenção Mobile de Menus Flutuantes & Tags nas Caixas** — dropdowns (`Temas`, `Formato`, `Idioma`) em `position: fixed` sempre legíveis e dentro da tela (corrigido esmagamento de 52px e corte pela direita), `clampFloatingPopovers()` em filtros/pastas/menu da carta, `#kpi-strip` responsivo em 1 coluna abaixo de `480px` e `flex-wrap` + contenção de tags validados em `320px`, `375px` e `500px`.
  - `v3.20.0`: **Tema Claro Padrão (Laguna), Logo Botão Home (Animação do Jingle + Som Bell `1760 Hz`), Logo Girando em Loop nos Carregamentos & KPIs Exclusivos na `Visão Geral`** (`src/components/ui/bilio-loader.view.js`, watchdog automático `> 1,1s` e correção de especificidade `#kpi-strip:not(.hidden)`).
- **Pendências / lembretes:** testar `v3.20.0` em `https://usebilio.github.io` no celular e revogar o token temporário do GitHub quando encerrar os deploys assistidos.

### 2026-12-08 / 2026-12-09 — Fechamento do Dia (`v3.5.2` → `v3.12.2`)
- **Publicação atômica no GitHub Pages:** `v3.12.2` publicada ao vivo em `usebilio/usebilio.github.io` (`109` arquivos limpos, `90` módulos JS, `0` erros em `scripts/validate-arch.py`).
- **Decisões de produto consolidadas:** todos os antigos recursos PRO foram liberados gratuitamente para 100% dos jogadores (apenas Inbox/Métricas Admin permanecem restritos ao Admin); topo reduzido de 15 para 10 botões; Analisador de Decklist passou a viver exclusivamente dentro de cada deck; nomenclatura própria do Bilio **`Bancada de Construção`** (`Bancada` / EN: `Deck Blueprint`).
- **Entregas do dia:**
  - `v3.5.2`: auditoria geral, hardening de imports ES Modules, criação do ponto de restauração `.rar` e skill persistente `bilio-project` + regra `"Chega por hoje"`.
  - `v3.6.0` → `v3.6.1`: PRO liberado para todos, Performance unificada (`Sua Performance` + `Sala de Treinamento`), Modo Noturno em `Temas`, Central `Conta` unificando Perfil/Google, Som, Amigos e Feedback.
  - `v3.6.2`: dedicatória bilíngue no rodapé (*“Isso só é possível pois estou no ombro de gigantes.”* — Scryfall, Rebell Lily e comunidade).
  - `v3.7.0` → `v3.7.1`: painel expansível de filtros combináveis na Decklist (Tipo, Função, MV, Cor, Raridade, Mana Produzida, Subtipos/Tribos, Keywords, Minhas Categorias) + busca com sintaxe estilo Scryfall (`t:`, `o:`, `mv<=`, `r:`, `kw:`, `p:`, `-`).
  - `v3.8.0`: navegação Voltar nativa (`src/app/history-nav.js` via `History API` + gesto edge-swipe da borda esquerda com indicador flutuante `←`).
  - `v3.8.1`: explicações bilíngues por hover rápido (`260ms`) e toque longo (`420ms`, acima do dedo) em todas as 48 métricas e categorias da análise do deck.
  - `v3.8.2`: **Zona de Comando** separada e destacada no topo da Decklist (Comandante ou dupla Partner) nos modos Imagens e Texto, com detecção automática pelos dados do deck.
  - `v3.8.3`: abertura de decks e trocas de tela sempre no cabeçalho (`resetWindowOnContextChange: true` em `scroll-guard.js`), mantendo a trava de scroll em ações dentro da mesma página.
  - `v3.9.0`: **Companion (carta #101)** na Zona de Comando (parser + menu `⋯`) e **Verificador Automático de Legalidade** (contagem 100+1, identidade de cor, duplicatas não-básicas, banlist Scryfall e regras dos 10 Companions incluindo Kaheera) + filtro rápido `Ver só cartas ilegais`.
  - `v3.10.0`: **Wishlist · Futuras Mudanças** para decks de Commander (fora das 100 cartas, com adição rápida e botão `→ Deck`), **Sideboard (até 15 cartas)** para formatos não-Commander (`60 + 15 Sideboard`, limite de 4 cópias combinado Main + Sideboard e suporte a cartas `restricted` em Vintage e Limitado 40+).
  - `v3.11.0` → `v3.11.1`: lista completa A–Z de todos os decks de amigos (sem corte em 10/12), seleção de deck/comandante do amigo direto na aba `Vida`, vínculo automático `Vida ↔ + Reportar` (`resolveFriendByUidOrName`), atalho **`Mandar partida`** em `Conta → Amigos` + box de convite colado aos Oponentes, e pipas de identidade de cor nos seus próprios decks em `+ Reportar` e `Vida`.
  - `v3.12.0` → `v3.12.2`: correção do parser de comandante (eliminando falsos positivos como *Siege-Gang Commander*), regras oficiais de Comandante & Partner/Background/Doctor's Companion, **Bancada de Construção** com Operational Threshold (`Auto` / `MV 2–6`), **`Auto Basics`**, **`Cortar para 100`**, **Construtor Interno de Decks** com busca Scryfall respeitando regras do formato e controles por carta, além da **Teoria dos 4 Quadrantes clicável** listando todas as cartas avaliadas de cada quadrante.
- **Pendências / próximos passos:** testar a Bancada de Construção e os 4 Quadrantes clicáveis em `https://usebilio.github.io` e revogar o token temporário do GitHub quando encerrar os deploys assistidos.

---

## Histórico de Versões

### `v3.21.0` — Pastas Reais Navegáveis na Garagem, Auto-Detecção nos Pacotes 8×8 & Correção da Base de Mana
- **Pastas Reais na Aba `Decks` (`decks.service.js`, `decks.view.js`, `decks.handlers.js`, `history-nav.js`, `header.view.js`):** decks inseridos em pastas saem da lista raiz e aparecem dentro dos Cards de Pasta (com métricas agregadas e prévia); abrir pasta mostra cabeçalho com `← Voltar para Decks` (suportado pelo botão Voltar e swipe-back no celular); busca e filtros continuam encontrando decks em todas as pastas.
- **Auto-Detecção nos Pacotes de Tema `8×8` (`theme-packages.data.js`, `deck-detail-builder.view.js`, `deck-card-browser-modal.view.js`, `decks.handlers.js`):** classificação instantânea das cartas já existentes na decklist usando dados do Scryfall para todos os 26 pacotes do catálogo e pacotes customizados (queries Scryfall + sinônimos PT→EN), com contagem unificada na Bancada, Navegador de Cartas e `Preencher` automático.
- **Correção do Contador de Terrenos na Bancada (`deck-detail-builder.view.js`):** corrigida leitura da chave `'land'` em `bp.slots`, sincronizando `3. Base de Mana (Terrenos)` com a contagem real de terrenos da decklist.

### `v3.20.0` — Tema Claro Padrão, Logo Botão Home (Animação Jingle + Bell), Loader Giratório em Loop & KPIs Exclusivos na Visão Geral
- **Tema Claro (Sun-Washed Laguna) como Padrão Oficial (`index.html`, `src/lib/config/themes.config.js`):** novos acessos abrem sempre no tema Claro (`default`) com a pílula **`Claro`** ativa, mantendo **`Auto`** e **`Noturno`** opcionais no menu de Temas.
- **Logo Botão Home com Animação do Jingle + Som Bell (`index.html`, `src/components/ui/header.view.js`, `src/services/sound.service.js`, `src/styles/components.css`):** clicar no quadrado do logo ou na palavra `Bilio` retorna imediatamente para a `Visão Geral` (fechando decks/menus abertos e rolando ao topo), executando a animação sincronizada do Jingle (`0,82s`: impacto na sombra, giro/flash da estrela de 4 pontas, shockwave Terracotta + anel dourado do sino e rebote elástico) acompanhada apenas pelo toque cristalino do **Bell (`1760 Hz`)**.
- **Logo Girando em Loop nas Telas de Carregamento (`src/components/ui/bilio-loader.view.js`, `src/app/main.js`, views de Scryfall/Cards/Artes/Bancada/Páginas Públicas):** componente reutilizável `renderBilioSpinner` integrado em todas as telas de carregamento + watchdog automático `syncBilioSlowLoader` (`> 1,1s`) para qualquer operação mais demorada.
- **KPI Strip Exclusivo na `Visão Geral` (`src/styles/components.css`):** corrigida a especificidade de `#kpi-strip:not(.hidden)` / `#kpi-strip.hidden { display: none !important; }` para os 5 cards de resumo aparecerem apenas na `Visão Geral`.

### `v3.19.0` — Contenção Mobile de Menus Flutuantes & Tags nas Caixas (`320px–500px`)
- **Menus Flutuantes Sempre Legíveis no Viewport (`index.html`, `src/components/ui/header.view.js`, `src/app/main.js`, `src/styles/components.css`):**
  - Corrigida a regra CSS mobile que esmagava dropdowns `.nb-card-sm` dentro de wrappers estreitos (~52px) excluindo `[role="menu"]`, `[role="listbox"]`, `[data-deck-folder-card-popover]`, `[data-dl-menu-box]` e `#toast`.
  - `#theme-dropdown`, `#format-dropdown` e `#lang-dropdown` migrados para `position: fixed` (`z-index: 95`) com largura calculada (`min(296px, vw - 24px)`), margem mínima de `12px` dos dois lados e reposicionamento em `scroll` e `resize`.
  - Adicionado `clampFloatingPopovers()` para manter `#f-player-menu`, `[data-deck-folder-card-popover]` e `[data-dl-menu-box]` 100% dentro da tela em qualquer largura.
- **Cards KPI, Badges e Grids Contidos em Celulares Estreitos (`src/components/features/overview/overview.view.js`, `src/components/ui/deck-folder-card.view.js`, `src/styles/components.css`):**
  - `#kpi-strip` responsivo via CSS puro: **1 coluna** em celulares estreitos (`< 480px`), **2 colunas** (`480–1023px`, 5º card ocupando 2 colunas) e **5 colunas** no desktop (`>= 1024px`).
  - `flex-wrap`, `overflow-hidden` e `max-width: 100%` aplicados em todas as linhas internas de KPIs, cards de deck, Desempenho por Mesa e Ritmo das Mesas, garantindo `0` tags saindo das caixas e `0` overflow horizontal (validado em `320px`, `375px` e `500px`).

### `v3.18.0` — Estética Oficial Blueprint v2 (Laguna & Midnight), Responsividade Mobile Estreito & QR Code Pixel-Perfect
- **Nova Identidade Visual Blueprint v2 — Cores Sun-Washed Laguna & Midnight (`index.html`, `src/styles/tokens.css`, `src/styles/components.css`):**
  - Malha milimetrada técnica dupla no fundo, moldura perimetral dupla, geometria de cantos vivos (`0px`, preservando cantos arredondados das cartas Scryfall e do Contador de Vida), faixas de cabeçalho em largura total nos cards, 5 módulos KPI com cores e sombras deslocadas da paleta Laguna (e Midnight Periwinkle no escuro + herança automática nos 20 temas de Guildas/Estilhaços/Clãs), e tipografia `Space Grotesk` + `JetBrains Mono` com carregamento não-bloqueante.
- **Responsividade para Celulares Estreitos (`decks.view.js`, `deck-card-browser-modal.view.js`, `deck-detail-cards.view.js`, `deck-detail-builder.view.js`, `index.html`, `components.css`):**
  - Botão **`×` (Fechar)** do Navegador de Cartas sempre fixo no canto superior direito, barra de paginação com `flex-wrap`, busca/filtros rolando junto com a galeria no mobile; seletor de ordenação + botão `↓ Decrescente / ↑ Crescente` em `flex-wrap` sem cortar fora do card; removido `+` duplicado em `Nova pasta`; blindagem `max-width: 100%; min-width: 0;` para telas de `320px–420px`.
- **QR Codes Pixel-Perfect nos Cards de Deck (`qr-code.js`, `deck-share-card.canvas.js`, `decklist-share-modal.view.js`):**
  - Desenho em grade inteira exata (eliminado o bleed `Math.floor`/`Math.ceil`), preto puro `#000000` sobre `#FFFFFF`, margem branca padrão ISO (`quietModules = 4`), QR ampliado para `296 × 296 px` no card PNG e alerta 1-clique **`Gerar QR Curto (Público)`** quando o deck ainda está privado.

### `v3.17.0` — Bancada de Construção 2.0 (Pacotes 8×8, Navegador Visual Paginado, Preencher + Desfazer & Feedback Tátil de Botões)
- **Pacotes de Tema (8×8) & Sugestões Inteligentes (`theme-packages.data.js`, `deck-detail-builder.view.js`, `decklist-storage.service.js`):**
  - 26 pacotes curados ranqueados automaticamente conforme o comandante do deck, ativáveis em 1 clique, além do formulário **`+ Novo Pacote`** para pacotes customizados com nome, meta de cartas e query Scryfall própria — tudo persistido em `deckMeta[dk].themePackages` e `cardPackages`.
- **Navegador Visual Paginado do Scryfall (`deck-card-browser-modal.view.js`, `scryfall-collection.service.js`):**
  - Paginação real (**`← Anterior` / `Próxima →`**, 15 cartas por página, cache das páginas de 175 cartas do Scryfall, contador `X–Y de N`), alternância **Ampliar 3× / Grade 5×**, ordenação (`EDHREC`, `MV`, `USD`, `Nome`), filtros rápidos de MV/Tipo, preço em USD, link `Scryfall`, e **atualização cirúrgica in-place** ao clicar nas cartas (zero piscada, zero recarga de imagens e zero pulo de scroll).
- **Auto-Fill (`Preencher`), Base de Mana & Barra Flutuante `Desfazer` (Undo) (`decks.handlers.js`):**
  - Botão **`Preencher`** em pacotes de Tema e Utilidade (*Ramp*, *Card Draw*, *Interação*) respeitando identidade de cor e legalidade, com barra flutuante **`Desfazer`** em 1 clique (também ativa para **`Auto Basics`** e **`Cortar para 100`**).
  - Atalhos rápidos da Base de Mana (**`Untapped`**, **`Condicionais`**, **`Fetchables`**, **`MDFCs`**, **`Utilidade`**) abrindo direto o Navegador Paginado.
- **Feedback Tátil apenas em Botões-Chave (`components.css`, `main.js`):**
  - Micro-animação tátil elástica (`bilio-key-press`) aplicada exclusivamente em botões-chave (confirmação, voltar, adicionar/remover, paginação, preencher, desfazer e fechar), sem animações de opacidade que façam listas ou cards piscarem, respeitando `prefers-reduced-motion`.

### `v3.16.0` — Páginas Públicas de Decks (Modo Espectador + Link Curto `?d=...` + QR Code Limpo)
- **Coleção `publicDecks/{deckId}` no Firestore (`firestore.rules` + `src/services/cloud/public-decks.cloud.js`):**
  - Regras de segurança auditadas: `allow get: if true;` (qualquer terceiro com o link curto `?d=<slug>` pode ler o deck sem precisar de login), `allow list: if false;` (bloqueia listagem/scraping), e `create`/`update`/`delete` estritamente restritos ao dono autenticado com validação rigorosa dos 23 campos sem PII.
- **Controle `Público / Privado` & QR Code curto (`decklist-share-modal.view.js`, `deck-detail.view.js`):**
  - Botão **`Tornar Público`** dentro de `Compartilhar Deck` gera link curto `https://usebilio.github.io/?d=<slug>`, atualiza automaticamente o **QR Code do Card PNG** (muito mais limpo e rápido de ler) e exibe o selo clicável **`Público`** no cabeçalho do deck, com ações de **Copiar Link**, **Ver como espectador**, **Atualizar página** e **Tornar Privado**.
- **Página Pública em Modo Espectador (`decklist-share-modal.view.js`):**
  - Terceiros que abrem `?d=<slug>` visualizam uma página somente leitura completa (sem nenhum botão de edição): nome, autor, formato, identidade de cor, Bracket/Poder, estrutura (`Terrenos`, `Ramp`, `Draw`, `Interação`), Curva de Mana, Zona de Comando, busca de cartas, modos **Imagens / Texto** com links clicáveis para o Scryfall, e botões **Copiar Link do Deck**, **Copiar Lista**, **Baixar `.txt`** e **Salvar cópia**.

### `v3.15.2` — Gestão Rápida de Decks nas Pastas & Ordenação Crescente/Decrescente
- **Adicionar e remover decks das pastas em 1 clique (`deck-folder-card.view.js`, `decks.view.js`, `decks.handlers.js`):**
  - Novo botão de **Pasta** no canto superior direito de cada card de deck (ao lado da estrela `★`), abrindo um menu rápido para mover para qualquer pasta, remover da pasta ou criar uma nova pasta sem abrir a página do deck.
  - Novo painel **checklist em lote** ao criar uma pasta, ao clicar em **`Decks`** em `Gerenciar pastas` ou ao clicar em **`Adicionar / remover decks`** dentro de uma pasta filtrada — permitindo marcar/desmarcar vários decks de uma vez.
- **Ordenação completa + Crescente (`↑`) / Decrescente (`↓`) (`store.js`, `decks.service.js`, `decks.view.js`, `decks.handlers.js`):**
  - Seletor unificado com **Volume de jogos**, **Winrate (Taxa de Vitória)**, **Ordem alfabética**, **Desempenho Ponderado (Wilson)**, **Favoritos** e **Mais vitórias**, acompanhado do botão **`↑ Crescente` / `↓ Decrescente`** (`A → Z` / `Z → A` no modo alfabético).

### `v3.15.1` — Hotfix: Travamento do Card PNG do Deck com Arte do Scryfall
- **Correção crítica em `deck-share-card.canvas.js`:** desembrulha corretamente `artImages[key].img` (objeto `{ name, artCrop, img }` retornado por `loadCommanderArtImages`) antes de chamar `ctx.drawImage()`, eliminando o `TypeError` silencioso que mantinha o modal preso em *"Gerando Card do Deck & QR Code..."* quando a arte oficial do Scryfall carregava em produção.
- **Renderização instantânea + timeout seguro (`decklist-share-modal.view.js` + `decklist-share.codec.js`):** o card aparece em menos de `0.65s` mesmo com Scryfall lento (atualizando a arte automaticamente quando chegar), possui teto de `5s` e proteção `try/catch`, além de leitura/escrita concorrente no `CompressionStream` para decklists extensas.

### `v3.15.0` — Pastas de Decks, Filtro de Bracket, Cadastro com Scryfall + Bancada do 0 & Filtro Multi-Oponente
- **Sistema de Pastas para Decks (`deck-style.service.js`, `decks.service.js`, `decks.view.js`, `decks.handlers.js`, `deck-folder-card.view.js`, `deck-detail.view.js`, `backup.service.js`):**
  - Crie, renomeie e exclua pastas personalizadas (ex.: *Casuais*, *Favoritos*, *cEDH*, *Em Teste*) sem nunca apagar os decks dentro delas, com persistência local + inclusão automática no backup JSON e sincronização via `deckMeta[dk].folder`.
  - Filtre a Garagem de Decks por pasta (`Todas`, cada pasta criada com contagem e `Sem pasta`), visualize a etiqueta da pasta nos cards e na tabela, e mova qualquer deck de pasta direto no cabeçalho da página do deck ou já no cadastro.
- **Filtro de Bracket na Garagem de Decks (`decks.service.js`, `decks.view.js`, `decks.handlers.js`):**
  - Assim que pelo menos um deck possui Bracket identificado na análise (`B1`–`B5`), a barra de filtros dos Decks exibe automaticamente os botões coloridos de Bracket (`Todos`, `B1`–`B5` e `Sem Bracket`) com contadores ao vivo.
- **Cadastro de Novo Deck aprimorado (`decks.view.js`, `decks.handlers.js`, `deck-detail-cards.view.js`):**
  - **Busca ao vivo no Scryfall** direto nos campos de **Comandante** e **Comandante 2 (Partner)** com miniatura, custo de mana, tipo e preenchimento automático do nome do deck e da identidade de cor (além de alerta se dois Partners não forem compatíveis).
  - **3 modos de início:** **`Apenas registrar`**, **`Colar Decklist`** (caixa inline que salva e já executa a análise/Bracket no Scryfall) e **`Começar do 0 na Bancada`** (semeia o comandante na Zona de Comando e abre direto a **Bancada de Construção** com metas de Terrenos, Ramp, Card Draw, Interação e Tema 8×8 prontas).
- **Filtro Multi-Oponente nas Partidas (`store.js`, `matches.repository.js`, `index.html`, `filters-bar.view.js`, `header.view.js`, `opponents.handlers.js`, `opponents.view.js`):**
  - Seletor múltiplo de oponentes com busca interna e caixas de marcação: selecione 2 ou mais oponentes (ex.: *Josué* + *Henrique*) para filtrar apenas as partidas em que **todos os selecionados jogaram juntos com você**, com chips removíveis individuais na barra de filtros ativos.

### `v3.14.0` — Card Visual de Compartilhamento de Deck (`1080 × 1350 PNG`) + QR Code Scannable
- **Gerador de QR Code puro zero-dependência (`src/lib/share/qr-code.js`):** codificador ISO/IEC 18004 completo em ES Module (Versões 1–40, modo Byte, Reed-Solomon GF(256), ECC Level L, máscaras e avaliação de penalidade), gerando QR Codes reais escaneáveis tanto para links curtos quanto para decklists compactadas `#deck=...`.
- **Card Visual de Deck (`src/lib/share/deck-share-card.canvas.js`):** renderiza imagem `1080 × 1350 PNG` no padrão visual do Card de Partida do Bilio com arte `art_crop` oficial do Scryfall (divisão 50/50 para Partner), borda dourada, identidades de cor, Bracket/Poder ou Win Rate, estrutura (`Terrenos`, `Ramp`, `Card Draw`, `Interação`), gráfico de **Curva de Mana (`0–6+`)**, selo de legalidade e **QR Code** pronto para escanear com a câmera do celular.
- **Modal unificado `Compartilhar Deck` (`decklist-share-modal.view.js` + `deck-detail.view.js`):** disponível no cabeçalho de qualquer deck e na aba `Decklist & Cartas`, com alternância **Escuro (Midnight) / Claro (Bilio)**, troca **QR: Bilio / Link externo**, botões **Compartilhar Card**, **Baixar PNG**, **Copiar imagem**, e sub-aba **Link & Texto (`.txt`)**.

### `v3.13.1` — Som de Botão Universal & Link do Canal da Rebell Lily no Rodapé
- **Cobertura global de áudio (`sound.service.js`):** ampliado o seletor global do som de teclado mecânico para cobrir também pastas/cards de decks (`.nb-folder-clickable`, `[data-select-deck]`, `[data-jump-deck]`), linhas interativas de tabela (`.interactive-row`, `[data-select-player]`, `[data-filter-ecmd]`), barras/pontos de gráficos (`[data-click-month]`), links (`a[href]`), caixas de seleção (`checkbox`/`radio`), seletores (`<select>`) e elementos com `role="button"`/`role="switch"`/`role="option"`, com proteção antiduplicação (`35ms`) para cliques em controles aninhados.
- **Link no rodapé (`index.html` + `header.view.js`):** nome de **Rebell Lily** agora é clicável em PT e EN apontando para `https://www.youtube.com/@RebellLily`.

### `v3.13.0` — Link de Perfil de Amigo Direto, Compartilhamento de Decklist (Link Interativo + `.txt`) & Correção da Caixa de Colar Decklist
- **Link de Amigo direcionado ao Perfil do Amigo (`friends.cloud.js`, `friends.view.js`, `friends.handlers.js`, `data-hub-modal.view.js`):**
  - Código de convite (`?add=CODE` / `#add=CODE` / `?amigo=CODE`) agora é salvo em `sessionStorage`/`localStorage` para sobreviver ao redirect do login Google no celular e reavaliado após carregar a lista de amizades.
  - Abrir o link direciona direto ao **Perfil do Amigo** completo (avatar, nome, código e prévia dos decks compartilhados com identidades de cor), oferecendo ações imediatas conforme o vínculo (**`Adicionar amigo`**, **`Aceitar pedido de amizade`**, **`Abrir nos Amigos`** já expandido ou **`Mandar partida`**).
  - Campo de adicionar amigo agora aceita tanto o código curto quanto colar o link completo, com botão **`Ver perfil`**, atalho **`Copiar link de amigo`** no perfil em `Conta`, botão **`Compartilhar`** nativo e limite de publicação alinhado ao Firestore (`80` decks).
- **Compartilhar Decklist (`src/lib/share/decklist-share.codec.js` + `src/components/ui/decklist-share-modal.view.js`):**
  - Novo botão **`Compartilhar`** na aba `Decklist & Cartas` e **`Compartilhar lista`** no cabeçalho do deck.
  - Gera **Link Interativo Bilio (`#deck=...`)** compactado via `CompressionStream('deflate-raw')` (funciona no GitHub Pages sem precisar de servidor ou login), além de **Compartilhar nativo (WhatsApp/celular)**, **Copiar texto (Moxfield/Arena)** e **Baixar `.txt`**.
  - Quem abre o link visualiza a decklist completa com imagens do Scryfall, Zona de Comando, legalidade e botão **`+ Salvar na minha Garagem`** em 1 clique.
- **Correção da caixa de colar decklist entre decks (`store.js`, `deck-detail-cards.view.js`, `decks.handlers.js`):** o rascunho agora é vinculado ao deck ativo (`deckXrayDecklistDraftDeck`) e limpo ao trocar/fechar/criar decks, garantindo que um deck novo sempre abra com a caixa vazia.

### `v3.12.2` — Cartas Clicáveis na Teoria dos 4 Quadrantes
- **Quadrantes expansíveis (`deck-analysis-results.view.js` + `decks.handlers.js`):** clicar em qualquer um dos 4 quadrantes (*Desenvolvimento*, *Paridade*, *Na Frente* ou *Atrás*) abre um painel dedicado logo abaixo listando o critério usado e todas as cartas avaliadas daquele quadrante como links clicáveis para o Scryfall — no mesmo estilo dos 4 pilares de Poder da Decklist.
- **Lista completa de cartas por quadrante (`karsten-theory.js` + `deck-analysis-meta.js`):** limite de captura ampliado de `8`/`6` para `60`/`40` cartas por quadrante, com recálculo instantâneo a partir do cache em memória para análises salvas antes desta versão.

### `v3.12.1` — Identidade Própria: "Bancada de Construção"
- Renomeado o painel **`Modo Commander Template`** para **`Bancada de Construção`** (EN: `Deck Blueprint`) em `deck-detail-builder.view.js` e o botão de agrupamento **`Template`** para **`Bancada`** (EN: `Blueprint`) em `deck-detail-cards.view.js`, alinhando a nomenclatura à identidade editorial do Bilio (*Garagem de Decks* & *Sala de Treinamento*).

### `v3.12.0` — Correção de Comandante/Partner (Regras Oficiais MTG), Modo Commander Template & Construtor Interno de Decks
- **Correção definitiva de falso comandante no parser (`decklist-parser.js`):** removida a regra que marcava cartas com a palavra `"Commander"` no nome (como *Siege-Gang Commander* ou *Commander's Sphere*) como comandante e endurecidos os cabeçalhos de seção (`Commander`, `Deck`, `Sideboard`, `Wishlist`).
- **Regras oficiais de Comandante & Partner (`deck-legality.js` + `deck-grouping.js`):** `canCardBeCommander()` valida Criaturas Lendárias, Veículos/Naves Lendárias com P/R, texto *"can be your commander"*, Planeswalkers em Brawl/Oathbreaker e Incomuns em PDH — nunca aceitando criaturas não-lendárias; `canPairAsCommanders()` valida **Partner**, **Partner with**, **Friends forever**, **Choose a Background + Background** e **Doctor's Companion + Time Lord Doctor**; sem seleção aleatória quando a lista não define comandante (exibe seletor direto dos comandantes legais encontrados na lista).
- **Modo Commander Template (`deck-detail-builder.view.js` + `deck-grouping.js`):** novo agrupamento **`Template`** com barra de **Operational Threshold (`MV 2–6` / `Auto`)**, metas vivas de **Terrenos, Ramp, Card Draw, Interação e Tema (8×8)**, botões **`+ Buscar`** pré-filtrados no Scryfall pelas cores e formato do deck, **`Auto Basics`** (balanceia terrenos básicos pelos pips de mana das mágicas) e **`Cortar para 100`** (move excedentes para a Wishlist sem perder cartas).
- **Editor interno completo de decks (`decks.handlers.js` + `deck-detail-cards.view.js`):** painel **`+ Adicionar cartas`** com busca ao vivo no Scryfall respeitando identidade de cor, banlist e limite de cópias do formato (toggle `Regras do formato: ON/OFF`), além de controles em cada carta (**Definir/Trocar/Remover Comandante** respeitando Partner, **`−`/`+`** para terrenos básicos e formatos de 4 cópias, **Mover para Wishlist/Sideboard** e **Remover do deck**).

### `v3.11.1` — Identidade de Cor nos Seus Decks (+ Reportar & Aba Vida)
- **Pipas de mana nos seus próprios decks:** adicionada a renderização de `renderManaIdentityHtml` (incluindo suporte a decks explicitamente Incolores) em todos os botões de **`Seus decks`** na aba `+ Reportar` (`report.view.js`) e de **`Atalho: Meus Decks do Bilio`** no painel do assento na aba `Vida` (`life-counter.view.js`).
- **Detecção ampliada de identidade de cor (`deck-style.service.js` + `mana-identity.data.js`):** adicionado fallback automático para duplas Partner (`A // B`), fallback pela análise Scryfall salva (`deckAnalysis.landbase.colorBalance`), helper `isDeckKnownColorless()` e registro de `Deadpool, Trading Card` (`BR`).

### `v3.11.0` — Lista Completa de Decks de Amigos, Vínculo Total Vida ↔ Report & Atalho "Mandar Partida"
- **Todos os decks dos amigos em ordem alfabética (sem corte):** removidos os limites `.slice(0, 10)` no `+ Reportar` e `.slice(0, 12)` no Contador de Vida (e limite de publicação ampliado de 80 para 200 decks), exibindo todos os decks do amigo (e seus próprios decks) em ordem alfabética com pipas de mana e rolagem interna limpa.
- **Seleção de comandante/deck do amigo direto no Contador de Vida:** no painel do assento na aba `Vida`, os decks do amigo vinculado agora aparecem imediatamente abaixo do botão `Vincular Amigo do Bilio`, aplicando o comandante/Partner e arte Scryfall com 1 clique.
- **Vínculo automático Vida ↔ Report (`resolveFriendByUidOrName`):** o vínculo com o amigo (`friendUid`) e o deck selecionado agora permanecem conectados da aba `Vida` para o `+ Reportar` (e também vinculam automaticamente quando o nome digitado coincide com um Amigo Bilio).
- **"Mandar partida" mais acessível:** o box `Mandar partida para: [Amigo]` foi movido para logo abaixo dos `Oponentes / Amigos Bilio` no `+ Reportar`, e cada amigo (e cada deck expandido) dentro de **`Conta → Amigos`** agora possui o botão direto **`Mandar partida`**.

### `v3.10.0` — Wishlist (Commander), Sideboard (60 + 15) & Restrição Vintage
- **Wishlist · Futuras Mudanças (formatos de Commander):** nova seção dedicada abaixo da decklist (`#dl-wishlist-section`) para registrar ideias de upgrades sem afetar a contagem de 100 cartas, a análise de curva/Karsten/Goldfish nem a legalidade do deck; aceita seções `Wishlist` / `Maybeboard` / `Considering`, adição rápida pela UI, remoção em 1 clique e botão **`→ Deck`** para promover cartas direto para o deck principal.
- **Sideboard até 15 cartas (formatos não-Commander — Construído 60+15 e Limitado):** suporte completo à seção `Sideboard` / `Reserva` (`#dl-sideboard-section`), adição/remoção rápida pela UI, contagem **`60 + 15 Sideboard`** no banner de legalidade, checagem do limite máximo de 15 cartas e verificação oficial de **máximo de 4 cópias somando Main Deck + Sideboard** (além de cartas **`restricted` = máx. 1 cópia** em Vintage e mínimo de 40 cartas em Limitado).

### `v3.9.0` — Mecânica de Companion (Carta 101) & Verificador de Legalidade do Deck
- **Companion (carta #101):** suporte nativo no parser (`Companion` / `Companheiro` / `*CMPN*` / `#companion`) e no menu `⋯` de qualquer carta com habilidade Companion (**`Definir como Companion (101ª)`** salvo em `deckMeta[deck].companion` na Nuvem Google).
- **Zona de Comando com Companion:** exibido em destaque com selo **`★ COMPANION (101ª)`** ao lado do(s) comandante(s), separado do restante do deck e excluído das 99 cartas embaralhadas no simulador Goldfish.
- **Verificador Automático de Legalidade (`src/lib/deck-analysis/deck-legality.js`):** banner compacto na aba `Decklist & Cartas` (`✓ Deck Legal` ou `! N problema(s)`) validando em tempo real pelo formato ativo + dados do Scryfall:
  1. **Contagem de cartas** (`100` + `1` Companion opcional = `101` em Commander; `60`/`100` em Brawl; `60+` em Construído).
  2. **Identidade de cor** comparada ao(s) comandante(s) (inclusive para o Companion).
  3. **Duplicatas ilegais** (respeitando terrenos básicos e cartas oficiais de cópias ilimitadas como *Relentless Rats*, *Shadowborn Apostle*, *Seven Dwarves* e *Nazgûl*).
  4. **Banlist / Legalidade oficial do Scryfall** (`card.legalities[formato]`).
  5. **Restrições oficiais dos 10 Companions** (incluindo **Kaheera** — todas as criaturas devem ser Cat, Elemental, Nightmare, Dinosaur ou Beast —, Lurrus, Gyruda, Obosh, Jegantha, Keruga, Umori, Zirda e Yorion).
- **Filtro rápido de cartas ilegais:** botão **`Ver só cartas ilegais`** e eixo **`Legalidade`** dentro de `Filtros` + selo coral em cada carta sinalizada explicando o motivo exato.

### `v3.8.3` — Abertura de Páginas & Decks Sempre no Cabeçalho
- `src/app/scroll-guard.js` + `src/app/main.js`: adicionado `resetWindowOnContextChange: true` para resetar `window.scrollTo(0, 0)` automaticamente sempre que o contexto de tela muda (ex.: clicar em um deck lá embaixo na Garagem, abrir um deck pela Visão Geral / Sala de Treinamento ou trocar de sub-aba), mantendo a preservação de scroll intacta em todas as interações dentro da mesma tela.

### `v3.8.2` — Zona de Comando Separada na Decklist (Comandante / Partners)
- O(s) comandante(s) do deck agora ficam **destacados e separados em uma seção própria no topo (`Zona de Comando`)**, acima de **`Restante do Deck`**, tanto no modo **Imagens** quanto no modo **Texto** (`src/components/features/decks/deck-detail-cards.view.js` + `partitionDeckCardsForDisplay()` em `src/lib/deck-analysis/deck-grouping.js`).
- **Detecção automática inteligente (`isDeckCommanderCard`):** mesmo quando a decklist é colada sem o cabeçalho `Commander` / `Comandante` (ou `*CMDR*`), o Bilio identifica automaticamente o comandante ou dupla **Partner** a partir dos dados do deck, sem misturá-lo nas Criaturas.

### `v3.8.1` — Explicações por Hover & Segurar o Dedo nas Análises do Deck
- Adicionadas explicações bilíngues (PT/EN) em todas as categorias de análise do deck: **Poder da Decklist**, **Letalidade**, **Velocidade**, **Consistência**, **Interação**, **Bracket Recomendado**, **Game Changers (`GC x/3`)**, **Curva / Screw / Flood / Avg MV / Ramp Travado**, **Equilíbrio de Cores**, **Fórmula Frank Karsten**, **Papel na Mesa (*Who's the Beatdown?*)**, **Teoria dos 4 Quadrantes**, **Pacotes Hipergeométricos (`Mão 7`, `Até T4`, `1 Mull.`)**, **Curva de Mana (`Threshold MV`)** e **Assentos do Goldfish**.
- Melhorias em `src/components/ui/tooltip.js` e `src/styles/components.css`: resposta rápida no hover (`260ms` via `data-tip-fast`), suporte aprimorado a **segurar o dedo (`420ms` long-press)** com posicionamento acima do dedo para não tampar a leitura e bloqueio do menu nativo de seleção de texto (`.tip-pressable` + `contextmenu`).

### `v3.8.0` — Gesto de Voltar no Celular & Histórico de Navegação Nativo
- Novo módulo `src/app/history-nav.js` integrando o Bilio com a API `window.history` (`pushState` / `popstate`) e gesto **edge-swipe da borda esquerda** (com indicador visual flutuante `←` compatível com Modo Claro e Modo Noturno).
- Deslizar da esquerda para a direita (ou usar o botão Voltar do Android/iOS/navegador) agora navega de volta dentro do app seguindo a hierarquia real: fecha modais/cartas ampliadas → volta de sub-abas internas → sai da Página do Deck/Oponente → retorna à aba anterior até a `Visão Geral` (e só sai do app quando já está na raiz, sem prender o usuário).
- Evita reabrir modais já fechados no `✕`, pulando slots duplicados automaticamente.

### `v3.7.1` — Filtros Scryfall Avançados & Sintaxe de Busca na Decklist
- **Novos metadados do Scryfall nos filtros da Decklist:** **Raridade** (`Comum`, `Incomum`, `Rara`, `Mítica`), **Mana Produzida** (`W/U/B/R/G/Incolor`), **Subtipos / Tribos** extraídos do `type_line` e **Keywords / Habilidades** (`Flying`, `Haste`, `Flash`, etc.), todos carregados no mesmo JSON do Scryfall sem requisições extras.
- **Busca com sintaxe estilo Scryfall** direto na caixinha da Decklist: suporta `t:` / `type:`, `o:` / `oracle:`, `kw:` / `keyword:`, `mv` / `cmc` (`=`, `<`, `<=`, `>`, `>=`), `r:` / `rarity:`, `c:` / `ci:`, `p:` / `produces:`, `s:` / `set:`, frases entre aspas (`o:"draw a card"`) e negação com `-` (ex.: `-t:land`).

### `v3.7.0` — Filtros Combináveis na Decklist do Deck
- Novo painel expansível **`Filtros`** dentro de **`Decks → [Deck] → Decklist & Cartas`** (`src/components/features/decks/deck-detail-filters.view.js` + facetas puras em `src/lib/deck-analysis/deck-grouping.js`).
- Permite combinar seleções específicas por **Tipo** (incluindo tipos múltiplos como Criatura Artefato), **Função** (`Ramp`, `Card Draw`, `Interação`, `Remoção Global`, `Tutores`, `Finalizadores`, `Interação Grátis`, `Game Changers`, `Sinergia & Tema`, `Terrenos / MDFC`), **Valor de Mana (`MV 0` a `6+`)**, **Identidade de Cor (`W/U/B/R/G/Incolor`)** e **Minhas Categorias** (incluindo `Sem categoria`), sempre exibindo a contagem real de cartas presentes naquela lista.
- Faixa de chips ativos com remoção em um clique e botão **`Limpar filtros ×`**, além de busca ampliada por nome, tipo, texto de regra e keywords.

### `v3.6.2` — Agradecimentos no Rodapé
- Adicionado bloco editorial bilíngue (PT/EN) de agradecimentos no rodapé destacando a frase *“Isso só é possível pois estou no ombro de gigantes.”*, a biblioteca do **Scryfall**, **Rebell Lily** e toda a comunidade de Magic.

### `v3.6.1` — Nomes da Aba Performance & Analisador Exclusivo por Deck
- **Sub-abas de Performance renomeadas:** `Visão & Benchmarks` → **`Sua Performance`** (`Your Performance`) e `Coach & Arquétipos` → **`Sala de Treinamento`** (`Training Room`).
- **Analisador de Decklist exclusivamente dentro de cada deck:** removida a sub-aba solta `Analisador de Decklist` de `Performance` (e o módulo obsoleto `performance-analyzer.view.js`); o fluxo completo de colar/importar decklist, Karsten, 4 Quadrantes, Bracket B1–B5 e Goldfish agora vive exclusivamente na Página Dedicada de cada deck (**`Decks → [Deck] → Decklist & Cartas / Análise & Goldfish`**).
- Botões de atalho na `Sala de Treinamento` agora abrem diretamente o deck escolhido em `Decks` na sub-aba adequada.

### `v3.6.0` — Recursos PRO Liberados para Todos, Performance Unificada & Topo Limpo
- **100% gratuito para todos os jogadores:** `canAccessProFeatures()` agora retorna `true` para todos (Coach, Analisador de Decklist, Karsten, 4 Quadrantes, Goldfish, Notas de Poder e Bracket B1–B5 liberados sem trava; apenas Inbox/Métricas Admin continuam restritas ao Admin).
- **Coach mesclado dentro de `Performance`:** os 4 módulos de Coach foram incorporados em `src/components/features/performance/`, formando 3 sub-abas limpas (**`Visão & Benchmarks`**, **`Coach & Arquétipos`** e **`Analisador de Decklist`**) e removendo o botão separado `Coach PRO` do topo.
- **Modo Noturno dentro de `Temas`:** removido o botão isolado de Lua/Sol do topo e adicionada barra rápida **`Auto` / `Claro` / `Noturno`** no topo do menu de Temas.
- **Central Unificada do Jogador (`Conta`):** **Amigos**, **Perfil / Login Google**, **Som de teclado mecânico**, **Feedback** e **Backup `.json`** foram unificados em um único painel com abas (**`Conta & Som`**, **`Amigos`** com badge de convites e **`Feedback`**), reduzindo o topo de **15 para 10 botões**.

### `v3.5.2` — Auditoria Completa, Hardening de Estado & Deploy Atômico *(Versão Base)*
- `scripts/validate-arch.py`: detecção automática de funções e variáveis exportadas usadas sem `import` explícito nos 87 módulos.
- Imports explícitos corrigidos em `src/components/features/decks/deck-detail.view.js` (`scryfallCardUrl`) e `src/components/features/decks/deck-detail-analysis.view.js` (`canAccessProFeatures`).
- Sincronização `Coach PRO ↔ Página do Deck` (`chSyncActiveDeckContext()`, cache de cartas atualizado ao analisar pelo Coach, reset de sub-aba/modais em `data-coach-jump-deck`).
- `src/services/storage/backup.service.js`: limpeza de `daDeckCardsCache` e `daUiState` em importação `.json`, troca de conta Google e Reset de Fábrica.
- Limpeza de metadados pós-migração em `tabs.registry.js`, `data-hub-modal.view.js` e versão `3.5.2` em `feedback-modal.view.js`.
- Publicação atômica via GitHub Git Data API (commit `1ae492537e`) validada ao vivo em `usebilio.github.io` com `0` erros no console e `0` erros 404.

### `v3.5.0` — Card Visual de Compartilhamento de Partida (`1080 × 1350 PNG`)
- Novos módulos: `src/services/scryfall-art.service.js`, `src/lib/share/match-share-card.canvas.js`, `src/components/ui/match-share-modal.view.js`.
- Botão de ícone de compartilhar em todas as partidas do Histórico e em "Últimas 10 Partidas / Compartilhar última" da Página do Deck.
- Artes `art_crop` via Scryfall (incluindo divisão 50/50 para Partner e fallback *fuzzy*), grade adaptativa para 1v1 / 3P / 4P+, selo `★ VENCEDOR`, temas **Escuro (Midnight)** e **Claro (Bilio)**, e ações **Compartilhar**, **Baixar PNG** e **Copiar imagem**.

### `v3.4.0` — Arquitetura Caminho 1 (Separação de Responsabilidades · Zero-Build)
- Reorganização completa de `src/` em `src/app/`, `src/components/ui/`, `src/components/features/`, `src/services/`, `src/lib/` e `src/styles/` (zero arquivos soltos, 100% `kebab-case`, zero cross-feature imports).
- Divisão do monolito `deck-analyzer.service.js` (1.983 linhas) em 10 módulos focados (`scryfall-collection.service.js`, `decklist-storage.service.js` e `src/lib/deck-analysis/*`).
- Divisão de `deck-detail.view.js` (969 linhas) em 4 sub-views (`deck-detail.view.js`, `deck-detail-cards.view.js`, `deck-detail-modals.view.js`, `deck-detail-analysis.view.js`).
- Criação de `scripts/validate-arch.py` e atualização de `ARCHITECTURE.md` e `scripts/build-standalone.py`.

### `v3.3.2` — Identificação Automática de Edições (`(SET) NUM`) + Seletor Manual de Artes (`⋯`)
- Parser captura `(SET) NUM` (Moxfield / Archidekt / ManaBox / Arena) para carregar a arte exata no Scryfall, com fallback automático para a arte padrão do Scryfall quando omitido ou inválido.
- Botão de 3 pontinhos (`⋯`) no topo direito de cada carta abrindo menu rápido (**Trocar arte / edição**, **Categorizar carta**, **Ampliar carta**) e modal visual com todas as impressões oficiais do Scryfall, salvo em `deckMeta[deck].cardPrints`.

### `v3.3.1` — Fallback em Memória para `localStorage` Bloqueado
- `src/services/storage/storage.service.js`: `memoryStore` + `localStorageFailedKeys` para evitar perda silenciosa em iframes isolados ou navegadores sem cota/permissão de `localStorage`.

### `v3.3.0` — Página Dedicada do Deck & `Decklist & Cartas` Gratuita
- Aba Decks separada em Garagem em largura total → Página Dedicada do Deck (`← Voltar para Decks`) com 3 sub-abas:
  - `Resumo` (estatísticas, trajetória, mesas, turnos, últimas 10 partidas, customizador e resumo PRO);
  - `Decklist & Cartas` (**grátis para todos**: Imagens Scryfall + Texto Moxfield, agrupamento por Tipo / Função / Minhas Categorias, criador de categorias próprias salvo na Nuvem Google, busca e zoom);
  - `Análise & Goldfish` (**exclusivo PRO / Admin**).

### `v3.2.0` — Literatura Clássica de Magic + Persistência de Decklist
- Fórmula de Terrenos e Fontes Coloridas de Frank Karsten (99 cartas, T1–T4), *Who's the Beatdown?* (Mike Flores), Teoria dos 4 Quadrantes e Goldfish por Assento (PVDDR / Reid Duke).
- Tooltips bilíngues (`Curva`, `Screw`, `Flood`, `Avg MV`, `Ramp Travado`) e decklists `.txt` sincronizadas em backup `.json` e Firebase Cloud.

### `v3.1.0` — Modo Escuro Midnight Periwinkle & Correção Force-Dark Mobile
- Paleta `#53589A · #B8CEE2 · #161823`, botão rápido Lua/Sol no cabeçalho, opção Automático (seguir celular), `<meta name="color-scheme" content="light dark">`, script pré-paint no `index.html`, trava `color-scheme` contra inversão forçada mobile e `STORAGE_KEYS.THEME_EXPLICIT`.

### `v3.0.0` e anteriores (`v1.0.0` → `v2.9.x`)
- `v3.0.0`: 4 notas clicáveis + Bracket B1–B5 (Low/Mid/High) + Coach PRO ("Poder da Lista × Resultado Real").
- `v2.x`: Coach PRO, Bilio Recap Stories, Sistema de Amigos + convites Firestore, Painel Admin de Métricas/Feedback, Contador de Vida 4P, Proteção Global de Scroll (`scroll-guard.js`), Multi-Formato MTG e PWA bilíngue PT/EN.
