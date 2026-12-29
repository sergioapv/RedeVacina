# POC: Registo de Pontos de Vacinação (setor privado e social)

## Objetivo do POC
Mostrar, num clique, que um único registo permite ter: (1) lista única e atual, (2) saber com quem está
parado cada pedido e há quantos dias, (3) avisos de renovação. A lista não é preenchida à parte: é o RESULTADO do circuito.

## Circuito
1. ULS submete pedido: dados do ponto + relatório de vistoria (checklist + data + anexo só com nome do ficheiro).
2. DGS e DE-SNS dão parecer, em paralelo: favorável | desfavorável | pedir elementos (nota obrigatória nos dois últimos).
   - pedir elementos: volta à ULS ("Aguarda ULS"); a ULS responde com nota e volta a "pendente" só o parecer dessa entidade.
   - um desfavorável, depois de ambos emitidos: Recusado.
3. Com os dois favoráveis: ULS regista o protocolo (data de assinatura). Validade = assinatura + 2 anos.
4. ULS envia lista de profissionais (nome, n.º de cédula, função). 3 e 4 podem ser feitos por qualquer ordem.
5. Com protocolo + pelo menos um profissional: SPMS concede acesso à plataforma, profissional a profissional ou todos.
   Concedido o primeiro acesso: ponto Ativo e entra na lista oficial.
6. Renovação: aviso a 90 dias do fim. ULS regista nova vistoria: "conforme" prolonga 2 anos a partir do fim atual (ou de hoje, se já
   expirou); "não conforme" suspende. Passado o prazo sem vistoria: "Renovação em atraso" (não se diz que a autorização caducou).

Estado é DERIVADO dos dados por uma função pura (`deriveStatus(point, today)`), nunca guardado:
Em parecer | Aguarda ULS | Aguarda protocolo/profissionais | Aguarda SPMS | Ativo | A renovar (<= 90 dias) | Renovação em atraso | Suspenso | Recusado.
Também derivar `waitingOn` (entidade(s)) e `daysWaiting` (desde o último evento que passou a bola).

## Notas legais (Portaria n.º 114/2024/1) - mostrar no ecrã "Sobre"
- A autorização é dada pela ULS, por protocolo válido 2 anos e *automaticamente renovável*, salvo manifestação em contrário.
  Logo a vistoria de renovação aos 2 anos é um ponto A VALIDAR com a equipa, não uma regra que o POC afirme como lei.
- A DGS tem a competência de manter atualizada a lista nacional de pontos de vacinação.
- A checklist de vistoria do POC é ilustrativa, a substituir pela oficial.

## Ecrãs
Seletor de perfil no topo ("Ver como": ULS [qual], DGS, DE-SNS, SPMS). Simula o login; muda as tarefas e as ações disponíveis.
- **Para tratar** (inicial): fila do perfil atual, mais antigo primeiro, com o que falta fazer, dias à espera (destaque > 30) e botão da ação.
  Em cima, uma linha com o estado geral: ativos, em curso, a renovar, em atraso. Cada número abre a lista filtrada.
- **Lista oficial**: pesquisa (nome/concelho, sem acentos), filtros ULS / distrito / estado; por omissão mostra autorizados (Ativo, A renovar,
  Renovação em atraso). Exportar CSV (separador ;, BOM UTF-8, proteger contra fórmulas =+-@) respeitando filtros.
- **Ficha do ponto**: circuito visual com a etapa atual e com quem está; ação do perfil ali mesmo; dados; vistoria; pareceres; profissionais; histórico (quem, quando, o quê).
- **Novo pedido** (só ULS): formulário por passos curto, com validação; guarda rascunho se sair.
- **Sobre**: o que é simulado, notas legais, repor dados de exemplo.

## Técnica
- Vite + React + TypeScript strict. Sem biblioteca de UI. Router por hash simples: só `#nome` (ex. `#lista`, `#ponto-012`), nunca `#/x`.
- `src/domain/`: tipos, `deriveStatus`, ações puras `(point, action, actor, now) => point`, que lançam erro se o perfil não puder. Testes Vitest a sério.
- `src/data/store.ts`: interface `PointStore` assíncrona (list, get, create, apply, reset). `LocalStore` usa localStorage com try/catch e
  recurso a memória. É a única peça a trocar quando houver backend.
- Dados: ~24 pontos FICTÍCIOS, datas relativas a hoje, cobrindo todos os estados, vários distritos e ULS reais como território
  (ex. ULS Loures-Odivelas, ULS São José, ULS Santo António, ULS Coimbra, ULS Algarve). Nomes de clínicas e pessoas claramente inventados,
  cédulas de exemplo tipo "EX-0001". Sem logótipos nem imagem oficial de qualquer entidade.
- Faixa discreta sempre visível: "Protótipo, dados fictícios".
- `vite-plugin-singlefile`: `npm run build` gera um único `dist/index.html` que corre num iframe em sandbox: sem alert/confirm/print, sem pedidos
  externos exceto Google Fonts. Em sandbox o download pode ser bloqueado: o CSV abre um diálogo com "Copiar" e "Descarregar".
- `docs/schema.sql`: Postgres/Supabase (points, inspections, opinions, protocols, professionals, access_grants, events; RLS por entidade). Só proposta, não executado.

## Design
Ferramenta de trabalho para técnicos de saúde: clara, calma, densa sem ser apertada; não um template de dashboard com cartões iguais.
Mobile primeiro (360px), porque o primeiro contacto será num telemóvel; excelente também a 1280px. Fundo branco, tinta quase preta, uma cor de base
forte e um acento para atrasos; estado nunca só por cor. Tema claro e escuro (`prefers-color-scheme` e `data-theme` no root).
Alvos de 44px, inputs a 16px, foco visível, diálogos acessíveis, texto >= 13px, sem overflow horizontal. Sem emojis, gradientes roxos ou eyebrows em maiúsculas.
Texto em português europeu, sem travessões longos e sem jargão técnico.
