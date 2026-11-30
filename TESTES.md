# NIGHTFALL 1.1.0 — Resultados reais dos testes

Executados em 30/11/2026 com Google Chrome (headless) automatizado via Playwright. Gerado a partir do arquivo de resultados da última execução completa, sem edição manual dos resultados.

## Resumo: 40 de 40 testes funcionais aprovados · auditoria de layout com 0 problemas

| # | Área | Teste | Resultado |
|---:|---|---|:---:|
| 1 | Inicialização | App abre em perfil novo, cria banco e hábitos padrão | ✅ |
| 2 | Inicialização | Service worker ativo e controlando a página | ✅ |
| 3 | Indicadores | Sem registros: estados vazios, nada inventado | ✅ |
| 4 | Gráficos | Sem registros: gráficos mostram estado vazio | ✅ |
| 5 | Indicadores | Cálculo verificado: feito+não+parcial = 50% no dia | ✅ |
| 6 | Indicadores | N/A não conta como falha (continua 50%) | ✅ |
| 7 | Formulários | Daily Log: status, escala 1–5, escala 1–10, horas (botões e digitação), desmarcar, observação | ✅ |
| 8 | Salvamento | 6 toques consecutivos sem espera: todos gravados (bug corrigido) | ✅ |
| 9 | Interações | Seletor de data abre dia escolhido; avanço além de hoje bloqueado | ✅ |
| 10 | Formulários | Correção de dia anterior registra histórico (1ª marcação não conta como correção) | ✅ |
| 11 | Persistência | Dados intactos após recarregar | ✅ |
| 12 | Salvamento | Debrief: texto digitado e saída imediata da tela — nada perdido | ✅ |
| 13 | Integração | Command Center mostra conquista do debrief e próxima prioridade | ✅ |
| 14 | Formulários | Debrief: concluir, reabrir e concluir de novo | ✅ |
| 15 | Persistência | Fechar o navegador 0,1 s após digitar: textos preservados | ✅ |
| 16 | Persistência | Fechar e reabrir o navegador: registros do dia preservados | ✅ |
| 17 | Salvamento | Duas abas/janelas abertas: alterações sincronizadas ao vivo, nenhuma sobrescrita (bug corrigido) | ✅ |
| 18 | Metas | Criar (prazo automático 30 dias), validar meta = início, registrar progresso, ajustar com histórico | ✅ |
| 19 | Metas | Concluir (com confirmação), reabrir e exibir progresso no Command Center | ✅ |
| 20 | Backup | Importar mostra resumo e Cancelar não altera nada | ✅ |
| 21 | Backup | Restaurar adiciona registros; reimportar o mesmo arquivo não duplica | ✅ |
| 22 | Backup | Arquivos inválidos rejeitados (não-backup, JSON quebrado, versão futura) | ✅ |
| 23 | Backup | Backup do PROTOCOL 01 convertido e importado | ✅ |
| 24 | Backup | Exportar JSON: esquema, data e todos os registros | ✅ |
| 25 | Backup | CSV diário e de indicadores gerados (separador ;, decimal com vírgula) | ✅ |
| 26 | Relatórios | Weekly Intelligence Report com 7 seções e aviso de semana incompleta | ✅ |
| 27 | Relatórios | Padrões calculados com dados suficientes (sono × energia, dias da semana) | ✅ |
| 28 | Indicadores | Comparativo: 18 indicadores, período equivalente e aviso ao desligar | ✅ |
| 29 | Gráficos | 8 gráficos desenhados com dados reais; períodos 4/8/12 semanas | ✅ |
| 30 | Indicadores | Configurar pontuação altera o cálculo; restaurar padrão volta ao original | ✅ |
| 31 | Formulários | Hábitos: criar, renomear, arquivar (some de amanhã, histórico mantido) | ✅ |
| 32 | Lembretes | Lembretes salvos e notificação de teste exibida pelo service worker | ✅ |
| 33 | PWA | Instalável no Chrome desktop (critérios oficiais, 0 erros) | ✅ |
| 34 | Offline | Sem internet: todos os módulos abrem, registro salvo e preservado após recarregar | ✅ |
| 35 | Backup | Restauração em outro aparelho: registros idênticos ao original (comparação campo a campo) | ✅ |
| 36 | Migração | Atualizar de 1.0.0 para 1.1.0 no mesmo endereço: todos os registros preservados | ✅ |
| 37 | Android | Emulação Pixel 7 (toque, UA Android, 412px, DPR 2,6): toques gravam, PWA instalável | ✅ |
| 38 | Android | Ao digitar, a barra inferior se esconde (não cobre o campo) e volta ao sair | ✅ |
| 39 | Atualização | Nova versão publicada com o app aberto: aviso “Atualizar”, recarrega sem perder o que estava sendo digitado | ✅ |
| 40 | Qualidade | Console sem erros de JavaScript em todos os testes | ✅ |

## Auditoria de layout (responsividade)

Script automatizado percorreu **7 telas × 8 tamanhos** (320×640, 360×740, 390×844, 412×915 Android, 768×1024, 1024×768, 1366×900, 1920×1080) com dados reais carregados e verificou: rolagem horizontal, controles fora da tela, texto cortado em botões, controles sobrepostos, alvos de toque menores que 36 px no celular e último controle encoberto pela barra inferior.

- Versão 1.0.0: 7 ocorrências (rótulo “Intelligence” cortado na barra inferior em 320 px) + 1 botão pequeno.
- Versão 1.1.0 (final): **0 ocorrências**.

## Detalhes registrados pelos testes

- **App abre em perfil novo, cria banco e hábitos padrão** — `0.29s até a 1ª tela; {'days': 0, 'reviews': 0, 'habits': 18, 'goals': 0, 'commitments': 0, 'kv': 1}`
- **Cálculo verificado: feito+não+parcial = 50% no dia** — `3 de 18 respondidos / Execução do dia: 50%`
- **Daily Log: status, escala 1–5, escala 1–10, horas (botões e digitação), desmarcar, observação** — `{'workout': 'done', 'water': 'partial', 'study': 'na', 'sleep_h': 6, 'energy': 7, 'sleep_q': 3}`
- **6 toques consecutivos sem espera: todos gravados (bug corrigido)** — `{'workout': 'done', 'water': 'partial', 'study': 'na', 'sleep_h': 6, 'energy': 7, 'sleep_q': 3, 'priorities': 'done', 'focus': 'missed', 'routine': 'partial', 'nowill': 'done', 'mkt': 'done', 'ml': 'missed'}`
- **Seletor de data abre dia escolhido; avanço além de hoje bloqueado** — `Sexta-feira, 27 de novembro / Semana 48`
- **Correção de dia anterior registra histórico (1ª marcação não conta como correção)** — `[{'at': 1796065129395, 'h': 'workout', 'from': 'missed', 'to': 'done'}]`
- **Debrief: texto digitado e saída imediata da tela — nada perdido** — `{'p1': 'Fechei a campanha.', 'n5': 'Mais dias registrados.'}`
- **Fechar o navegador 0,1 s após digitar: textos preservados** — `['Sem celular depois das 23h.', 'Visão X', 'Princípio Y']`
- **Duas abas/janelas abertas: alterações sincronizadas ao vivo, nenhuma sobrescrita (bug corrigido)** — `aba2 viu learn=true`
- **Criar (prazo automático 30 dias), validar meta = início, registrar progresso, ajustar com histórico** — `prazo=2026-12-30 {'name': 'Peso', 'unit': 'kg', 'baseline': 84, 'target': 80} hist=[{'at': 1796065142697, 'deadline': '2026-12-30', 'target': 78}]`
- **Concluir (com confirmação), reabrir e exibir progresso no Command Center** — `done->active`
- **Restaurar adiciona registros; reimportar o mesmo arquivo não duplica** — `2→33 dias`
- **Exportar JSON: esquema, data e todos os registros** — `{'days': 38, 'reviews': 5, 'habits': 18, 'goals': 1, 'commitments': 1}`
- **CSV diário e de indicadores gerados (separador ;, decimal com vírgula)** — `655 linhas / 8 semanas`
- **8 gráficos desenhados com dados reais; períodos 4/8/12 semanas** — `eixo 4 sem: ['S46', 'S47', 'S48', 'S49*'] / 12 sem: ['S40', 'S43', 'S46', 'S49*']`
- **Configurar pontuação altera o cálculo; restaurar padrão volta ao original** — `67 → 60 → 67`
- **Instalável no Chrome desktop (critérios oficiais, 0 erros)** — `{'installabilityErrors': []}`
- **Atualizar de 1.0.0 para 1.1.0 no mesmo endereço: todos os registros preservados** — `versão 1.1.0 ativa após 3 aberturas; dias 33→33; cache ['nightfall-1.1.0']; meta {'schema': 2, 'createdAt': 1796065165192, 'updatedAt': 1796065173162, 'appVersion': '1.1.0', 'updatedFrom': '1.0.0'}`
- **Emulação Pixel 7 (toque, UA Android, 412px, DPR 2,6): toques gravam, PWA instalável** — `{'workout': 'done', 'energy': 6}`
- **Nova versão publicada com o app aberto: aviso “Atualizar”, recarrega sem perder o que estava sendo digitado** — `['nightfall-1.1.1']`
- **Console sem erros de JavaScript em todos os testes** — `[]`

## O que NÃO pôde ser testado aqui (e por quê)

| Item | Motivo | Validação feita no lugar |
|---|---|---|
| Windows real (duplo clique no `INICIAR-NIGHTFALL.bat`) | O ambiente de testes é Linux; a instalação do PowerShell foi bloqueada | Script escrito só com recursos do PowerShell 5.1 (incluso no Windows 10/11); o mesmo app foi testado servido por HTTP local; há alternativa automática via Python |
| Celular Android físico | Sem aparelho conectado | Emulação Pixel 7 no Chrome (toque, user-agent Android, 412 px, densidade 2,6) + critérios oficiais de instalação do Chrome com 0 erros |
| iPhone/Safari | Motor WebKit indisponível (download bloqueado) | Código evita APIs que o Safari não tem; instruções de instalação pela Tela de Início |
| Firefox e Edge | Firefox indisponível (download bloqueado); Edge usa o mesmo motor do Chrome | — |
| Notificação com o app totalmente fechado | Depende do sistema e do navegador; não há servidor de push (por decisão de projeto) | Notificação pelo service worker testada; alternativa garantida via calendário (.ics) |
| Instalação de fato (clicar em “Instalar”) | Navegador automatizado não conclui o diálogo de instalação | Chrome confirmou 0 erros de instalabilidade (desktop e Android) |

## Publicação no GitHub Pages (30/11/2026)

Endereço: https://rhuancarlos-ui.github.io/nightfall/

| Verificação | Onde | Resultado |
|---|---|:---:|
| Varredura de senhas, tokens, chaves, e-mails e caminhos locais nos arquivos publicados | Repositório | ✅ nada encontrado |
| Site servido por HTTPS, contexto seguro, HTTPS obrigatório no GitHub Pages | Navegador real (desktop) | ✅ |
| 12 arquivos publicados idênticos (SHA-256) aos testados, com tipos de conteúdo corretos | Navegador real | ✅ |
| Service worker ativo no escopo `/nightfall/`, 13 arquivos guardados para uso offline | Navegador real | ✅ |
| 7 módulos abrem; registro, observação, debrief e meta criados; cálculo do dia correto (50%) | Navegador real | ✅ |
| Dados preservados após recarregar | Navegador real | ✅ |
| Toda a rede só para `rhuancarlos-ui.github.io`; nenhuma requisição além de GET dos arquivos do app | Navegador real | ✅ |
| Tentativa de enviar dados a outro site bloqueada pela política de segurança (CSP) | Navegador real | ✅ |
| Dados só no IndexedDB `nightfall`; sem cookies; diário temporário vazio | Navegador real | ✅ |
| Layout no modo celular (375 px, user-agent Android): sem rolagem lateral, barra inferior íntegra | Navegador real (emulação) | ✅ |
| Mesma estrutura `/nightfall/`: instalável, 7 módulos offline, registro sem internet — Desktop, Pixel 7, Galaxy S9+, iPhone 13 e iPhone SE (emulados) | Chrome automatizado | ✅ |
| Dados de teste removidos do navegador usado no teste | Navegador real | ✅ |

Não verificável aqui: instalação em aparelho físico Android/iPhone e Safari real (WebKit indisponível). Os critérios de instalação do Chrome não apontaram nenhum erro, e o app tem as tags e o ícone que o iPhone usa para “Adicionar à Tela de Início”.
