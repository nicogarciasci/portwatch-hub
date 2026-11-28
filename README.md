# PortWatch Hub

## English

A desktop hub for the **PortWatch VI** race — the community effort to run **GTA VI on PC**. The hub reads the official live tracker, ranks every project, downloads the public source of projects, forks and curated runtimes, and checks whether your PC can handle the target you pick.

Built by **Nicolas Garcia (Nico.SCI)**.

![PortWatch Hub preview](docs/preview.png)

- Race site: <https://portwatch-vi.xyz/#top>
- Tracker on GitHub: <https://github.com/4lwayz/portwatch-vi>

### Download and run

[![Download for Windows](https://img.shields.io/badge/download-Windows%20portable-ff6b9d?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/nicogarciasci/portwatch-hub/releases/latest)

Download the ZIP from **[Releases](https://github.com/nicogarciasci/portwatch-hub/releases/latest)**, extract it and open **PortWatch Hub.exe**. Git and Node.js are not required. Requirements: Windows 10/11 64-bit.

If SmartScreen warns that the app is unsigned, click **More info → Run anyway**.

### What it does

- **Live race:** reads `data/tracker.json` from the official repository and applies the same scoring model as the site (Groundwork → Exe runs → First frame → Main menu → In the world → Playable → Complete, with the story/render/performance/stability tracks).
- **Full leaderboard:** ranked projects, private builds, watchlist and retired projects, with target filters (GTA VI or general layers) and sorting by progress, stars or activity.
- **Built-in downloads:** lists every public project in the tracker, every PortWatch fork and a curated set of runtime forks (starting with Whiplash/Contribution), with search, progress and automatic ZIP extraction. When you download a fork, the launcher asks where to save it.
- **Play with any VIctory fork:** detects downloaded forks (DexNom, AvatarManz, Belobug, hyphennn and others), picks the setup mode each one provides (installer, `scripts/play.ps1`, Cargo build or a ready executable) and launches GTA VI with your own local copy of the game, with a **Play/Stop** button, a **Run** shortcut on the home screen, optional ray tracing and a per-fork log.
- **Game saves:** a **Saves** tab next to **Settings** to install a save from a ZIP or folder, open the runtime folder, delete with automatic backup and restore any of the last 8 backups.
- **Hardware:** detects CPU, GPU, VRAM, RAM and storage, lets you simulate other parts and compares your PC with 1080p to 4K targets. About 75 GPUs and 60 CPUs on a relative scale.
- **Themes:** **Vice City** (default) and **Los Santos**, each with its own scene, colors and radio.
- **Trilingual:** Portuguese (Brazil), English and Spanish, chosen on first launch and switchable in Settings.
- **Local radio:** five synthwave stations generated with WebAudio inside the launcher, no internet needed, with three internal tracks that rotate automatically.
- **Parallax scene:** sky, sun, skyline, city, hills and water reflection follow the mouse in both scenes.
- **Auto refresh:** the tracker reloads at your chosen interval (1 to 60 minutes) and can be refreshed instantly with the button or the `R` key.

The hub **does not** host, download or link game files, keys or executables. Downloads are only the public ZIPs from GitHub repositories.

### Play tab (VIctory forks)

The **Play** tab integrates any **VIctory** fork downloaded in the **Downloads** tab. The launcher **does not download the game**: point it at the executable of your own GTA VI (Xbox Series X|S) copy and pick the fork in the **Fork / runtime** selector.

| The fork provides | Strategy | What the launcher does |
| --- | --- | --- |
| `Setup-*.ps1` | Installer | Runs the setup in the chosen folder and opens the installed runtime |
| `scripts/play.ps1` | Script | Builds with Cargo (Release by default; Diag optional) and starts through the fork's script |
| Only `Cargo.toml` | Build | Builds with Cargo and starts `victory.exe` directly |
| Ready `victory.exe` or `victory-play.exe` | Executable | Starts the binary directly, no build |

**Launch options** (the card above the setup area) apply the next time you click **Play**:

- **Profile:** `Series X` (default) or `Series S`. The profile must match the game build: a Series X build (`game_scarlett_*`) needs Series X; a Series S build (`game_lockhart_*`) needs Series S. The Series S profile is not a performance preset and can black-screen with a Series X build. Script forks stay on Series X because their `play.ps1` does not accept `--console`; resolution and VRAM still apply.
- **Resolution:** `Automatic` (the app uses your monitor's physical size) or one of the sizes the title knows (`1280x720`, `1664x936`, `1920x1080`, `2560x1440`, `3840x2160`), sent as `VICTORY_OUTPUT` and `VICTORY_DISPLAY_MODE`. On Series S, Automatic uses 1920×1080.
- **VRAM limit:** `Automatic` or 4–16 GB. The value becomes `VICTORY_TEXTURE_BUDGET_MB` (5/8 of the total) and `VICTORY_CARD_BUFFERS_MB` (1/8); 8 GB uses 5120/1024, the same preset as the RX 6600 kit.
- **Experimental ray tracing:** `--rt` for installers/executables or `-RayTracing` for script forks.
- **Safe mode:** disables the newer paths (`VICTORY_THIN`, `VICTORY_JOIN_PARTS`, `VICTORY_UPLOAD_AHEAD`, `VICTORY_UNDER_WIDE`, `VICTORY_LAND_ECHO`) and uses `-Safe`/`--no-upload-ahead`. Use it if the game crashes or shows artifacts.

**Build type:** in the preparation card, `Release` is the default and the normal, faster build. `Diag` adds diagnostics and is slower; use it only when you need extra logs. Changing the option only selects the build; click **Build / update** to compile it.

**Requirements:** Windows 10/11 64-bit with an up-to-date Direct3D 12 driver; Rust (rustup + Cargo); Visual Studio Build Tools with the **Desktop development with C++** workload and the **Windows SDK**; at least 5 GB free on the fork's drive; a GPU with mesh shader and Shader Model 6.6 support. The app can install Build Tools for you (about 6 GB free on C:).

**Using it:**

1. Download a fork in **Downloads** (the launcher selects the latest one) or choose an already extracted folder in **Play → Choose folder**. The folder must contain `.victory-root`.
2. Open **Play**, pick the fork in the **Fork / runtime** selector and confirm the game executable. Use **Choose .exe** if needed.
3. Click **Prepare / update** (or **Build / update**). The launcher runs the fork's `Setup-*.ps1` or `cargo build --locked --release -p victory` (the diag build when selected), shows the live log and unlocks the button when the runtime is ready.
4. Adjust the **Launch options** and click **Play**. The button turns into **Stop** while the game is open.

Logs: `data\logs\<fork>-setup.log`; DexNom diagnostics are in `%LOCALAPPDATA%\DexNom Runtime\logs`. The fork is third-party code: building and running it executes code on your PC. Use it only with a legal copy of the game.

### Downloads

The **Downloads** tab gathers three sources:

- **Race projects:** every effort with a public repository in the tracker.
- **Runtime forks:** curated public runtimes shipped with the hub, starting with `Ancient-Souzou/Whiplash-Contribution` — an AMD-focused VIctory source snapshot, not an official Whiplash release.
- **PortWatch forks:** every fork of `4lwayz/portwatch-vi`, sorted by the latest push.

The ZIP is downloaded from GitHub (codeload or API) and extracted with `Expand-Archive` into the folder you choose. If the archive has a single root folder, its contents are flattened into the project folder.

The default folder is `Downloads` inside the launcher folder. Use **Choose folder** to change it and **Open folder** to open it in Explorer. Progress shows on each row, with download and extraction phases.

Runtime forks also have an **Update** button: it downloads the latest source over the existing folder and rebuilds it with the selected build type (Release by default). The `target` folder is preserved, so the rebuild is incremental.

### Updates

The launcher checks GitHub releases on startup and every 6 hours. When a newer version exists, it shows a notice in the footer and a card in **About**, downloads the update package, verifies the SHA-256 and installs it on restart. Your `data` folder, saves, logs and downloads are preserved. You can turn automatic checks off in **Settings → Launcher**.

### Common problems

- **Black screen with audio on DexNom:** first check the profile. A Series X game build (`game_scarlett_*`) must use the Series X profile; Series S is for the Series S build and can black-screen with a Series X build. Then, in **Play → Resolution**, pick your monitor's resolution. The launcher sends `VICTORY_DISPLAY_MODE`; if the game's `settings.xml` is already at 4K, set `<resolutionFullscreen>` to the same resolution.
- **"No connection" in the tracker:** check your internet and try **Refresh**; if GitHub is down, the hub uses the last local cache.
- **Empty fork list:** the GitHub API may be rate-limited. Add a token in **Settings → Tracker** and refresh.
- **Build fails:** check `data\logs\<fork>-setup.log`, confirm Rust and Build Tools are installed, at least 5 GB free, and that the fork has a `Cargo.toml`. The diag option also needs the `diag` profile and the `diagnostics` feature.
- **Launcher does not open:** run `INICIAR.cmd`; it reports what is missing (Node.js, npm or dependencies) and tries to install. If a shortcut points to an old folder, run `CRIAR-ATALHO.cmd` again.

### Legal

Personal, experimental project, not affiliated with Rockstar Games or Take-Two Interactive. GTA, GTA VI and Los Santos belong to their respective owners. The launcher does not redistribute game files.

## Português

Uma central de mesa para acompanhar a corrida **PortWatch VI** — os esforços da comunidade para rodar **GTA VI no PC**. O hub lê o tracker oficial ao vivo, ranqueia os projetos, baixa o código público de cada projeto, fork e runtime curado, e ainda verifica se o seu PC aguenta o alvo escolhido.

Feito por **Nicolas Garcia (Nico.SCI)**.

![Prévia do PortWatch Hub](docs/preview.png)

- Site da corrida: <https://portwatch-vi.xyz/#top>
- Tracker no GitHub: <https://github.com/4lwayz/portwatch-vi>

### Baixar pronto para usar

[![Baixar para Windows](https://img.shields.io/badge/baixar-Windows%20port%C3%A1til-ff6b9d?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/nicogarciasci/portwatch-hub/releases/latest)

Baixe o ZIP na página de **[Releases](https://github.com/nicogarciasci/portwatch-hub/releases/latest)**, extraia e abra **PortWatch Hub.exe**. Não precisa de Git nem Node.js. Requisitos: Windows 10/11 64-bit.

Se o Windows SmartScreen avisar que o app não tem assinatura, clique em **Mais informações → Executar assim mesmo**.

### O que ele faz

- **Corrida ao vivo:** busca `data/tracker.json` do repositório oficial e aplica o mesmo modelo de pontuação do site (Groundwork → Exe runs → First frame → Main menu → In the world → Playable → Complete, com as trilhas story/render/performance/stability).
- **Leaderboard completo:** projetos ranqueados, builds privadas, watchlist e projetos desativados, com filtros por alvo (GTA VI ou camadas gerais) e ordenação por progresso, estrelas ou atividade.
- **Downloads integrados:** lista todos os projetos públicos do tracker, todos os forks do PortWatch e uma seleção curada de forks de runtime (começando pela Whiplash/Contribution), com busca, progresso e extração automática do ZIP. Ao baixar uma fork, o launcher pergunta em qual pasta você quer salvar.
- **Jogar com qualquer fork VIctory:** detecta as forks baixadas (DexNom, AvatarManz, Belobug, hyphennn e outras), escolhe o modo de preparação que cada uma traz (instalador, `scripts/play.ps1`, build Cargo ou executável pronto) e inicia o GTA VI com a sua cópia local do jogo, com botão **Jogar/Parar**, atalho **Executar** na tela inicial, ray tracing opcional e log por fork.
- **Saves do jogo:** aba **Saves** ao lado de **Ajustes** para instalar um save em ZIP ou pasta, abrir a pasta do runtime, deletar com backup automático e restaurar qualquer um dos últimos 8 backups.
- **Hardware:** detecta CPU, GPU, VRAM, RAM e armazenamento, permite simular outras peças e compara o PC com alvos de 1080p a 4K. Repertório com cerca de 75 GPUs e 60 CPUs em escala relativa.
- **Temas:** **Vice City** (padrão) e **Los Santos**, com cenário, cores e rádio próprios.
- **Trilíngue:** Português (Brasil), English e Español, com escolha na primeira abertura e troca imediata em Ajustes.
- **Rádio local:** cinco estações synthwave geradas por WebAudio no próprio launcher, sem internet, com três faixas internas que alternam sozinhas.
- **Cena com parallax:** céu, sol, skyline, cidade, colinas e reflexo na água reagindo ao mouse nas duas cenas.
- **Atualização automática:** o tracker é recarregado no intervalo escolhido (1 a 60 minutos) e pode ser atualizado na hora com o botão ou a tecla `R`.

O hub **não** hospeda, baixa nem linka arquivos do jogo, chaves ou executáveis. Os downloads são apenas os ZIPs públicos dos repositórios do GitHub.

### Como abrir

**Primeira vez:** dê dois cliques em `INICIAR.cmd`. Ele confere o Node.js, instala as dependências automaticamente e abre o hub. Funciona em qualquer pasta — não há caminho fixo.

**No dia a dia:** dê dois cliques em `ABRIR-LAUNCHER.vbs` para abrir sem janela de console. Se as dependências ainda não estiverem instaladas, ele chama o `INICIAR.cmd` sozinho.

**Atalho na área de trabalho:** rode `CRIAR-ATALHO.cmd`. Ele cria um atalho `PortWatch Hub` com o ícone do app, apontando para a pasta atual. Se mover o projeto, rode o script de novo para atualizar o atalho.

**Pelo terminal:**

```powershell
cd "caminho\para\PortWatch Hub"
npm install   # só na primeira vez
npm start
```

Requisitos: Windows 10/11 e Node.js 22 ou mais recente (o npm vem junto).

**Só a interface, sem o app:** `npm run preview` e abra <http://localhost:4317>. O preview inclui proxies same-origin para o tracker e para a API de forks, então a corrida e a lista de downloads funcionam no navegador. Downloads de ZIP e abertura de pastas exigem o app desktop.

### Corrida

A corrida é montada a partir do tracker oficial:

| Grupo | O que mostra |
| --- | --- |
| Ranqueados | Projetos com repositório público, ordenados pela pontuação de 0 a 100. |
| Privados | Esforços sem repositório público, com a base declarada quando existe. |
| Watchlist | Projetos ainda em observação, sem entrar no ranking principal. |
| Desativados | Projetos marcados como encerrados ou removidos. |

Cada cartão mostra a pontuação, a fase alcançada, o alvo, a abordagem, as estrelas, a data do último push e o estado de verificação. Quando o projeto tem repositório público, o botão **Baixar** aparece ali mesmo.

A pontuação é recalculada no launcher com as mesmas regras do site: a escada de milestones vale os primeiros 50 pontos e, a partir de **Playable**, as quatro trilhas (story 35%, render 25%, performance 20%, estabilidade 20%) preenchem os outros 50.

### Downloads

A aba **Downloads** reúne três fontes:

- **Projetos da corrida:** todos os esforços com repositório público no tracker.
- **Forks de runtime:** runtimes públicos curados pelo hub, começando pela `Ancient-Souzou/Whiplash-Contribution` — um snapshot de código do VIctory focado em AMD, não um release oficial do Whiplash.
- **Forks do PortWatch:** todos os forks de `4lwayz/portwatch-vi`, ordenados pelo push mais recente.

O ZIP é baixado do GitHub (codeload ou API) e extraído com `Expand-Archive` na pasta escolhida. Se o arquivo tiver uma única pasta raiz, o conteúdo é achatado para ficar direto na pasta do projeto.

A pasta padrão é `Downloads` dentro da pasta do launcher. Use **Escolher pasta** para trocar e **Abrir pasta** para abrir no Explorer. O progresso aparece na própria linha, com fases de download e extração.

As forks de runtime também têm um botão **Atualizar**: ele baixa o código mais recente por cima da pasta existente e recompila com o build selecionado (Release por padrão). A pasta `target` é preservada, então a recompilação é incremental.

Projetos grandes podem demorar. Se a API do GitHub limitar as requisições, preencha um **token do GitHub** em **Ajustes → Tracker** — ele é opcional e fica salvo apenas em `data\config.json`.

### Jogar (forks do VIctory)

A aba **Jogar** integra qualquer fork do **VIctory** baixada na aba **Downloads** — DexNom, AvatarManz, Belobug, hyphennn e outras. O launcher **não baixa o jogo**: você aponta para o executável da sua própria cópia de GTA VI (Xbox Series X|S) e escolhe a fork no seletor **Fork / runtime**. O DexNom continua disponível como uma das opções.

**Como o launcher escolhe o modo de execução**

| A fork traz | Estratégia | O que o launcher faz |
| --- | --- | --- |
| `Setup-*.ps1` | Instalador | Roda o setup com a pasta escolhida e abre o runtime instalado |
| `scripts/play.ps1` | Script | Compila com Cargo (Release por padrão; Diag opcional) e inicia pelo script, com os ajustes da própria fork |
| Só `Cargo.toml` | Compilação | Compila com Cargo e inicia `victory.exe` diretamente |
| `victory.exe` ou `victory-play.exe` pronto | Executável | Inicia o binário direto, sem compilar |

Forks de script e de compilação gravam dados e saves em `%LOCALAPPDATA%\victory\data` e cache em `%LOCALAPPDATA%\victory\cache`. Forks com instalador usam `<Pasta de instalação>\state` e `<Pasta de instalação>\cache`. O seletor mostra **Não preparado** até a fork ser compilada ou instalada.

**Opções de execução**

O card **Opções de execução**, acima da preparação, define o que será aplicado na próxima vez que você clicar em **Jogar**:

- **Perfil:** `Series X` (padrão) ou `Series S`. O perfil precisa corresponder ao build do jogo: build Series X (`game_scarlett_*`) usa Series X; build Series S (`game_lockhart_*`) usa Series S. O perfil Series S não é um preset de desempenho e pode ficar em tela preta com o build Series X. Em forks de script o perfil fica fixo em Series X, porque o `play.ps1` da fork não recebe `--console`; resolução e VRAM continuam valendo.
- **Resolução:** `Automática` (o app usa o tamanho físico do monitor) ou um dos tamanhos que o próprio título conhece (`1280x720`, `1664x936`, `1920x1080`, `2560x1440`, `3840x2160`), passado como `VICTORY_OUTPUT` e `VICTORY_DISPLAY_MODE`. No Series S, Automática usa 1920×1080.
- **Limite de VRAM:** `Automático` ou 4–16 GB. O valor vira `VICTORY_TEXTURE_BUDGET_MB` (5/8 do total) e `VICTORY_CARD_BUFFERS_MB` (1/8); 8 GB usa 5120/1024, o mesmo preset do kit da RX 6600.
- **Ray tracing experimental:** `--rt` em instalador/executável ou `-RayTracing` em forks de script.
- **Modo seguro:** desliga os caminhos mais novos (`VICTORY_THIN`, `VICTORY_JOIN_PARTS`, `VICTORY_UPLOAD_AHEAD`, `VICTORY_UNDER_WIDE`, `VICTORY_LAND_ECHO`) e usa `-Safe`/`--no-upload-ahead`. Use se o jogo travar ou mostrar artefatos.

**Tipo de build:** no card de preparação, `Release` é o padrão e o build normal, mais rápido. `Diag` adiciona diagnósticos e é mais lento; use só quando precisar de logs extras. Trocar a opção só seleciona o build; clique em **Compilar / atualizar** para compilá-lo.

**Pré-requisitos para preparar o runtime**

- Windows 10/11 64-bit com driver Direct3D 12 atualizado.
- Rust (rustup + Cargo): <https://rustup.rs/>.
- Visual Studio Build Tools com a carga **Desenvolvimento para desktop com C++** e o **Windows SDK**. Se o Build Tools já estiver instalado em outro disco, o launcher detecta e usa essa instalação, inclusive quando o `vswhere` não a lista; se a detecção falhar, use **Localizar Build Tools**. Se faltar, o botão **Instalar Build Tools** baixa o instalador oficial da Microsoft, confere a assinatura digital, pede permissão de administrador (UAC) e instala a carga C++ com o Windows SDK. A instalação automática usa o C: e precisa de cerca de 6 GB livres no C:, mesmo que o runtime esteja em outro disco.
- Pelo menos 5 GB livres no disco da fork.
- GPU compatível com mesh shaders e Shader Model 6.6. DexNom e AvatarManz foram testados em Radeon RX 7900 XTX; placas mais antigas podem não rodar.

**Como usar**

1. Baixe a fork na aba **Downloads** (o launcher seleciona a última baixada) ou escolha a pasta de uma cópia já extraída em **Jogar → Escolher pasta**. A pasta precisa conter `.victory-root`.
2. Abra **Jogar**, escolha a fork no seletor **Fork / runtime** e confira o executável do jogo; use **Escolher .exe** se precisar. Em forks com instalador, a pasta padrão é `%LOCALAPPDATA%\<nome da fork> Runtime` e pode ser trocada em **Pasta de instalação**. Em forks de script ou compilação, a linha vira **Dados e saves** e mostra `%LOCALAPPDATA%\victory\data`.
3. Clique em **Preparar / atualizar** (ou **Compilar / atualizar**). O launcher roda o `Setup-*.ps1` da fork ou `cargo build --locked --release -p victory` (o build diag quando selecionado), mostra o log ao vivo e libera o botão quando o runtime fica pronto. Se o Build Tools não for detectado, use **Localizar Build Tools** ou **Instalar Build Tools**; o andamento aparece na própria aba e o log fica em `data\logs\msvc-install.log`.
4. Ajuste as **Opções de execução** (perfil, resolução, VRAM, ray tracing e modo seguro) e clique em **Jogar**. O botão vira **Parar** enquanto o jogo estiver aberto. Na tela inicial, **EXECUTAR** fica ao lado de **VER CORRIDA** e abre o jogo com a fork selecionada; se ainda faltar configuração, ele leva para esta aba.

O log da preparação fica em `data\logs\<fork>-setup.log` (o DexNom mantém `data\logs\dexnom-setup.log`). A fork é código de terceiros: compilar e executar roda código no seu PC. Use apenas com uma cópia legal do jogo.

### Saves do jogo

A aba **Saves**, ao lado de **Ajustes**, gerencia os saves do runtime selecionado na aba **Jogar**. Eles **não** ficam na pasta do jogo:

- forks com instalador gravam em `<Pasta de instalação>\state\<TitleId>\saves`;
- forks de script ou compilação gravam em `%LOCALAPPDATA%\victory\data\<TitleId>\saves`.

Em ambos os casos há uma pasta por usuário (XUID) e uma pasta `default` de configuração. Trocar a fork na aba **Jogar** troca a pasta de saves mostrada aqui; os saves não são migrados automaticamente entre runtimes.

**Instalar:** clique em **Instalar save** para escolher um ZIP ou em **Pasta…** para escolher uma pasta. O launcher aceita:

- a pasta `saves` inteira (com a pasta do usuário de 16 dígitos);
- a pasta do usuário (por exemplo, `0009000000000001`);
- a pasta de configuração (por exemplo, `default`), que contém os containers.

Antes de substituir, o launcher cria um **backup automático** dos saves atuais. Instalar um save substitui os saves atuais do runtime; outros arquivos dentro da pasta de saves são preservados apenas no backup.

**Deletar:** remove os saves instalados, movendo tudo para um backup antes. O jogo precisa estar fechado.

**Backups:** até 8 backups são mantidos em `<TitleId>\saves-backups`, ao lado da pasta de saves. Use **Restaurar** em qualquer backup; os saves atuais são copiados para um novo backup antes da restauração. Também dá para abrir a pasta de backups no Explorer.

O limite é o mesmo do runtime: **256 MB** por save e até 20.000 arquivos. O ZIP é validado contra entradas com `..` ou caminhos absolutos antes de extrair. O launcher não baixa saves da internet; você escolhe o arquivo ou a pasta no seu PC.

### Hardware

A aba **Hardware** detecta o PC atual pelo Windows e transforma cada componente em uma nota de 0 a 100. Depois compara essa nota com o alvo escolhido e mostra o veredito **Pronto para o alvo**, **Jogável com ajustes** ou **Abaixo do recomendado**.

| Alvo | GPU | CPU | RAM | Armazenamento |
| --- | --- | --- | --- | --- |
| 1080p Baixo · 30–60 FPS | 34 | 42 | 50 | 55 |
| 1080p Alto · 60 FPS | 58 | 60 | 60 | 70 |
| 1440p Alto · 60 FPS | 70 | 65 | 70 | 76 |
| 4K Ultra · 60+ FPS | 82 | 75 | 80 | 82 |

A escala é relativa e comprimida: **100** na GPU equivale à **RTX 5090** e **100** na CPU equivale ao **Ryzen 7 9800X3D**. A lista cobre cerca de 75 GPUs (NVIDIA, AMD, Intel Arc e integradas) e 60 CPUs (AMD e Intel), agrupadas por fabricante no select. As notas de RAM e armazenamento usam a mesma fórmula da detecção automática, e GPUs de notebook recebem um ajuste conservador.

A detecção lê o nome da GPU, a VRAM, o modelo e os núcleos da CPU, a quantidade/tipo/velocidade da RAM e o tipo do disco de downloads. Use **Atualizar detecção** para reler o PC. Os selects de peças ficam sempre disponíveis: ao mudar qualquer componente, o modo manual liga sozinho; o interruptor **Usar hardware detectado** volta para a detecção real. As notas são estimativas inspiradas em dados da comunidade; não medem o desempenho real de cada port.

### Temas

- **Vice City** (padrão): anoitecer neon em Leonida, sol listrado, palmeiras e oceano.
- **Los Santos**: sol de San Andreas, colinas, cidade e pier ao entardecer.

A troca é imediata em **Ajustes → Aparência** e muda o cenário, as cores dos menus, os destaques e até os nomes das estações de rádio. A preferência fica salva. As duas cenas têm parallax próprio: sol, skyline/cidade, colinas, água e reflexos acompanham o mouse em profundidades diferentes.

### Atalhos

| Tecla | Ação |
| --- | --- |
| `Enter` | Abre a corrida (fora de menus) |
| `R` | Atualiza o tracker e os forks |
| `Esc` | Fecha menus, diálogos e a folha |
| `F11` | Alterna tela cheia |

A rádio fica no canto direito do dock e começa tocando. Clique no nome ou na seta para abrir a lista de estações; clique no botão redondo para pausar ou continuar. Cada estação tem três faixas internas: o nome da faixa atual aparece no dock e a troca acontece sozinha a cada volta da progressão. A estação e o estado ficam salvos.

### Ajustes úteis

- **Aparência:** alterna Vice City e Los Santos.
- **Idioma:** aplica na hora e vale para o launcher, avisos e mensagens de erro.
- **Sons da interface:** cliques e passagem do mouse.
- **Música de fundo:** começa junto com o launcher e pode ser pausada no dock ou em Ajustes.
- **Reduzir movimento:** desliga parallax e animações longas.
- **Abrir em tela cheia:** aplica ao iniciar o launcher.
- **Volume da rádio:** volume das estações.
- **Atualizar a cada:** intervalo de recarga automática do tracker.
- **Token do GitHub:** aumenta o limite da API ao listar forks e baixar projetos.
- **Pasta de downloads:** onde os ZIPs são extraídos.
- **Restaurar padrões:** volta às preferências originais, preservando o idioma e a estação de rádio.

As preferências ficam em `data\config.json`.

### Atualizações do launcher

O PortWatch Hub consulta as releases do GitHub ao abrir e a cada 6 horas. Quando existe uma versão mais nova:

- mostra um aviso no rodapé e um cartão na aba **Sobre**;
- baixa o pacote de atualização, confere o SHA-256 e prepara os arquivos;
- instala com um clique e reabre o launcher.

A atualização preserva `data\config.json`, os saves, os logs e a pasta de downloads. O launcher portátil não precisa de instalador: o próprio app substitui os arquivos e reabre.

Em **Ajustes → Launcher** dá para desligar a verificação automática ou permitir o download em segundo plano. A instalação continua sendo confirmada por você.

Quem estiver na **2.5.0** ou anterior precisa baixar a **2.6.0** uma única vez pela release. A partir dela, as próximas versões chegam pelo próprio launcher.

### Estrutura

```
PortWatch Hub/
  INICIAR.cmd        inicializador: confere o Node, instala dependências e abre
  CRIAR-ATALHO.cmd   cria o atalho na área de trabalho
  ABRIR-LAUNCHER.vbs abre sem janela de console
  main.js            processo principal (janela, IPC, tracker, forks, downloads, runtimes e atualizações)
  hardware-main.js   detecção de hardware isolada
  preload.js         ponte segura para o renderer (window.portwatch)
  preview.js         servidor de preview com proxies do tracker e forks
  app/
    index.html       marcação da interface
    styles.css       cena, vidro, tipografia e animações
    portwatch.css    identidade PortWatch, corrida, downloads, runtimes e tema Los Santos
    app.js           estado, corrida, downloads, runtimes, ajustes, idioma e navegação
    radio.js         sintetizador das estações
    hardware.js      interface e cálculo do verificador de hardware
    scene.js         estrelas, skyline, parallax e relógio
    i18n.js          textos em português, inglês e espanhol
    assets/          ícone e silhueta da palmeira
    fonts/           Anton, Yellowtail e Inter locais
  tools/
    start.ps1        banner, checagem do ambiente e instalação
    make-shortcut.ps1 cria o atalho da área de trabalho
    ...              captura de tela, teste via CDP e gerador de ícone
  data/config.json   preferências salvas (criado em tempo de execução)
  data/logs/         logs de preparação por fork (criados em tempo de execução)
  data/updates/      pacotes baixados e script de instalação (criado em tempo de execução)
```

O ícone da janela e do atalho é `app\assets\icon.ico`. Para trocar, substitua `icon.png` e rode `npm run icon`; o script gera um ICO com tamanhos de 16 a 256 px. O `CRIAR-ATALHO.cmd` usa esse ícone.

### Créditos

- Launcher, interface e direção visual: **Nicolas Garcia (Nico.SCI)**.
- Corrida, tracker e dados: **PortWatch VI**, de **4lwayz** e colaboradores.
- Silhueta da palmeira derivada da foto **“Phoenix canariensis in silhouette at sunset, Palm Lakes Resort, Ballina NSW”**, de John Robert McPherson, em domínio público (CC0), via Wikimedia Commons.
- Tipografia: **Anton**, **Yellowtail** e **Inter**, sob a SIL Open Font License, com arquivos locais em `app/fonts`.
- O launcher não redistribui arquivos do jogo.

### Problemas comuns

- **“Sem conexão” no tracker:** confira a internet e tente **Atualizar**; se o GitHub estiver fora do ar, o hub usa o último cache local.
- **Lista de forks vazia:** a API do GitHub pode ter atingido o limite. Preencha um token em **Ajustes → Tracker** e atualize.
- **Download falhou:** confira a conexão e o espaço em disco. O detalhe do erro aparece no diálogo.
- **O ZIP não extraiu:** feche o arquivo no Explorer e tente de novo; o download é mantido na pasta de downloads.
- **“Faltam pré-requisitos” ao preparar uma fork:** instale o Rust e o Visual Studio Build Tools com a carga C++ e o Windows SDK; clique em **Verificar** depois. Se o Build Tools já existe, use **Localizar Build Tools** e escolha a pasta que contém `VC\Tools\MSVC`. Para a instalação automática, use **Instalar Build Tools** ou o comando `winget` sugerido na tela. Se a instalação automática terminar sem detectar o Build Tools, reinicie o Windows e use **Verificar** de novo.
- **Build Tools instalado em outro disco mas não detectado:** use **Localizar Build Tools** e aponte a pasta da instalação (por exemplo, `D:\VSBuildTools`). O launcher passa a usar o `vcvars64.bat` dessa instalação, sem baixar nada. Isso também funciona quando o `vswhere` não lista a instalação.
- **A instalação do Build Tools falhou:** abra o log em `data\logs\msvc-install.log` e confira a conexão, o espaço livre (cerca de 6 GB no C:) e se a janela do UAC foi aceita. O instalador oficial também pode ser aberto manualmente pelo botão **Abrir Build Tools**.
- **O save instalado não aparece no jogo:** confirme que o jogo está fechado, que o runtime selecionado em **Jogar** é o mesmo usado pelo save e que o `TitleId` mostrado na aba **Saves** é o do seu `MicrosoftGame.Config`. O caminho completo aparece na linha **Pasta de saves**; use **Abrir** para conferir.
- **O ZIP do save foi recusado:** o launcher bloqueia ZIPs com caminhos `..`, caminhos absolutos, mais de 256 MB ou mais de 20.000 arquivos. Recompacte o save a partir da pasta de configuração (`default`) ou da pasta do usuário (16 dígitos).
- **Deletei o save por engano:** abra a aba **Saves**, localize o backup na lista (por exemplo, “Antes de deletar”) e clique em **Restaurar**. O launcher guarda os últimos 8 backups.
- **A fork não aparece no seletor:** a pasta precisa conter `.victory-root` (ou uma subpasta direta com ele). Use **Escolher pasta** em **Jogar** e clique em **Verificar**. Forks baixadas em `Downloads` são detectadas automaticamente.
- **A compilação da fork falhou:** abra o log em `data\logs\<fork>-setup.log`. Confira se o Rust e o Build Tools estão instalados, se há pelo menos 5 GB livres e se a fork tem um `Cargo.toml`. A opção diag também precisa do perfil `diag` e da feature `diagnostics`.
- **O botão Jogar está desabilitado:** selecione a fork, confirme o executável do jogo e clique em **Preparar / atualizar** (ou **Compilar / atualizar**). O botão libera quando o runtime fica pronto.
- **O runtime não inicia o jogo:** confirme que a fork foi preparada, que o `.exe` apontado é o da instalação correta e que a GPU suporta mesh shaders/Shader Model 6.6. Veja o log em `data\logs\<fork>-setup.log`; no DexNom, os diagnósticos ficam em `%LOCALAPPDATA%\DexNom Runtime\logs`.
- **Tela preta na DexNom com áudio:** confira primeiro o perfil. O build Series X do jogo (`game_scarlett_*`) precisa usar o perfil Series X; o Series S é para o build Series S e pode ficar em tela preta com o build Series X. Depois, em **Jogar → Resolução**, escolha a resolução do seu monitor. O launcher passa `VICTORY_DISPLAY_MODE`; se o `settings.xml` do jogo já estiver em 4K, ajuste `<resolutionFullscreen>` para a mesma resolução.
- **O launcher não abre:** rode `INICIAR.cmd`; ele mostra o que falta (Node.js, npm ou dependências) e tenta instalar. Se o atalho estiver apontando para uma pasta antiga, rode `CRIAR-ATALHO.cmd` de novo.

---

Projeto pessoal e experimental, sem vínculo com a Rockstar Games ou a Take-Two Interactive. GTA, GTA VI e Los Santos pertencem aos seus respectivos donos.
