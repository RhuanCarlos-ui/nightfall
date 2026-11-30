# NIGHTFALL — Relatório técnico (1.0.0 → 1.1.0)

## 1. Método

1. Cópia de segurança da versão 1.0.0 antes de qualquer alteração (`nightfall-1.0.0-original.zip`).
2. Auditoria com o app rodando de verdade (Chrome automatizado): 7 telas × 8 tamanhos de tela, emulação Android (Pixel 7), testes de estresse de gravação, duas abas simultâneas, fechamento abrupto, atualização de versão com dados existentes, modo offline.
3. Correção de cada problema e repetição dos testes até 40/40 aprovados e 0 problemas de layout (ver `TESTES.md`).

## 2. Problemas encontrados e corrigidos

### Críticos (integridade de dados)

| # | Problema (reproduzido em teste) | Causa | Correção |
|---|---|---|---|
| 1 | **Toques rápidos perdiam registros**: 6 hábitos marcados em sequência → só o último era salvo. | Cada gravação partia de uma cópia em memória atualizada só *depois* da gravação anterior terminar. | Nova operação `Data.update()`: lê o registro atual **do disco** e grava **na mesma transação** (atômica). A tela é atualizada na hora (otimista) e, se a gravação falhar, o estado é restaurado. |
| 2 | **Duas abas/janelas abertas se sobrescreviam** (ex.: app instalado + aba do navegador): a alteração de uma apagava a da outra. | Cache de cada aba ficava desatualizado. | Gravação atômica (item 1) + sincronização entre abas via `BroadcastChannel`: as outras janelas recarregam o registro alterado e atualizam a tela (sem atrapalhar quem está digitando). |
| 3 | **Texto digitado logo antes de fechar o app era perdido** (fechar 0,1 s após digitar → campos vazios). | Textos eram gravados após uma pausa de digitação; fechar antes disso perdia o rascunho. | Rascunhos viraram *patches* por campo, registrados a cada tecla num **diário síncrono** (`localStorage`) e gravados no IndexedDB após 0,3 s. Na abertura seguinte, o diário é reaplicado. Também gravado ao trocar de aba ou sair. |
| 4 | **Após atualizar o app, o navegador podia continuar rodando JavaScript antigo** por minutos (cache HTTP), com risco de misturar versões. | O service worker buscava arquivos com o cache HTTP padrão. | Service worker passa a revalidar sempre (`cache: 'no-cache'`, resposta 304 é barata) e é registrado com `updateViaCache: 'none'`; o app mostra **“Nova versão disponível → Atualizar”**, salvando rascunhos antes de recarregar; verificação de atualização a cada hora. |

### Interface e uso

| # | Problema | Correção |
|---|---|---|
| 5 | “Escolher data” no Daily Log não abria o calendário no computador (campo invisível sobreposto). | Botão real que chama o seletor nativo (`showPicker`), com alternativa visível em navegadores antigos. |
| 6 | Rótulo “Intelligence” cortado na barra inferior em telas de 320–380 px. | Rótulo curto “Intel” em telas estreitas. |
| 7 | No celular, a barra inferior podia cobrir o campo enquanto o teclado está aberto. | Barra se esconde enquanto você digita e volta ao sair do campo; viewport com `interactive-widget=resizes-content`. |
| 8 | No Windows, o modo “Window Controls Overlay” do app instalado sobreporia os botões da janela ao conteúdo. | Removido do manifesto (janela padrão do app). |
| 9 | Botões pequenos (36 px) no celular e atalhos de Configurações rolando para fora da tela. | Alvos de toque de 42 px no celular; atalhos quebram linha. |
| 10 | Seletor de semana cortado no celular; texto do WEEKLY STATUS confuso (“1 primeiro(s) dia(s)”). | Datas curtas (“30 nov – 6 dez”, “S49”); texto claro (“Segunda vs. segunda da semana anterior.”). |
| 11 | Formulário de ajuste de meta herdava o layout do formulário de progresso. | Estilos separados por formulário. |

### Windows

| # | Problema | Correção |
|---|---|---|
| 12 | `iniciar-windows.bat` exigia Python, que a maioria dos PCs com Windows não tem (e o atalho da Microsoft Store engana). | Novo `INICIAR-NIGHTFALL.bat` usa **PowerShell** (incluso no Windows 10/11) com um servidor local mínimo: só `localhost`, tipos MIME corretos para módulos JS e service worker, sem cache, detecção de instância já aberta e aviso de porta ocupada (sem trocar de porta, para não “perder” os dados ligados ao endereço). Python fica como alternativa automática. |

### Proteção adicional de dados

- Pedido automático de **armazenamento persistente** (o navegador não apaga os dados por falta de espaço).
- **Aviso de backup** no Command Center após 14 dias sem exportar (com 7 dias ou mais de registros).
- Registro da versão do app no banco (`meta.appVersion`, `updatedFrom`) a cada atualização.

## 3. Arquitetura final

- `js/db.js` — camada de dados, única que toca o IndexedDB:
  - `update(store, key, fn)` atômico; `putMany` transacional;
  - `draft(store, key, patch)` com diário síncrono e recuperação;
  - sincronização entre abas;
  - migrações estruturais (`DB_VERSION`) e de dados (`SCHEMA_VERSION`, `DATA_MIGRATIONS`);
  - backup com validação, resumo e mesclagem sem exclusão; conversão do PROTOCOL 01.
- `js/analytics.js` — funções puras: pontuação configurável, período equivalente, WEEKLY STATUS, relatório semanal, padrões com amostra mínima, metas, CSV.
- `js/app.js` — interface dos 6 módulos + configurações; nenhum acesso direto ao banco.
- `service-worker.js` — offline (rede primeiro com revalidação, cache como reserva), atualização, lembretes periódicos (quando o navegador permite), clique em notificação.
- Sem dependências externas, sem backend, sem fontes ou scripts de terceiros.

## 4. Dados e compatibilidade

- O esquema de dados continua **2**: nenhuma migração destrutiva foi necessária.
- Testado: banco criado pela 1.0.0 com 33 dias, debriefs e registros do dia → aberto pela 1.1.0 no mesmo endereço → **todos os registros idênticos** (ver `TESTES.md`).
- Backups da 1.0.0 e do PROTOCOL 01 continuam importáveis.

## 5. Limitações externas (não dependem do código)

- Sem servidor, não há sincronização automática entre aparelhos: use exportar/importar.
- Lembretes com o app fechado dependem do navegador/sistema; alternativa garantida via `.ics`.
- iPhone: notificações só com o app na Tela de Início (iOS 16.4+).
- Os dados se perdem se o navegador for limpo ou o endereço mudar: faça backups.
- Não testado em Windows, Android, iPhone e Firefox físicos (ver `TESTES.md`, seção “O que não pôde ser testado”).

## 6. Auditoria de segurança antes da publicação no GitHub Pages

- **Segredos:** varredura de senhas, tokens, chaves de API, chaves privadas, e-mails, telefones e caminhos locais em todos os arquivos publicados: nada encontrado.
- **Dados pessoais no código:** nenhum registro seu está nos arquivos. Os arquivos de teste e backups ficaram fora do repositório. A lista de hábitos padrão (marketing, low ticket, Mercado Livre) faz parte da configuração do app e não contém dados.
- **Nenhum envio de dados:** o único acesso à rede no código é o service worker buscando os próprios arquivos do app (GET, mesmo endereço). Foi adicionada uma **Content-Security-Policy** (`connect-src 'self'`, `img-src 'self' data: blob:`, `form-action 'none'` etc.): o próprio navegador bloqueia qualquer tentativa de enviar dados para outro endereço. Tentativas de envio de teste (fetch e imagem) foram bloqueadas.
- **Armazenamento:** os dados pessoais ficam no **IndexedDB** (`nightfall`). Há um uso temporário do `localStorage` só como diário de segurança do texto que está sendo digitado; ele é apagado assim que o texto é gravado no IndexedDB (fica vazio em uso normal). Não há cookies. O cache do service worker guarda apenas os arquivos do app.
- **Política de referência:** `no-referrer` (o endereço do app não é enviado a sites externos ao clicar em links).
- `.nojekyll` para o GitHub Pages servir os arquivos sem processamento.
