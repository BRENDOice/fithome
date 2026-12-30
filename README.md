# FitHome PRO

Aplicação web progressiva (**PWA**) de treino em casa e nutrição acessível, construída com **HTML5 semântico**, **CSS puro local** (sem CDN de Tailwind) e **JavaScript modular (ES6+)** com persistência offline em `localStorage` e sincronização opcional via **Supabase REST API**.

🔗 **Demo:** https://brendoice.github.io/fithome/

## ✨ Principais Funcionalidades

### Treinos Interativos (3 Modos)
- **ABC Turno Único** — Treinos A (Empurrar), B (Pernas/Core) e C (Puxar/Bíceps) em sessão contínua.
- **Fracionado em 2 Turnos** — Parte 1 (Manhã) e Parte 2 (Tarde/Noite) com progresso parcial independente.
- **Full Body** — Sessão completa de corpo inteiro para dias corridos ou compensação de treinos atrasados.
- **Controle de séries individuais** (`1`, `2`, `3`, `4`...) com auto-conclusão do exercício e auto-início opcional do timer de descanso.
- **Opções de substituição equivalentes** por exercício com troca ativa na ficha e restauração com 1 clique.
- **Editor de exercícios personalizados** salvo no `localStorage`.
- **Registro rápido de reps/carga + botão "Bati o PR"** direto no card do exercício.
- **Reset diário não-destrutivo**: ao abrir em um novo dia com séries marcadas, pergunta antes de zerar (sem perder turnos em andamento).
- **Wake Lock API** ("Manter tela ligada") durante o treino e **Vibração (`navigator.vibrate`)** opcional.

### Cadência, Isometria & Descanso
- **Metrônomo sonoro (Web Audio API)** configurável (`3-1-1`, `4-1-1` e `2-2-1`) com anel SVG animado e contador de repetições.
- **Timer de Isometria** rápido (`30s`, `45s`, `60s`).
- **Barra flutuante de descanso (Sticky Bar)** no rodapé enquanto o cronômetro roda (`+15s`, Pausar/Retomar, Pular).

### Evolução, Nutrição & Rotina
- **Calendário semanal + Streak + Log de Sessões** (data, modo, séries concluídas e duração).
- **Histórico de Peso Corporal** com gráfico SVG inline e cálculo automático de variação.
- **Recordes (PRs)** com badges exibidos direto nos exercícios.
- **Tigela Hipercalórica** com sliders e presets (`Tigela Leve`, `Papinha Padrão`, `Tigela Monstra`) + soma opcional na Dispensa.
- **Dispensa Diária** com 10 alimentos acessíveis, presets (`Dia Econômico`, `Dia Padrão`, `Dia Bulking`) e **check-in diário de água** (`+250ml` / `+500ml`).
- **Lembretes locais** (Notification API) e **Backup JSON (Exportar/Importar)**.
- **Cloud Sync opcional (Supabase)** sem nenhuma chave hardcoded no repositório.

### Mobile & PWA
- **Bottom Navigation** fixa em telas menores (`Treinos`, `Evolução`, `Dispensa`, `Cadência`, `Mais`).
- Instalável na tela inicial (`manifest.json` + ícones SVG/PNG `192px` e `512px`) com **Service Worker** (`sw.js`) para cache offline.

## 🧱 Arquitetura do Projeto

```text
fithome/
├── index.html       # Estrutura semântica, modais e bottom navigation
├── styles.css       # Design system em CSS puro (glassmorphism dark, grid responsivo)
├── data.js          # Base estática: treinos, substituições, cadências, alimentos e presets
├── app.js           # Estado, persistência, motores de treino/gráfico/timer/PWA/sync
├── manifest.json    # Configuração PWA e atalhos
├── sw.js            # Service Worker (cache offline)
├── icon.svg         # Ícone vetorial
├── icon-192.png     # Ícone PNG 192x192
└── icon-512.png     # Ícone PNG 512x512
```

## 🔒 Sincronização na Nuvem (Opcional)

Para sincronizar entre PC e celular usando sua própria conta gratuita do Supabase:

1. Crie uma tabela chamada `fithome_sync`:
   ```sql
   create table fithome_sync (
     id text primary key,
     data jsonb not null,
     updated_at timestamptz default now()
   );
   ```
2. No app, clique no ícone de nuvem (**Cloud Sync**) e informe sua `Project URL`, `Anon Public Key` e um `Sync ID`.
3. Use **Enviar (Push)** e **Baixar (Pull)**. As credenciais ficam apenas no `localStorage` do seu dispositivo.

## 📄 Licença

Projeto pessoal de estudo e portfólio desenvolvido por [Brendo Lima](https://github.com/BRENDOice).
