# NIGHTFALL 1.1.0 — Personal Evolution System

App pessoal de rotina, reflexão e evolução. Funciona no computador e no celular, instalável como aplicativo (PWA) e offline. **Todos os dados ficam só no seu aparelho** (IndexedDB do navegador): sem servidor, sem login, sem nuvem, sem rastreamento.

---

## 1. Usar no computador (Windows)

1. Descompacte o `NIGHTFALL_FINAL.zip` numa pasta fixa (ex.: `Documentos\NIGHTFALL`). Não rode de dentro do zip.
2. Dê dois cliques em **`INICIAR-NIGHTFALL.bat`**.
3. Uma janela preta abre (é o servidor local) e o navegador abre em **http://localhost:8080**. Deixe a janela preta aberta enquanto usa.
4. Para instalar como aplicativo: no Chrome ou Edge, clique no ícone de instalar na barra de endereço (ou Configurações do NIGHTFALL → Instalação → “Instalar NIGHTFALL”). Ele ganha ícone e janela própria.

Importante:
- Use sempre o mesmo endereço (`http://localhost:8080`). Os dados ficam ligados a ele.
- Se o Windows perguntar sobre o PowerShell, permita. O servidor só atende este computador.
- Se aparecer “porta 8080 ocupada”, feche o programa que usa a porta e tente de novo.
- Se o PowerShell estiver bloqueado pela empresa, o `.bat` tenta automaticamente o Python (se instalado).
- Abrir o `index.html` direto com duplo clique **não funciona** como app (o navegador exige HTTPS ou localhost).

Mac/Linux: `ferramentas/iniciar-mac-linux.sh`.

## 2. Usar no celular (Android e iPhone)

**Endereço oficial (já publicado):** https://rhuancarlos-ui.github.io/nightfall/
Abra esse endereço no celular e instale (veja “Instalar” abaixo). As opções A, B e C só servem se um dia você quiser hospedar em outro lugar.

O celular precisa abrir o app por um endereço **HTTPS**. Você só hospeda os arquivos do app; seus registros continuam só no celular. Opções gratuitas, sem backend:

**Opção A — Netlify (mais simples)**
1. Crie uma conta gratuita em netlify.com.
2. Acesse app.netlify.com/drop e arraste a pasta inteira do NIGHTFALL (a que contém `index.html`).
3. Você recebe um endereço `https://…netlify.app`. Sem conta, o site é apagado em cerca de 1 hora; com a conta, fica permanente.

**Opção B — Cloudflare Pages**
Conta gratuita na Cloudflare → Workers & Pages → Create → Pages → “Upload assets” (Direct Upload) → arraste a pasta. Endereço `https://…pages.dev`.

**Opção C — GitHub Pages**
Repositório no GitHub com estes arquivos na raiz → Settings → Pages → Deploy from branch. Endereço `https://usuario.github.io/repositorio/`. Em contas gratuitas, o repositório precisa ser público (o código fica visível; seus dados não, pois não estão nos arquivos).

**Instalar:**
- **Android (Chrome):** abra o endereço → menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial”).
- **iPhone/iPad (Safari):** abra o endereço → Compartilhar → “Adicionar à Tela de Início”.

Depois de aberto uma vez, funciona sem internet.

Para atualizar o app no futuro, publique a nova pasta no mesmo endereço. O app mostra “Nova versão disponível → Atualizar”. Seus dados são preservados.

## 3. Backup e restauração

Configurações → **Central de backup**
- **Exportar backup (JSON):** arquivo completo (registros, debriefs, metas, hábitos, código pessoal, configurações), com versão do esquema e data.
- **Importar backup:** valida o arquivo, mostra um resumo (novos / atualizar / manter) e deixa **Cancelar** ou **Restaurar**. Nunca apaga nada; não duplica; em conflito, fica a versão editada mais recentemente. Aceita backups do PROTOCOL 01.
- **CSV:** registros diários e indicadores semanais (abre direto no Excel em português).

**Levar seus dados do computador para o celular (ou vice-versa):** exporte o JSON num aparelho → envie o arquivo para você mesmo → no outro aparelho, Importar backup.

O Command Center avisa quando você está há 14 dias ou mais sem backup.

## 4. Onde ficam os dados

No IndexedDB do navegador, no aparelho, ligado ao endereço do app. Eles sobrevivem a fechar o app, reiniciar e atualizar a versão. **Eles se perdem** se você limpar os dados do site ou do navegador, usar janela anônima, desinstalar o navegador ou trocar de endereço. Por isso, faça backup.

## 5. Lembretes

Configurações → Lembretes. A notificação sai no horário com o app aberto ou usado há pouco. Com o app fechado, navegadores não garantem lembretes sem um servidor de push (que este projeto não usa, por decisão). Para lembrete garantido: **“Baixar lembretes para o calendário (.ics)”**.

## 6. Estrutura

```
INICIAR-NIGHTFALL.bat      inicialização no Windows (duplo clique)
index.html                 casca do app
manifest.json              instalação PWA
service-worker.js          offline, atualização e lembretes em segundo plano
css/styles.css             identidade visual
js/db.js                   camada de dados (IndexedDB, gravação atômica, diário, migrações, backup)
js/analytics.js            pontuação, comparativos, padrões, relatório, CSV
js/app.js                  interface dos 6 módulos e configurações
icons/                     ícones
ferramentas/               servidor local Windows (PowerShell) e script Mac/Linux
LEIA-ME.md · RELATORIO_TECNICO.md · TESTES.md
```
