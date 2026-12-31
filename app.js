/* ==========================================================================
   FitHome PRO — Lógica da Aplicação (Modular, Zero Dependências Externas)
   ========================================================================== */

const STORAGE_KEY = 'fithome_pro_state_v4';
const CLOUD_KEY = 'fithome_pro_cloud_cfg';

function todayISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function getISOFromDate(d) {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function defaultPantry() {
    const obj = {};
    PANTRY_CATALOG.forEach(item => { obj[item.key] = item.defaultQty; });
    return obj;
}

// Estado principal (salvo em localStorage)
let state = {
    activeTab: 'workout',
    workoutMode: 'split',
    splitDay: 'A',
    autoRest: true,
    vibrateEnabled: true,
    cadencePreset: '3-1-1',
    lastWorkoutDate: '',
    newDayDismissedFor: '',
    checked: {},
    setsDone: {},       // { exerciseId: [bool, ...] }
    quickNotes: {},     // { exerciseId: '12 reps / 2x 5kg' }
    swapped: {},        // { exerciseId: subIdx }
    openSubs: {},       // runtime UI only
    customExercises: [],// [{ id, mode, day, groupIdx, name, sets, totalSets, equip, focus, cue, cadence }]
    calendar: {},       // { 'YYYY-MM-DD': 'A' | 'B' | 'C' | 'FB' | 'D' }
    sessionLog: [],     // [{ id, date, mode, day, setsDone, totalSets, durationMin }]
    weightHistory: [],  // [{ date, weight }]
    prs: {},            // { exerciseName: { result, load, date } }
    waterLog: {},       // { 'YYYY-MM-DD': ml }
    reminders: {
        enabled: false,
        workoutTime: '18:00',
        waterEveryMin: 120,
        mealTime: '12:30',
        lastFired: {}
    },
    profile: {
        name: '', age: null, gender: 'male', weight: null, height: null,
        activity: 1.375, surplus: 450, targetCalories: 2000, targetProtein: 100, targetWaterMl: 2000, configured: false
    },
    bowl: {
        leitepo: 30, aveia: 50, banana: 2, neston: 30, nescau: 0, condensado: 0, includeInPantry: false
    },
    pantry: defaultPantry()
};

// Runtime variables (não persistidas)
let sessionStartMs = null;
let sessionTimerTick = null;
let wakeLockSentinel = null;
let deferredInstallPrompt = null;
let cadenceInterval = null;
let isoTimerInterval = null;
let restDuration = 60;
let restTime = 60;
let restTimerInterval = null;
let restJustFinished = false;
let audioCtx = null;

// =========================================================================
// PERSISTÊNCIA & HELPERS DOM
// =========================================================================
function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
            || localStorage.getItem('fithome_pro_state_v3')
            || localStorage.getItem('fithome_pro_state_v2');
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== 'object') return;
        state.activeTab = saved.activeTab || state.activeTab;
        state.workoutMode = ['single', 'split', 'fullbody'].includes(saved.workoutMode) ? saved.workoutMode : state.workoutMode;
        state.splitDay = ['A', 'B', 'C'].includes(saved.splitDay) ? saved.splitDay : state.splitDay;
        if (typeof saved.autoRest === 'boolean') state.autoRest = saved.autoRest;
        if (typeof saved.vibrateEnabled === 'boolean') state.vibrateEnabled = saved.vibrateEnabled;
        if (saved.cadencePreset && CADENCE_PRESETS[saved.cadencePreset]) state.cadencePreset = saved.cadencePreset;
        state.lastWorkoutDate = saved.lastWorkoutDate || '';
        state.newDayDismissedFor = saved.newDayDismissedFor || '';
        state.checked = saved.checked && typeof saved.checked === 'object' ? saved.checked : {};
        state.setsDone = saved.setsDone && typeof saved.setsDone === 'object' ? saved.setsDone : {};
        state.quickNotes = saved.quickNotes && typeof saved.quickNotes === 'object' ? saved.quickNotes : {};
        state.swapped = saved.swapped && typeof saved.swapped === 'object' ? saved.swapped : {};
        state.customExercises = Array.isArray(saved.customExercises) ? saved.customExercises : [];
        state.calendar = saved.calendar && typeof saved.calendar === 'object' ? saved.calendar : {};
        state.sessionLog = Array.isArray(saved.sessionLog) ? saved.sessionLog : [];
        state.weightHistory = Array.isArray(saved.weightHistory) ? saved.weightHistory : [];
        state.prs = saved.prs && typeof saved.prs === 'object' ? saved.prs : {};
        state.waterLog = saved.waterLog && typeof saved.waterLog === 'object' ? saved.waterLog : {};
        if (saved.reminders) Object.assign(state.reminders, saved.reminders);
        if (saved.profile) Object.assign(state.profile, saved.profile);
        if (saved.bowl) Object.assign(state.bowl, saved.bowl);
        if (saved.pantry) Object.assign(state.pantry, saved.pantry);
    } catch (e) {}
}

function saveState() {
    try {
        const copy = Object.assign({}, state);
        delete copy.openSubs;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
    } catch (e) {}
}

function $(id) { return document.getElementById(id); }

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function showToast(msg, icon = 'fa-check') {
    const container = $('toast-container');
    if (!container) return;
    const t = el('div', 'toast');
    t.appendChild(el('i', `fa-solid ${icon} text-emerald`));
    t.appendChild(el('span', '', msg));
    container.appendChild(t);
    setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translateY(-6px)';
        t.style.transition = 'all 0.22s ease';
        setTimeout(() => t.remove(), 240);
    }, 2600);
}

function vibrate(pattern) {
    try {
        if (state.vibrateEnabled && navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
}

function playBeep(freq = 440, type = 'sine', duration = 0.1) {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.11, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
}

// =========================================================================
// PWA & INICIALIZAÇÃO
// =========================================================================
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = $('pwa-install-btn');
    if (btn) btn.classList.remove('hidden');
});

function installPWA() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((choice) => {
        if (choice.outcome === 'accepted') showToast('FitHome PRO instalado!', 'fa-mobile-screen-button');
        deferredInstallPrompt = null;
        const btn = $('pwa-install-btn');
        if (btn) btn.classList.add('hidden');
    });
}

window.addEventListener('DOMContentLoaded', () => {
    loadState();

    // Perfil (começa limpo para novos visitantes — sem expor dados pessoais!)
    $('input-name').value = state.profile.name || '';
    $('input-age').value = state.profile.age ? String(state.profile.age) : '';
    $('input-gender').value = state.profile.gender || 'male';
    $('input-weight').value = state.profile.weight ? String(state.profile.weight) : '';
    $('input-height').value = state.profile.height ? String(state.profile.height) : '';
    $('input-activity').value = String(state.profile.activity || 1.375);
    $('input-surplus').value = String(state.profile.surplus || 450);

    // Toggles de treino
    $('auto-rest-toggle').checked = Boolean(state.autoRest);
    $('vibrate-toggle').checked = Boolean(state.vibrateEnabled);

    // Sliders da tigela
    $('range-leitepo').value = state.bowl.leitepo;
    $('range-aveia').value = state.bowl.aveia;
    $('range-banana').value = state.bowl.banana;
    $('range-neston').value = state.bowl.neston;
    $('range-nescau').value = state.bowl.nescau || 0;
    $('range-condensado').value = state.bowl.condensado || 0;
    $('include-bowl-checkbox').checked = Boolean(state.bowl.includeInPantry);

    // Peso date default
    $('weight-date-input').value = todayISO();

    // Lembretes inputs
    $('rem-enabled').checked = Boolean(state.reminders.enabled);
    $('rem-workout-time').value = state.reminders.workoutTime || '18:00';
    $('rem-meal-time').value = state.reminders.mealTime || '12:30';
    $('rem-water-interval').value = String(state.reminders.waterEveryMin || 120);

    // Cloud config
    loadCloudConfigToUI();

    renderAnatomyCards();
    renderPantryGrid();
    calculateMetrics(false);
    updateShakeCalc(false);
    calculatePantry();
    renderWaterCard();
    selectCadencePreset(state.cadencePreset, false);
    checkNewDayBanner();
    renderWorkout();
    renderProgressTab();
    startReminderWatcher();
    initAmbientParticles();
    initScrollHeader();

    const hashTab = window.location.hash.replace('#', '');
    const validTabs = ['profile', 'workout', 'progress', 'anatomy', 'nutrition', 'dailyfood', 'progression'];
    switchTab(validTabs.includes(hashTab) ? hashTab : state.activeTab, false);

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
});

// Wake Lock
async function toggleWakeLock() {
    const btn = $('wakelock-btn');
    if (!('wakeLock' in navigator)) {
        showToast('Navegador não suporta manter a tela ligada.', 'fa-circle-info');
        return;
    }
    try {
        if (wakeLockSentinel) {
            await wakeLockSentinel.release();
            wakeLockSentinel = null;
            btn.classList.remove('active');
            btn.querySelector('span').textContent = 'Manter tela ligada';
            showToast('Bloqueio de tela normal restaurado.', 'fa-moon');
        } else {
            wakeLockSentinel = await navigator.wakeLock.request('screen');
            wakeLockSentinel.addEventListener('release', () => {
                wakeLockSentinel = null;
                btn.classList.remove('active');
                btn.querySelector('span').textContent = 'Manter tela ligada';
            });
            btn.classList.add('active');
            btn.querySelector('span').textContent = 'Tela ativa';
            showToast('Tela permanecerá ligada no treino!', 'fa-sun');
        }
    } catch (e) {
        showToast('Não foi possível manter a tela ligada agora.', 'fa-circle-info');
    }
}

// =========================================================================
// NAVEGAÇÃO & MODAIS
// =========================================================================
function switchTab(tabId, persist = true) {
    if (!$(`tab-${tabId}`)) tabId = 'workout';
    document.querySelectorAll('.tab-content').forEach(s => {
        s.classList.add('hidden');
        s.classList.remove('tab-animate');
    });
    document.querySelectorAll('.nav-btn, .bnav-btn').forEach(b => b.classList.remove('is-active'));

    const sec = $(`tab-${tabId}`);
    sec.classList.remove('hidden');
    void sec.offsetWidth;
    sec.classList.add('tab-animate');

    const deskBtn = $(`nav-${tabId}`);
    if (deskBtn) deskBtn.classList.add('is-active');
    const mobBtn = $(`bnav-${tabId}`);
    if (mobBtn) mobBtn.classList.add('is-active');

    closeAllModals();
    state.activeTab = tabId;
    if (tabId === 'progress') renderProgressTab();
    if (tabId === 'dailyfood') renderWaterCard();
    updateTimerDisplay(restJustFinished);
    if (persist) saveState();
}

function initAmbientParticles() {
    const container = $('particles');
    if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    container.innerHTML = '';
    const count = window.innerWidth < 520 ? 10 : window.innerWidth < 900 ? 16 : 24;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const dot = document.createElement('span');
        dot.className = i % 3 === 0 ? 'particle amber' : 'particle';
        dot.style.left = `${Math.random() * 100}%`;
        dot.style.animationDuration = `${13 + Math.random() * 12}s`;
        dot.style.animationDelay = `${Math.random() * -18}s`;
        frag.appendChild(dot);
    }
    container.appendChild(frag);
}

function initScrollHeader() {
    const header = document.querySelector('.app-header');
    if (!header) return;
    const sync = () => header.classList.toggle('scrolled', window.scrollY > 18);
    window.addEventListener('scroll', sync, { passive: true });
    sync();
}

function openModal(id) {
    closeAllModals();
    const m = $(id);
    if (m) m.classList.remove('hidden');
}

function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));
}

// =========================================================================
// RESET DIÁRIO AUTOMÁTICO (NÃO-DESTRUTIVO)
// =========================================================================
function hasAnyCheckedSets() {
    const anyChk = Object.values(state.checked).some(Boolean);
    const anySet = Object.values(state.setsDone).some(arr => Array.isArray(arr) && arr.some(Boolean));
    return anyChk || anySet;
}

function checkNewDayBanner() {
    const banner = $('new-day-banner');
    const today = todayISO();
    if (state.lastWorkoutDate && state.lastWorkoutDate !== today && state.newDayDismissedFor !== today && hasAnyCheckedSets()) {
        banner.classList.remove('hidden');
    } else {
        banner.classList.add('hidden');
    }
}

function confirmResetNewDay() {
    state.checked = {};
    state.setsDone = {};
    state.lastWorkoutDate = todayISO();
    state.newDayDismissedFor = todayISO();
    stopSessionTimer();
    saveState();
    $('new-day-banner').classList.add('hidden');
    renderWorkout();
    showToast('Novo dia! Séries zeradas e prontas para treinar.', 'fa-sun');
}

function dismissNewDayBanner() {
    state.newDayDismissedFor = todayISO();
    saveState();
    $('new-day-banner').classList.add('hidden');
    showToast('Séries de ontem mantidas.', 'fa-check');
}

// =========================================================================
// SESSION TIMER (DURAÇÃO DO TREINO)
// =========================================================================
function ensureSessionTimerStarted() {
    if (sessionStartMs) return;
    sessionStartMs = Date.now();
    if (sessionTimerTick) clearInterval(sessionTimerTick);
    sessionTimerTick = setInterval(updateSessionTimerUI, 1000);
    updateSessionTimerUI();
}

function stopSessionTimer() {
    sessionStartMs = null;
    if (sessionTimerTick) {
        clearInterval(sessionTimerTick);
        sessionTimerTick = null;
    }
    updateSessionTimerUI();
}

function getSessionDurationMin() {
    if (!sessionStartMs) return 0;
    return Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000));
}

function updateSessionTimerUI() {
    const chip = $('session-timer-display');
    if (!chip) return;
    if (!sessionStartMs) { chip.textContent = '00:00'; return; }
    const sec = Math.floor((Date.now() - sessionStartMs) / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    chip.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// =========================================================================
// TREINOS: 3 MODOS + SÉRIES + PR RÁPIDO + CADÊNCIA + CUSTOM EXERCISES
// =========================================================================
function getCurrentWorkoutKey() { return state.workoutMode === 'fullbody' ? 'FB' : state.splitDay; }
function setWorkoutMode(mode) { state.workoutMode = mode; state.openSubs = {}; saveState(); renderWorkout(); }
function setWorkoutSplitDay(day) { state.splitDay = day; saveState(); renderWorkout(); }

function toggleAutoRest() {
    state.autoRest = $('auto-rest-toggle').checked;
    saveState();
    showToast(state.autoRest ? 'Auto-descanso ativado!' : 'Auto-descanso desativado.', 'fa-stopwatch');
}

function toggleVibrate() {
    state.vibrateEnabled = $('vibrate-toggle').checked;
    saveState();
    if (state.vibrateEnabled) vibrate(50);
    showToast(state.vibrateEnabled ? 'Vibração ativada!' : 'Vibração desativada.', 'fa-mobile-screen');
}

function getMergedGroups() {
    const key = getCurrentWorkoutKey();
    const base = WORKOUT_DATA[state.workoutMode][key];
    return base.groups.map((g, gIdx) => {
        const customs = state.customExercises
            .filter(ce => ce.mode === state.workoutMode && ce.day === key && Number(ce.groupIdx || 0) === gIdx)
            .map(ce => Object.assign({}, ce, { isCustom: true, subKey: null }));
        return Object.assign({}, g, { groupIdx: gIdx, items: [...g.items, ...customs] });
    });
}

function getSetsArray(item) {
    const total = Math.max(1, Number(item.totalSets) || 3);
    const cur = state.setsDone[item.id];
    if (Array.isArray(cur) && cur.length === total) return cur;
    const fb = Boolean(state.checked[item.id]);
    return Array.from({ length: total }, () => fb);
}

function updateModeButtonsUI() {
    ['single', 'split', 'fullbody'].forEach(mode => {
        const btn = $(`mode-btn-${mode}`);
        btn.className = 'mode-btn';
        if (state.workoutMode === mode) btn.classList.add(`active-${mode}`);
    });

    const abcWrap = $('abc-subnav-wrapper');
    const fbWrap = $('fullbody-actions-wrapper');
    if (state.workoutMode === 'fullbody') {
        abcWrap.classList.add('hidden');
        fbWrap.classList.remove('hidden');
    } else {
        abcWrap.classList.remove('hidden');
        fbWrap.classList.add('hidden');
        ['A', 'B', 'C'].forEach(day => {
            const btn = $(`subnav-${day}`);
            btn.classList.toggle('is-active', state.splitDay === day);
        });
    }
}

function findBestPRForExercise(name) {
    if (state.prs[name]) return state.prs[name];
    const base = name.split(' (')[0].toLowerCase();
    const found = Object.keys(state.prs).find(k => name.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(base));
    return found ? state.prs[found] : null;
}

function renderWorkout() {
    updateModeButtonsUI();

    const key = getCurrentWorkoutKey();
    const workout = WORKOUT_DATA[state.workoutMode][key];
    const groups = getMergedGroups();
    const container = $('workout-container');
    container.innerHTML = '';
    $('workout-mode-desc').textContent = workout.subtitle;

    groups.forEach(group => {
        const card = el('div', 'glass-card glass-card-flush');
        const accent = group.accent || 'emerald';
        const iconName = accent === 'amber' ? 'fa-sun' : accent === 'purple' ? 'fa-moon' : accent === 'sky' ? 'fa-fire-flame-curved' : 'fa-bolt';

        // Header do turno
        const header = el('div', `group-header ${accent}`);
        const leftH = el('div', 'row-wrap');
        const iBox = el('div', `icon-box ${accent === 'emerald' ? '' : accent}`);
        iBox.appendChild(el('i', `fa-solid ${iconName}`));
        const tWrap = el('div');
        tWrap.appendChild(el('span', `badge badge-${accent}`, group.badge));
        tWrap.appendChild(el('h3', 'section-title', group.label));
        leftH.appendChild(iBox);
        leftH.appendChild(tWrap);

        const gDone = group.items.filter(it => state.checked[it.id]).length;
        const gPct = group.items.length ? Math.round((gDone / group.items.length) * 100) : 0;
        const rightH = el('div', 'row-wrap');
        const track = el('div', 'progress-track');
        track.style.width = '76px';
        const fill = el('div', `progress-fill ${accent === 'emerald' ? '' : accent}`);
        fill.style.width = `${gPct}%`;
        track.appendChild(fill);
        rightH.appendChild(track);
        rightH.appendChild(el('span', `font-mono text-${accent} tabular`, `${gDone}/${group.items.length}`));

        const addExBtn = el('button', 'btn btn-xs btn-ghost');
        addExBtn.type = 'button';
        addExBtn.title = 'Adicionar exercício personalizado aqui';
        addExBtn.appendChild(el('i', 'fa-solid fa-plus'));
        addExBtn.appendChild(document.createTextNode('Add'));
        addExBtn.addEventListener('click', () => openCustomExerciseModal(group.groupIdx));
        rightH.appendChild(addExBtn);

        header.appendChild(leftH);
        header.appendChild(rightH);
        card.appendChild(header);

        // Lista de exercícios
        const list = el('div', 'exercise-list');
        group.items.forEach((item, idx) => {
            const setsArr = getSetsArray(item);
            const doneCount = setsArr.filter(Boolean).length;
            const isDone = doneCount === setsArr.length || Boolean(state.checked[item.id]);
            const subs = item.subKey ? (SUBSTITUTIONS[item.subKey] || []) : [];
            const swappedIdx = state.swapped[item.id];
            const hasSwap = typeof swappedIdx === 'number' && subs[swappedIdx];
            const activeName = hasSwap ? subs[swappedIdx].name : item.name;
            const activeEquip = hasSwap ? subs[swappedIdx].equip : item.equip;
            const activeCue = hasSwap ? subs[swappedIdx].note : item.cue;
            const isOpen = Boolean(state.openSubs[item.id]);
            const pr = findBestPRForExercise(activeName);

            const row = el('div', `ex-row ${isDone ? 'is-done' : ''}`);
            const layout = el('div', 'ex-layout');

            // Main
            const main = el('div', 'ex-main');
            const chk = document.createElement('input');
            chk.type = 'checkbox';
            chk.checked = isDone;
            chk.className = 'ex-check';
            chk.setAttribute('aria-label', `Marcar ${activeName}`);
            chk.addEventListener('change', () => {
                const target = chk.checked;
                state.checked[item.id] = target;
                state.setsDone[item.id] = Array.from({ length: setsArr.length }, () => target);
                if (target) {
                    state.lastWorkoutDate = todayISO();
                    ensureSessionTimerStarted();
                    vibrate(35);
                }
                saveState();
                renderWorkout();
            });

            const body = el('div', 'ex-body');
            const titleLine = el('div', 'ex-title-line');
            titleLine.appendChild(el('span', 'ex-num', `${String(idx + 1).padStart(2, '0')}.`));
            titleLine.appendChild(el('span', 'ex-name', activeName));
            if (hasSwap) titleLine.appendChild(el('span', 'badge badge-amber', 'Substituído'));
            if (item.isCustom) titleLine.appendChild(el('span', 'badge badge-sky', 'Custom'));
            if (pr) titleLine.appendChild(el('span', 'badge badge-purple', `PR: ${pr.result}`));
            body.appendChild(titleLine);

            const desc = el('div', 'ex-desc');
            desc.appendChild(el('span', 'text-emerald', item.focus));
            desc.appendChild(el('span', '', '•'));
            desc.appendChild(el('span', '', activeCue));
            body.appendChild(desc);

            // Séries individuais + Equipamento + Atalho de Cadência
            const setsBar = el('div', 'sets-bar');
            setsBar.appendChild(el('span', 'font-mono muted', 'Séries:'));
            setsArr.forEach((sDone, sIdx) => {
                const pill = el('button', `set-pill ${sDone ? 'done' : ''}`, String(sIdx + 1));
                pill.type = 'button';
                pill.title = `Série ${sIdx + 1} de ${setsArr.length}`;
                pill.addEventListener('click', () => {
                    const updated = getSetsArray(item).slice();
                    updated[sIdx] = !updated[sIdx];
                    state.setsDone[item.id] = updated;
                    const allDone = updated.every(Boolean);
                    state.checked[item.id] = allDone;
                    if (updated[sIdx]) {
                        state.lastWorkoutDate = todayISO();
                        ensureSessionTimerStarted();
                        vibrate(30);
                        if (state.autoRest) quickSetRest(restDuration);
                    }
                    if (allDone) showToast(`${activeName} concluído!`, 'fa-check');
                    saveState();
                    renderWorkout();
                });
                setsBar.appendChild(pill);
            });
            setsBar.appendChild(el('span', 'font-mono muted tabular', `${doneCount}/${setsArr.length}`));

            const eqBadge = el('span', 'badge');
            eqBadge.appendChild(el('i', 'fa-solid fa-dumbbell text-amber'));
            eqBadge.appendChild(document.createTextNode(activeEquip));
            setsBar.appendChild(eqBadge);

            // Cadência clicável -> abre Metrônomo no preset certo
            if (item.cadence) {
                const cadBtn = el('button', 'badge badge-sky');
                cadBtn.type = 'button';
                cadBtn.title = 'Abrir no Metrônomo com esta cadência';
                cadBtn.appendChild(el('i', 'fa-solid fa-stopwatch'));
                cadBtn.appendChild(document.createTextNode(item.cadence === 'iso' ? 'Isometria' : item.cadence));
                cadBtn.addEventListener('click', () => {
                    if (item.cadence === 'iso') {
                        switchTab('progression');
                        showToast('Use o Timer de Isometria abaixo (30s/45s/60s)!', 'fa-stopwatch');
                    } else {
                        selectCadencePreset(item.cadence, true);
                        switchTab('progression');
                        showToast(`Cadência ${item.cadence} selecionada!`, 'fa-stopwatch');
                    }
                });
                setsBar.appendChild(cadBtn);
            }
            body.appendChild(setsBar);

            // Registro rápido de reps/carga + Botão "Bati o PR"
            const prRow = el('div', 'quick-pr-row');
            const noteInput = document.createElement('input');
            noteInput.type = 'text';
            noteInput.className = 'quick-pr-input';
            noteInput.placeholder = 'Ex.: 4x12 / 2x5kg';
            noteInput.value = state.quickNotes[item.id] || '';
            noteInput.setAttribute('aria-label', `Anotar reps ou carga de ${activeName}`);
            noteInput.addEventListener('change', () => {
                state.quickNotes[item.id] = noteInput.value.trim();
                saveState();
            });
            const prBtn = el('button', 'btn btn-xs btn-soft-amber');
            prBtn.type = 'button';
            prBtn.title = 'Salvar diretamente como Recorde (PR) na aba Evolução';
            prBtn.appendChild(el('i', 'fa-solid fa-trophy'));
            prBtn.appendChild(document.createTextNode('Bati o PR'));
            prBtn.addEventListener('click', () => {
                const raw = noteInput.value.trim();
                if (!raw) {
                    noteInput.focus();
                    showToast('Digite reps/tempo antes (ex.: 4x12 ou 65s).', 'fa-circle-info');
                    return;
                }
                const parts = raw.split('/').map(s => s.trim());
                const result = parts[0];
                const load = parts[1] || activeEquip;
                state.quickNotes[item.id] = raw;
                state.prs[activeName] = { result, load, date: todayISO() };
                saveState();
                vibrate([40, 40, 80]);
                renderWorkout();
                renderPRList();
                showToast(`Novo PR salvo: ${activeName} (${result})!`, 'fa-trophy');
            });
            prRow.appendChild(noteInput);
            prRow.appendChild(prBtn);
            body.appendChild(prRow);

            main.appendChild(chk);
            main.appendChild(body);

            // Lado direito
            const side = el('div', 'ex-side');
            side.appendChild(el('span', 'badge badge-amber font-mono', item.sets));

            if (subs.length > 0) {
                const subBtn = el('button', `btn btn-xs ${isOpen ? 'btn-soft-emerald' : 'btn-ghost'}`);
                subBtn.type = 'button';
                subBtn.appendChild(el('i', `fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-arrows-rotate'}`));
                subBtn.appendChild(document.createTextNode(isOpen ? 'Ocultar' : `Trocas (${subs.length})`));
                subBtn.addEventListener('click', () => {
                    state.openSubs[item.id] = !state.openSubs[item.id];
                    renderWorkout();
                });
                side.appendChild(subBtn);
            }

            if (item.isCustom) {
                const delBtn = el('button', 'btn btn-xs btn-soft-rose');
                delBtn.type = 'button';
                delBtn.title = 'Remover exercício personalizado';
                delBtn.appendChild(el('i', 'fa-solid fa-trash'));
                delBtn.addEventListener('click', () => deleteCustomExercise(item.id));
                side.appendChild(delBtn);
            }

            layout.appendChild(main);
            layout.appendChild(side);
            row.appendChild(layout);

            // Painel de Substituições
            if (subs.length > 0) {
                const panel = el('div', `subs-panel ${isOpen ? 'open' : ''}`);
                const inner = el('div');
                const box = el('div', 'subs-box');
                const bHead = el('div', 'row-between');
                const bTitle = el('span', 'badge badge-emerald');
                bTitle.appendChild(el('i', 'fa-solid fa-repeat'));
                bTitle.appendChild(document.createTextNode(`Opções equivalentes • ${item.focus}`));
                bHead.appendChild(bTitle);

                if (hasSwap) {
                    const rev = el('button', 'btn btn-xs btn-soft-amber', `Voltar para "${item.name}"`);
                    rev.type = 'button';
                    rev.addEventListener('click', () => {
                        delete state.swapped[item.id];
                        saveState();
                        renderWorkout();
                        showToast(`Restaurado: ${item.name}`, 'fa-rotate-left');
                    });
                    bHead.appendChild(rev);
                }
                box.appendChild(bHead);

                const subGrid = el('div', 'subs-grid stack');
                subs.forEach((sub, sIdx) => {
                    const active = swappedIdx === sIdx;
                    const sCard = el('div', `sub-card ${active ? 'active' : ''}`);
                    const sInfo = el('div', 'stack');
                    sInfo.style.gap = '0.2rem';
                    sInfo.appendChild(el('strong', 'text-white', sub.name));
                    sInfo.appendChild(el('span', 'muted', sub.note));
                    sInfo.appendChild(el('span', 'badge badge-amber', sub.equip));

                    const swapBtn = el('button', `btn btn-xs ${active ? 'btn-amber' : 'btn-soft-emerald'}`, active ? 'Ativo' : 'Usar');
                    swapBtn.type = 'button';
                    swapBtn.addEventListener('click', () => {
                        if (active) delete state.swapped[item.id];
                        else {
                            state.swapped[item.id] = sIdx;
                            showToast(`Trocado para: ${sub.name}`, 'fa-arrows-rotate');
                        }
                        saveState();
                        renderWorkout();
                    });
                    sCard.appendChild(sInfo);
                    sCard.appendChild(swapBtn);
                    subGrid.appendChild(sCard);
                });
                box.appendChild(subGrid);
                inner.appendChild(box);
                panel.appendChild(inner);
                row.appendChild(panel);
            }

            list.appendChild(row);
        });

        card.appendChild(list);
        container.appendChild(card);
    });

    updateWorkoutProgressBar();
}

function toggleAllSubstitutions() {
    const items = getMergedGroups().flatMap(g => g.items).filter(it => it.subKey);
    const anyClosed = items.some(it => !state.openSubs[it.id]);
    items.forEach(it => { state.openSubs[it.id] = anyClosed; });
    const btn = $('toggle-all-subs-btn');
    if (btn) btn.querySelector('span').textContent = anyClosed ? 'Fechar Trocas' : 'Expandir Trocas';
    renderWorkout();
}

function resetCurrentWorkout() {
    getMergedGroups().forEach(g => g.items.forEach(it => {
        delete state.checked[it.id];
        delete state.setsDone[it.id];
    }));
    stopSessionTimer();
    saveState();
    renderWorkout();
    showToast('Séries desta ficha foram zeradas!', 'fa-rotate-left');
}

function updateWorkoutProgressBar() {
    const key = getCurrentWorkoutKey();
    const workout = WORKOUT_DATA[state.workoutMode][key];
    const items = getMergedGroups().flatMap(g => g.items);
    const doneEx = items.filter(it => state.checked[it.id]).length;
    let totalSets = 0, doneSets = 0;
    items.forEach(it => {
        const a = getSetsArray(it);
        totalSets += a.length;
        doneSets += a.filter(Boolean).length;
    });
    const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;

    $('workout-progress-title').textContent = workout.title;
    $('workout-sets-summary').textContent = `${doneSets}/${totalSets} séries`;
    $('workout-progress-percent').textContent = `${pct}% (${doneEx}/${items.length})`;
    $('workout-progress-bar').style.width = `${pct}%`;
    $('workout-progress-badge').classList.toggle('hidden', !(pct === 100 && items.length > 0));
}

// Editor de Exercícios Personalizados
function openCustomExerciseModal(groupIdx = 0) {
    $('custom-ex-group').value = String(groupIdx);
    $('custom-ex-name').value = '';
    $('custom-ex-sets').value = '3 x 12';
    $('custom-ex-count').value = '3';
    $('custom-ex-equip').value = '2x Halteres 5kg';
    $('custom-ex-focus').value = '';
    $('custom-ex-cue').value = '';
    $('custom-ex-cadence').value = '3-1-1';
    openModal('modal-custom-ex');
}

function saveCustomExercise() {
    const name = $('custom-ex-name').value.trim();
    if (!name) return;
    const ex = {
        id: 'cust_' + Date.now(),
        mode: state.workoutMode,
        day: getCurrentWorkoutKey(),
        groupIdx: parseInt($('custom-ex-group').value, 10) || 0,
        name,
        sets: $('custom-ex-sets').value.trim() || '3 x 12',
        totalSets: Math.max(1, Math.min(8, parseInt($('custom-ex-count').value, 10) || 3)),
        equip: $('custom-ex-equip').value.trim() || 'Peso corporal',
        focus: $('custom-ex-focus').value.trim() || 'Personalizado',
        cue: $('custom-ex-cue').value.trim() || 'Execução controlada.',
        cadence: $('custom-ex-cadence').value || '3-1-1'
    };
    state.customExercises.push(ex);
    saveState();
    closeAllModals();
    renderWorkout();
    showToast(`Adicionado: ${name}`, 'fa-plus');
}

function deleteCustomExercise(id) {
    state.customExercises = state.customExercises.filter(e => e.id !== id);
    delete state.checked[id];
    delete state.setsDone[id];
    delete state.quickNotes[id];
    saveState();
    renderWorkout();
    showToast('Exercício personalizado removido.', 'fa-trash');
}

function logTodayWorkout() {
    const key = getCurrentWorkoutKey();
    const iso = todayISO();
    const items = getMergedGroups().flatMap(g => g.items);
    let totalSets = 0, doneSets = 0;
    items.forEach(it => {
        const a = getSetsArray(it);
        totalSets += a.length;
        doneSets += a.filter(Boolean).length;
    });
    const modeLabel = state.workoutMode === 'single' ? 'Turno Único' : state.workoutMode === 'split' ? '2 Turnos' : 'Full Body';
    const durationMin = getSessionDurationMin();

    state.calendar[iso] = key;
    state.lastWorkoutDate = iso;
    state.sessionLog.unshift({
        id: 'sess_' + Date.now(),
        date: iso,
        mode: modeLabel,
        day: key === 'FB' ? 'Full Body' : `Treino ${key}`,
        setsDone: doneSets,
        totalSets,
        durationMin
    });
    if (state.sessionLog.length > 60) state.sessionLog = state.sessionLog.slice(0, 60);

    stopSessionTimer();
    saveState();
    renderProgressTab();
    vibrate([40, 40, 90]);
    showToast(`${key === 'FB' ? 'Full Body' : 'Treino ' + key} registrado no histórico!`, 'fa-calendar-check');
}

// =========================================================================
// EVOLUÇÃO: CALENDÁRIO, STREAK, PESO SVG, PRS, SESSION LOG, BACKUP & CLOUD
// =========================================================================
const DAY_CYCLE = ['', 'A', 'B', 'C', 'FB', 'D'];
const DAY_LABELS = { '': '—', A: 'Treino A', B: 'Treino B', C: 'Treino C', FB: 'Full Body', D: 'Descanso' };

function computeStreak() {
    let streak = 0;
    const d = new Date();
    const todayVal = state.calendar[getISOFromDate(d)];
    if (!todayVal || todayVal === 'D') d.setDate(d.getDate() - 1);
    for (let i = 0; i < 365; i++) {
        const val = state.calendar[getISOFromDate(d)];
        if (val && ['A', 'B', 'C', 'FB'].includes(val)) streak++;
        else break;
        d.setDate(d.getDate() - 1);
    }
    return streak;
}

function renderProgressTab() {
    const now = new Date();
    const dayIdx = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayIdx);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const fmt = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    $('week-range-label').textContent = `${fmt(monday)} – ${fmt(sunday)}`;

    const names = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const grid = $('weekly-calendar-grid');
    grid.innerHTML = '';
    const todayStr = todayISO();
    let weekWorkouts = 0;

    for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const iso = getISOFromDate(d);
        const val = state.calendar[iso] || '';
        if (['A', 'B', 'C', 'FB'].includes(val)) weekWorkouts++;

        const card = el('button', `cal-day ${val ? 'val-' + val : ''} ${iso === todayStr ? 'is-today' : ''}`);
        card.type = 'button';
        card.appendChild(el('span', 'stat-label', `${names[i]} • ${fmt(d)}`));
        card.appendChild(el('strong', 'font-display', DAY_LABELS[val] || '—'));
        if (iso === todayStr) card.appendChild(el('span', 'badge badge-emerald', 'HOJE'));
        card.addEventListener('click', () => {
            const next = DAY_CYCLE[(DAY_CYCLE.indexOf(val) + 1) % DAY_CYCLE.length];
            if (next) state.calendar[iso] = next;
            else delete state.calendar[iso];
            saveState();
            renderProgressTab();
        });
        grid.appendChild(card);
    }

    let monthCount = 0;
    const d30 = new Date();
    for (let i = 0; i < 30; i++) {
        if (['A', 'B', 'C', 'FB'].includes(state.calendar[getISOFromDate(d30)])) monthCount++;
        d30.setDate(d30.getDate() - 1);
    }
    const streak = computeStreak();
    $('stat-streak').textContent = `${streak} ${streak === 1 ? 'dia' : 'dias'}`;
    $('stat-week-count').textContent = `${weekWorkouts}/5`;
    $('stat-month-count').textContent = String(monthCount);

    renderWeightSection();
    renderPRList();
    renderSessionLog();
}

function addWeightEntry() {
    const date = $('weight-date-input').value || todayISO();
    const weight = parseFloat($('weight-val-input').value);
    if (isNaN(weight) || weight < 30 || weight > 250) return;

    const existing = state.weightHistory.find(e => e.date === date);
    if (existing) existing.weight = Number(weight.toFixed(1));
    else state.weightHistory.push({ date, weight: Number(weight.toFixed(1)) });
    state.weightHistory.sort((a, b) => a.date.localeCompare(b.date));

    const latest = state.weightHistory[state.weightHistory.length - 1];
    if (latest && latest.date === date) {
        $('input-weight').value = latest.weight.toFixed(1);
        calculateMetrics(false);
    }
    $('weight-val-input').value = '';
    saveState();
    renderWeightSection();
    showToast(`Peso salvo: ${weight.toFixed(1)} kg`, 'fa-weight-scale');
}

function removeWeightEntry(date) {
    state.weightHistory = state.weightHistory.filter(e => e.date !== date);
    saveState();
    renderWeightSection();
}

function renderWeightSection() {
    const data = [...state.weightHistory].sort((a, b) => a.date.localeCompare(b.date));
    const deltaEl = $('stat-weight-delta');
    const rangeEl = $('stat-weight-range');

    if (data.length >= 2) {
        const diff = (data[data.length - 1].weight - data[0].weight).toFixed(1);
        deltaEl.textContent = `${Number(diff) > 0 ? '+' : ''}${diff} kg`;
        deltaEl.className = `stat-value ${Number(diff) >= 0 ? 'text-emerald' : 'text-rose'}`;
        rangeEl.textContent = `${data[0].weight.toFixed(1)} → ${data[data.length - 1].weight.toFixed(1)} kg`;
    } else if (data.length === 1) {
        deltaEl.textContent = `${data[0].weight.toFixed(1)} kg`;
        deltaEl.className = 'stat-value text-white';
        rangeEl.textContent = '1 registro salvo';
    } else {
        deltaEl.textContent = '0.0 kg';
        deltaEl.className = 'stat-value text-white';
        rangeEl.textContent = 'Sem registros';
    }

    const box = $('weight-chart-container');
    if (data.length === 0) {
        box.innerHTML = '<p class="muted" style="text-align:center;padding:2rem 0;">Nenhum peso registrado.</p>';
    } else {
        const w = 520, h = 150, px = 34, py = 24;
        const vals = data.map(d => d.weight);
        const minW = Math.min(...vals) - 0.5;
        const maxW = Math.max(...vals) + 0.5;
        const span = Math.max(1, maxW - minW);
        const pts = data.map((d, i) => ({
            x: data.length === 1 ? w / 2 : px + (i / (data.length - 1)) * (w - px * 2),
            y: py + (1 - (d.weight - minW) / span) * (h - py * 2),
            weight: d.weight
        }));
        const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const areaD = pts.length > 1 ? `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${h - py} L ${pts[0].x.toFixed(1)} ${h - py} Z` : '';
        const dots = pts.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#10b981" stroke="#03060f" stroke-width="2"/><text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="#e2e8f0" font-size="10" font-family="JetBrains Mono, monospace">${p.weight.toFixed(1)}</text>`).join('');
        box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:150px;overflow:visible;" role="img" aria-label="Evolução de peso"><defs><linearGradient id="wtArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/><stop offset="100%" stop-color="#10b981" stop-opacity="0.02"/></linearGradient></defs><line x1="${px}" y1="${py}" x2="${w - px}" y2="${py}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="4 4"/><line x1="${px}" y1="${h - py}" x2="${w - px}" y2="${h - py}" stroke="rgba(255,255,255,0.1)"/>${areaD ? `<path d="${areaD}" fill="url(#wtArea)"/>` : ''}${pts.length > 1 ? `<path d="${lineD}" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${dots}</svg>`;
    }

    const list = $('weight-history-list');
    list.innerHTML = '';
    [...data].reverse().forEach(entry => {
        const row = el('div', 'list-item');
        row.appendChild(el('span', 'font-mono muted', entry.date.split('-').reverse().join('/')));
        const right = el('div', 'row-wrap');
        right.appendChild(el('strong', 'text-emerald tabular', `${entry.weight.toFixed(1)} kg`));
        const del = el('button', 'btn btn-xs btn-soft-rose');
        del.type = 'button';
        del.appendChild(el('i', 'fa-solid fa-trash'));
        del.addEventListener('click', () => removeWeightEntry(entry.date));
        right.appendChild(del);
        row.appendChild(right);
        list.appendChild(row);
    });
}

function addPREntry() {
    const name = $('pr-exercise-select').value;
    const result = $('pr-result-input').value.trim();
    const load = $('pr-load-input').value.trim() || 'Peso corporal';
    if (!result) return;
    state.prs[name] = { result, load, date: todayISO() };
    $('pr-result-input').value = '';
    $('pr-load-input').value = '';
    saveState();
    renderPRList();
    renderWorkout();
    showToast(`PR registrado em ${name}!`, 'fa-trophy');
}

function renderPRList() {
    const box = $('pr-list');
    box.innerHTML = '';
    const keys = Object.keys(state.prs);
    if (keys.length === 0) {
        box.appendChild(el('p', 'muted', 'Nenhum recorde registrado ainda. Use o botão "Bati o PR" no treino ou preencha acima.'));
        return;
    }
    keys.forEach(name => {
        const pr = state.prs[name];
        const item = el('div', 'list-item');
        const info = el('div');
        info.appendChild(el('strong', 'text-white', name));
        info.appendChild(el('div', 'muted font-mono', `${pr.load} • ${pr.date.split('-').reverse().join('/')}`));
        const right = el('div', 'row-wrap');
        right.appendChild(el('span', 'badge badge-amber', pr.result));
        const del = el('button', 'btn btn-xs btn-soft-rose');
        del.type = 'button';
        del.appendChild(el('i', 'fa-solid fa-xmark'));
        del.addEventListener('click', () => {
            delete state.prs[name];
            saveState();
            renderPRList();
            renderWorkout();
        });
        right.appendChild(del);
        item.appendChild(info);
        item.appendChild(right);
        box.appendChild(item);
    });
}

function renderSessionLog() {
    const box = $('session-log-list');
    box.innerHTML = '';
    if (!state.sessionLog.length) {
        box.appendChild(el('p', 'muted', 'Nenhuma sessão registrada ainda. Ao terminar um treino, toque em "Registrar Hoje".'));
        return;
    }
    state.sessionLog.slice(0, 15).forEach(s => {
        const row = el('div', 'list-item');
        const left = el('div');
        left.appendChild(el('strong', 'text-white', `${s.day} • ${s.mode}`));
        left.appendChild(el('div', 'muted font-mono', s.date.split('-').reverse().join('/')));
        const right = el('div', 'row-wrap');
        right.appendChild(el('span', 'badge badge-emerald', `${s.setsDone}/${s.totalSets} séries`));
        if (s.durationMin > 0) right.appendChild(el('span', 'badge badge-sky', `${s.durationMin} min`));
        row.appendChild(left);
        row.appendChild(right);
        box.appendChild(row);
    });
}

function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fithome-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado!', 'fa-download');
}

function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(String(reader.result));
            if (!parsed || typeof parsed !== 'object') throw new Error();
            Object.assign(state, Object.assign({}, state, parsed));
            saveState();
            location.reload();
        } catch (e) {
            showToast('Arquivo JSON inválido.', 'fa-triangle-exclamation');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// =========================================================================
// SINCRONIZAÇÃO NA NUVEM OPCIONAL (SUPABASE REST API — SEM CHAVES FIXAS)
// =========================================================================
function getCloudCfg() {
    try { return JSON.parse(localStorage.getItem(CLOUD_KEY) || '{}'); } catch (e) { return {}; }
}

function loadCloudConfigToUI() {
    const cfg = getCloudCfg();
    if ($('cloud-url')) $('cloud-url').value = cfg.url || '';
    if ($('cloud-key')) $('cloud-key').value = cfg.anonKey || '';
    if ($('cloud-id')) $('cloud-id').value = cfg.syncId || '';
}

function saveCloudConfig() {
    const cfg = {
        url: $('cloud-url').value.trim().replace(/\/+$/, ''),
        anonKey: $('cloud-key').value.trim(),
        syncId: $('cloud-id').value.trim() || 'meu_fithome'
    };
    localStorage.setItem(CLOUD_KEY, JSON.stringify(cfg));
    showToast('Configuração de nuvem salva neste aparelho.', 'fa-cloud');
    return cfg;
}

async function cloudPush() {
    const cfg = saveCloudConfig();
    if (!cfg.url || !cfg.anonKey) {
        showToast('Informe a URL e Anon Key do seu Supabase.', 'fa-circle-info');
        return;
    }
    try {
        const payload = { id: cfg.syncId, data: state, updated_at: new Date().toISOString() };
        const res = await fetch(`${cfg.url}/rest/v1/fithome_sync?on_conflict=id`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                apikey: cfg.anonKey,
                Authorization: `Bearer ${cfg.anonKey}`,
                Prefer: 'resolution=merge-duplicates'
            },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showToast('Dados enviados para a nuvem!', 'fa-cloud-arrow-up');
    } catch (e) {
        showToast('Falha ao enviar para a nuvem. Verifique URL/tabela.', 'fa-triangle-exclamation');
    }
}

async function cloudPull() {
    const cfg = saveCloudConfig();
    if (!cfg.url || !cfg.anonKey) {
        showToast('Informe a URL e Anon Key do seu Supabase.', 'fa-circle-info');
        return;
    }
    try {
        const res = await fetch(`${cfg.url}/rest/v1/fithome_sync?id=eq.${encodeURIComponent(cfg.syncId)}&select=data`, {
            headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();
        if (!rows.length || !rows[0].data) {
            showToast('Nenhum backup encontrado com este Sync ID.', 'fa-circle-info');
            return;
        }
        Object.assign(state, Object.assign({}, state, rows[0].data));
        saveState();
        showToast('Dados baixados! Recarregando...', 'fa-cloud-arrow-down');
        setTimeout(() => location.reload(), 650);
    } catch (e) {
        showToast('Falha ao baixar da nuvem. Verifique URL/tabela.', 'fa-triangle-exclamation');
    }
}

// =========================================================================
// LEMBRETES / NOTIFICAÇÕES LOCAIS
// =========================================================================
function requestNotificationPermission() {
    if (!('Notification' in window)) {
        showToast('Este navegador não suporta notificações.', 'fa-circle-info');
        return;
    }
    Notification.requestPermission().then(perm => {
        showToast(perm === 'granted' ? 'Permissão de notificação concedida!' : 'Permissão negada no navegador.', 'fa-bell');
    });
}

function saveReminders() {
    state.reminders.enabled = $('rem-enabled').checked;
    state.reminders.workoutTime = $('rem-workout-time').value || '18:00';
    state.reminders.mealTime = $('rem-meal-time').value || '12:30';
    state.reminders.waterEveryMin = parseInt($('rem-water-interval').value, 10) || 120;
    saveState();
    closeAllModals();
    showToast(state.reminders.enabled ? 'Lembretes locais ativados!' : 'Lembretes pausados.', 'fa-bell');
}

function fireLocalNotification(title, body) {
    showToast(`${title} — ${body}`, 'fa-bell');
    vibrate([60, 40, 60]);
    try {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body, icon: './icon-192.png' });
        }
    } catch (e) {}
}

function startReminderWatcher() {
    setInterval(() => {
        if (!state.reminders.enabled) return;
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const today = todayISO();
        state.reminders.lastFired = state.reminders.lastFired || {};

        if (hhmm === state.reminders.workoutTime && state.reminders.lastFired.workout !== today) {
            state.reminders.lastFired.workout = today;
            saveState();
            fireLocalNotification('FitHome PRO — Hora do Treino', 'Bora garantir a consistência de hoje!');
        }
        if (hhmm === state.reminders.mealTime && state.reminders.lastFired.meal !== today) {
            state.reminders.lastFired.meal = today;
            saveState();
            fireLocalNotification('FitHome PRO — Refeição', 'Lembrete de bater suas calorias e proteínas.');
        }
        const waterIntervalMs = (state.reminders.waterEveryMin || 120) * 60000;
        const lastWater = Number(state.reminders.lastFired.waterMs || 0);
        if (now.getHours() >= 8 && now.getHours() <= 22 && Date.now() - lastWater >= waterIntervalMs) {
            state.reminders.lastFired.waterMs = Date.now();
            saveState();
            if (lastWater > 0) fireLocalNotification('FitHome PRO — Hidratação', 'Tome um copo de água (+250ml)!');
        }
    }, 30000);
}

// =========================================================================
// PERFIL & METAS
// =========================================================================
function clearAllLocalData() {
    if (!confirm('Apagar TODOS os seus dados salvos neste aparelho (perfil, séries, peso, PRs, água e dispensa)?')) return;
    try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem('fithome_pro_state_v3');
        localStorage.removeItem('fithome_pro_state_v2');
        localStorage.removeItem(CLOUD_KEY);
    } catch (e) {}
    location.reload();
}

function calculateMetrics(notify = false) {
    const rawName = $('input-name').value.trim();
    const rawAge = parseInt($('input-age').value, 10);
    const rawWeight = parseFloat($('input-weight').value);
    const rawHeight = parseInt($('input-height').value, 10);
    const gender = $('input-gender').value === 'female' ? 'female' : 'male';
    const activity = parseFloat($('input-activity').value) || 1.375;
    const surplus = parseInt($('input-surplus').value, 10) || 450;

    const isComplete = !isNaN(rawAge) && !isNaN(rawWeight) && !isNaN(rawHeight) && rawAge >= 12 && rawWeight >= 30 && rawHeight >= 120;

    if (!isComplete) {
        $('res-imc').textContent = '—';
        $('res-imc-status').textContent = 'Preencha seus dados';
        $('res-tmb').textContent = '—';
        $('res-get').textContent = '—';
        $('res-target-cal').textContent = '—';
        $('res-prot-grams').textContent = '—';
        $('res-prot-cal').textContent = 'Informe peso e altura';
        $('bar-prot').style.width = '0%';
        $('res-carb-grams').textContent = '—';
        $('res-carb-cal').textContent = 'Informe peso e altura';
        $('bar-carb').style.width = '0%';
        $('res-fat-grams').textContent = '—';
        $('res-fat-cal').textContent = 'Informe peso e altura';
        $('bar-fat').style.width = '0%';
        $('res-water').textContent = '—';
        $('res-gain').textContent = '—';
        $('quick-status-text').textContent = 'Configure seu perfil';
        $('pantry-heading-cal').textContent = 'sua meta';
        updateShakeCalc(false);
        calculatePantry();
        renderWaterCard();
        if (notify) showToast('Preencha idade, peso e altura para calcular.', 'fa-circle-info');
        return;
    }

    const name = rawName || 'Atleta';
    const age = Math.min(90, rawAge);
    const weight = Math.min(250, rawWeight);
    const height = Math.min(230, rawHeight);

    const imcNum = weight / ((height / 100) ** 2);
    let imcStatus = 'Faixa Saudável';
    if (imcNum < 18.5) imcStatus = 'Abaixo do Peso';
    else if (imcNum >= 25 && imcNum < 30) imcStatus = 'Sobrepeso';
    else if (imcNum >= 30) imcStatus = 'Obesidade';

    const tmb = Math.round((10 * weight) + (6.25 * height) - (5 * age) + (gender === 'male' ? 5 : -161));
    const get = Math.round(tmb * activity);
    const targetCal = get + surplus;

    const protGrams = Math.round(weight * 2.0);
    const protCal = protGrams * 4;
    const fatGrams = Math.round(weight * 1.3);
    const fatCal = fatGrams * 9;
    const carbCal = Math.max(0, targetCal - (protCal + fatCal));
    const carbGrams = Math.round(carbCal / 4);

    const protPct = targetCal ? Math.round((protCal / targetCal) * 100) : 0;
    const fatPct = targetCal ? Math.round((fatCal / targetCal) * 100) : 0;
    const carbPct = Math.max(0, 100 - protPct - fatPct);
    const targetWaterMl = Math.round(weight * 40 / 50) * 50;

    state.profile = { name: rawName, age, gender, weight, height, activity, surplus, targetCalories: targetCal, targetProtein: protGrams, targetWaterMl, configured: true };

    $('res-imc').textContent = imcNum.toFixed(1);
    $('res-imc-status').textContent = imcStatus;
    $('res-tmb').textContent = tmb;
    $('res-get').textContent = get;
    $('res-target-cal').textContent = targetCal;
    $('res-prot-grams').textContent = `${protGrams}g`;
    $('res-prot-cal').textContent = `${protCal} kcal (${protPct}%)`;
    $('bar-prot').style.width = `${protPct}%`;
    $('res-carb-grams').textContent = `${carbGrams}g`;
    $('res-carb-cal').textContent = `${carbCal} kcal (${carbPct}%)`;
    $('bar-carb').style.width = `${carbPct}%`;
    $('res-fat-grams').textContent = `${fatGrams}g`;
    $('res-fat-cal').textContent = `${fatCal} kcal (${fatPct}%)`;
    $('bar-fat').style.width = `${fatPct}%`;
    $('res-water').textContent = `${(targetWaterMl / 1000).toFixed(1)} L/dia`;
    $('res-gain').textContent = `+${((surplus * 30) / 7700).toFixed(1)} kg/mês`;
    $('quick-status-text').textContent = `${name} • ${weight.toFixed(1).replace('.0', '')}kg • ${targetCal} kcal`;
    $('pantry-heading-cal').textContent = `${targetCal} kcal`;

    updateShakeCalc(false);
    calculatePantry();
    renderWaterCard();
    saveState();
    if (notify) showToast('Perfil e metas salvos neste aparelho!', 'fa-check');
}

// =========================================================================
// GUIA DIDÁTICO
// =========================================================================
function renderAnatomyCards() {
    const grid = $('anatomy-grid');
    if (!grid) return;
    grid.innerHTML = '';
    ANATOMY_CARDS.forEach(c => {
        const card = el('div', 'glass-card glass-card-hover stack');
        const head = el('div', 'row-wrap');
        head.style.borderBottom = '1px solid rgba(255,255,255,0.07)';
        head.style.paddingBottom = '0.7rem';
        const ib = el('div', `icon-box ${c.color}`);
        ib.appendChild(el('i', `fa-solid ${c.icon}`));
        const tw = el('div');
        tw.appendChild(el('h3', 'section-title', c.title));
        tw.appendChild(el('span', 'muted', c.sub));
        head.appendChild(ib);
        head.appendChild(tw);
        card.appendChild(head);
        card.appendChild(el('p', 'lead', c.text));
        grid.appendChild(card);
    });
}

// =========================================================================
// TIGELA HIPERCALÓRICA & PRESETS
// =========================================================================
function applyBowlPreset(key) {
    const p = BOWL_PRESETS[key];
    if (!p) return;
    ['leitepo', 'aveia', 'banana', 'neston', 'nescau', 'condensado'].forEach(k => {
        state.bowl[k] = p[k];
        $(`range-${k}`).value = p[k];
    });
    updateShakeCalc(true);
    showToast(`Preset aplicado: ${p.label}`, 'fa-bowl-food');
}

function getBowlTotals() {
    const { leitepo, aveia, banana, neston, nescau = 0, condensado = 0 } = state.bowl;
    return {
        cal: Math.round((leitepo / 100) * 500 + (aveia / 100) * 380 + banana * 90 + (neston / 100) * 370 + (nescau / 100) * 390 + (condensado / 100) * 320),
        prot: Math.round((leitepo / 100) * 35 + (aveia / 100) * 14 + banana * 1.1 + (neston / 100) * 9 + (nescau / 100) * 4 + (condensado / 100) * 7.5),
        carb: Math.round((leitepo / 100) * 50 + (aveia / 100) * 60 + banana * 23 + (neston / 100) * 78 + (nescau / 100) * 85 + (condensado / 100) * 55),
        fat: Math.round((leitepo / 100) * 26 + (aveia / 100) * 7 + (neston / 100) * 2 + (nescau / 100) * 3 + (condensado / 100) * 8)
    };
}

function updateShakeCalc(persist = true) {
    state.bowl.leitepo = parseInt($('range-leitepo').value, 10) || 0;
    state.bowl.aveia = parseInt($('range-aveia').value, 10) || 0;
    state.bowl.banana = parseInt($('range-banana').value, 10) || 0;
    state.bowl.neston = parseInt($('range-neston').value, 10) || 0;
    state.bowl.nescau = parseInt($('range-nescau').value, 10) || 0;
    state.bowl.condensado = parseInt($('range-condensado').value, 10) || 0;

    $('val-leitepo').textContent = `${state.bowl.leitepo} g (${state.bowl.leitepo / 10} colh.)`;
    $('val-aveia').textContent = `${state.bowl.aveia} g`;
    $('val-banana').textContent = `${state.bowl.banana} un`;
    $('val-neston').textContent = `${state.bowl.neston} g`;
    $('val-nescau').textContent = `${state.bowl.nescau} g (${state.bowl.nescau / 10} colh.)`;
    $('val-condensado').textContent = `${state.bowl.condensado} g (${Math.round(state.bowl.condensado / 15)} colh.)`;

    const t = getBowlTotals();
    $('shake-calories').textContent = `${t.cal} kcal`;
    $('shake-prot').textContent = `${t.prot}g`;
    $('shake-carb').textContent = `${t.carb}g`;
    $('shake-fat').textContent = `${t.fat}g`;
    const pct = state.profile.targetCalories ? Math.round((t.cal / state.profile.targetCalories) * 100) : 0;
    $('shake-meta-share').textContent = `≈ ${pct}% da sua meta diária (${state.profile.targetCalories} kcal)`;

    if (state.bowl.includeInPantry) calculatePantry();
    if (persist) saveState();
}

function toggleIncludeBowl() {
    state.bowl.includeInPantry = $('include-bowl-checkbox').checked;
    saveState();
    calculatePantry();
    showToast(state.bowl.includeInPantry ? 'Tigela somada na Dispensa!' : 'Tigela removida da Dispensa.', 'fa-bowl-food');
}

// =========================================================================
// DISPENSA (10 ITENS), PRESETS & ÁGUA DIÁRIA
// =========================================================================
function renderPantryGrid() {
    const grid = $('pantry-items-grid');
    grid.innerHTML = '';
    PANTRY_CATALOG.forEach(item => {
        const card = el('div', 'pantry-card');
        const left = el('div', 'row-wrap');
        left.style.flexWrap = 'nowrap';
        left.appendChild(el('span', '', item.icon)).style.fontSize = '1.4rem';
        const info = el('div');
        info.appendChild(el('strong', 'text-white', item.name)).style.fontSize = '0.82rem';
        info.appendChild(el('div', 'muted font-mono', item.unit)).style.fontSize = '0.68rem';
        left.appendChild(info);

        const right = el('div', 'row-wrap');
        right.style.flexWrap = 'nowrap';
        const minus = el('button', 'qty-btn', '-');
        minus.type = 'button';
        minus.addEventListener('click', () => changePantryQty(item.key, -1));
        const val = el('span', 'font-mono text-emerald tabular', String(state.pantry[item.key] ?? 0));
        val.id = `pantry-qty-${item.key}`;
        val.style.minWidth = '1.4rem';
        val.style.textAlign = 'center';
        const plus = el('button', 'qty-btn', '+');
        plus.type = 'button';
        plus.addEventListener('click', () => changePantryQty(item.key, 1));
        right.appendChild(minus);
        right.appendChild(val);
        right.appendChild(plus);

        card.appendChild(left);
        card.appendChild(right);
        grid.appendChild(card);
    });
}

function applyPantryPreset(key) {
    const p = PANTRY_PRESETS[key];
    if (!p) return;
    PANTRY_CATALOG.forEach(item => {
        state.pantry[item.key] = p[item.key] ?? 0;
        const elq = $(`pantry-qty-${item.key}`);
        if (elq) elq.textContent = String(state.pantry[item.key]);
    });
    saveState();
    calculatePantry();
    showToast('Preset da dispensa aplicado!', 'fa-basket-shopping');
}

function changePantryQty(key, delta) {
    state.pantry[key] = Math.max(0, (state.pantry[key] || 0) + delta);
    const q = $(`pantry-qty-${key}`);
    if (q) q.textContent = String(state.pantry[key]);
    saveState();
    calculatePantry();
}

function resetPantry() {
    PANTRY_CATALOG.forEach(item => {
        state.pantry[item.key] = 0;
        const q = $(`pantry-qty-${item.key}`);
        if (q) q.textContent = '0';
    });
    saveState();
    calculatePantry();
    showToast('Dispensa zerada.', 'fa-rotate-left');
}

function calculatePantry() {
    let totalProt = 0, totalCal = 0;
    PANTRY_CATALOG.forEach(item => {
        const qty = state.pantry[item.key] || 0;
        totalProt += item.prot * qty;
        totalCal += item.cal * qty;
    });
    if (state.bowl.includeInPantry) {
        const b = getBowlTotals();
        totalProt += b.prot;
        totalCal += b.cal;
        $('pantry-bowl-badge').classList.remove('hidden');
    } else {
        $('pantry-bowl-badge').classList.add('hidden');
    }

    const tP = state.profile.targetProtein || 100;
    const tC = state.profile.targetCalories || 2000;
    $('pantry-total-prot').textContent = `${Math.round(totalProt)}g`;
    $('pantry-total-cal').textContent = `${Math.round(totalCal)} kcal`;
    $('pantry-prot-progress-label').textContent = `${Math.round(totalProt)} / ${tP}g`;
    $('pantry-cal-progress-label').textContent = `${Math.round(totalCal)} / ${tC} kcal`;
    $('pantry-prot-bar').style.width = `${Math.min(100, Math.round((totalProt / tP) * 100))}%`;
    $('pantry-cal-bar').style.width = `${Math.min(100, Math.round((totalCal / tC) * 100))}%`;

    const mC = Math.max(0, Math.round(tC - totalCal));
    const mP = Math.max(0, Math.round(tP - totalProt));
    $('pantry-tip-text').textContent = (mC === 0 && mP === 0)
        ? 'Meta de calorias e proteínas batida!'
        : mP === 0
            ? `Proteína batida! Faltam cerca de ${mC} kcal.`
            : `Faltam ${mP}g de proteína e ${mC} kcal para bater sua meta.`;
}

// Água diária interativa
function addWater(deltaMl) {
    const k = todayISO();
    const cur = state.waterLog[k] || 0;
    state.waterLog[k] = Math.max(0, cur + deltaMl);
    saveState();
    renderWaterCard();
    if (deltaMl > 0 && state.waterLog[k] >= (state.profile.targetWaterMl || 2000) && cur < (state.profile.targetWaterMl || 2000)) {
        vibrate([40, 40, 90]);
        showToast('Meta diária de água batida!', 'fa-droplet');
    }
}

function resetWaterToday() {
    state.waterLog[todayISO()] = 0;
    saveState();
    renderWaterCard();
}

function renderWaterCard() {
    const target = state.profile.targetWaterMl || 2000;
    const cur = state.waterLog[todayISO()] || 0;
    const pct = Math.min(100, Math.round((cur / target) * 100));
    if ($('water-value')) $('water-value').textContent = `${(cur / 1000).toFixed(2)} L / ${(target / 1000).toFixed(1)} L`;
    if ($('water-pct')) $('water-pct').textContent = `${pct}%`;
    if ($('water-bar')) $('water-bar').style.width = `${pct}%`;
}

// =========================================================================
// METRÔNOMO CONFIGURÁVEL, ISOMETRIA & STICKY REST BAR
// =========================================================================
function selectCadencePreset(key, persist = true) {
    if (!CADENCE_PRESETS[key]) key = '3-1-1';
    state.cadencePreset = key;
    document.querySelectorAll('[data-cad-preset]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cadPreset === key);
    });
    const desc = $('cadence-preset-desc');
    if (desc) desc.textContent = CADENCE_PRESETS[key].desc;
    if (cadenceInterval) startCadence();
    if (persist) saveState();
}

function startCadence() {
    stopCadence();
    const p = CADENCE_PRESETS[state.cadencePreset] || CADENCE_PRESETS['3-1-1'];
    const total = p.down + p.pause + p.up;
    let step = 0, reps = 0;
    const ring = $('cadence-ring');
    const txt = $('cadence-status-text');
    const repEl = $('cadence-rep-count');
    const circ = 490;

    const tick = () => {
        step++;
        const pos = ((step - 1) % total) + 1;
        if (pos <= p.down) {
            txt.textContent = `DESCE ${pos}s`;
            txt.className = 'font-display text-amber';
            ring.setAttribute('stroke', '#f59e0b');
            ring.style.strokeDashoffset = String(circ * (1 - pos / total));
            playBeep(350, 'sine', 0.08);
            if (pos === 1) vibrate(20);
        } else if (pos <= p.down + p.pause) {
            txt.textContent = `PAUSA ${pos - p.down}s`;
            txt.className = 'font-display text-rose';
            ring.setAttribute('stroke', '#f43f5e');
            ring.style.strokeDashoffset = String(circ * (1 - pos / total));
            playBeep(460, 'sine', 0.1);
            if (pos === p.down + 1) vibrate(35);
        } else {
            reps++;
            txt.textContent = 'SOBE!';
            txt.className = 'font-display text-emerald';
            ring.setAttribute('stroke', '#10b981');
            ring.style.strokeDashoffset = '0';
            repEl.textContent = `${reps} ${reps === 1 ? 'rep' : 'reps'}`;
            playBeep(660, 'triangle', 0.15);
            vibrate(50);
        }
    };
    tick();
    cadenceInterval = setInterval(tick, 1000);
}

function stopCadence() {
    if (cadenceInterval) { clearInterval(cadenceInterval); cadenceInterval = null; }
    const txt = $('cadence-status-text');
    const ring = $('cadence-ring');
    const repEl = $('cadence-rep-count');
    if (txt) { txt.textContent = 'PRONTO'; txt.className = 'font-display text-white'; }
    if (ring) { ring.setAttribute('stroke', '#10b981'); ring.style.strokeDashoffset = '490'; }
    if (repEl) repEl.textContent = '0 reps';
}

// Timer de Isometria (30s / 45s / 60s)
let isoLeft = 45;
function startIsoTimer(seconds) {
    stopIsoTimer();
    isoLeft = seconds;
    const total = seconds;
    const disp = $('iso-display');
    const bar = $('iso-bar');
    const update = () => {
        disp.textContent = `${isoLeft}s`;
        bar.style.width = `${Math.max(0, Math.round((isoLeft / total) * 100))}%`;
    };
    update();
    playBeep(520, 'sine', 0.12);
    isoTimerInterval = setInterval(() => {
        if (isoLeft > 0) {
            isoLeft--;
            update();
        } else {
            clearInterval(isoTimerInterval);
            isoTimerInterval = null;
            disp.textContent = 'FIM!';
            playBeep(880, 'square', 0.35);
            vibrate([80, 60, 120]);
            showToast(`Isometria de ${total}s concluída!`, 'fa-fire');
        }
    }, 1000);
}

function stopIsoTimer() {
    if (isoTimerInterval) { clearInterval(isoTimerInterval); isoTimerInterval = null; }
    if ($('iso-display')) $('iso-display').textContent = '—';
    if ($('iso-bar')) $('iso-bar').style.width = '0%';
}

// Rest Timer + Sticky Floating Bar
function formatTime(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

let stickyCollapsed = false;

function toggleStickyCollapse() {
    stickyCollapsed = !stickyCollapsed;
    const bar = $('sticky-rest-bar');
    const btn = $('sticky-collapse-btn');
    if (bar) bar.classList.toggle('is-collapsed', stickyCollapsed);
    if (btn) {
        btn.innerHTML = stickyCollapsed ? '<i class="fa-solid fa-chevron-up"></i>' : '<i class="fa-solid fa-chevron-down"></i>';
        btn.title = stickyCollapsed ? 'Expandir timer' : 'Minimizar';
    }
}

function updateTimerDisplay(finished = false) {
    const isRunning = Boolean(restTimerInterval);
    const label = finished ? 'FIM!' : formatTime(restTime);
    const pct = restDuration > 0 ? Math.max(0, Math.round((restTime / restDuration) * 100)) : 0;

    if ($('timer-display')) $('timer-display').textContent = label;
    if ($('quick-rest-display')) $('quick-rest-display').textContent = label;
    if ($('sticky-rest-time')) $('sticky-rest-time').textContent = label;
    if ($('sticky-rest-label')) {
        $('sticky-rest-label').textContent = finished ? 'Concluído!' : isRunning ? 'Descansando' : 'Descanso Rápido';
    }
    if ($('rest-progress-bar')) $('rest-progress-bar').style.width = `${pct}%`;
    if ($('sticky-rest-bar-fill')) $('sticky-rest-bar-fill').style.width = `${pct}%`;

    const iconHtml = isRunning ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
    if ($('quick-rest-toggle')) $('quick-rest-toggle').innerHTML = iconHtml;
    if ($('sticky-rest-toggle')) $('sticky-rest-toggle').innerHTML = iconHtml;

    // Na aba Treinos, a barra flutuante acompanha SEMPRE a rolagem da tela!
    // Nas outras abas, aparece só enquanto o timer está rodando ou acabou de finalizar.
    const bar = $('sticky-rest-bar');
    if (bar) {
        const shouldShow = state.activeTab === 'workout' || isRunning || finished;
        bar.classList.toggle('hidden', !shouldShow);
        bar.classList.toggle('is-running', isRunning);
        bar.classList.toggle('is-finished', finished);
        bar.classList.toggle('is-collapsed', stickyCollapsed && !finished);
    }
    // Quando parado mostra presets rápidos (45/60/90s); quando rodando mostra +15s
    if ($('sticky-presets')) $('sticky-presets').classList.toggle('hidden', isRunning);
    if ($('sticky-add15-btn')) $('sticky-add15-btn').classList.toggle('hidden', !isRunning);
}

function setRestTimer(s) {
    if (restTimerInterval) { clearInterval(restTimerInterval); restTimerInterval = null; }
    restJustFinished = false;
    restDuration = s;
    restTime = s;
    updateTimerDisplay(false);
}

function quickSetRest(s) { setRestTimer(s); startRestTimer(); }

function addRestSeconds(sec) {
    restJustFinished = false;
    restTime += sec;
    if (restTime > restDuration) restDuration = restTime;
    updateTimerDisplay(false);
}

function toggleRestTimer() {
    if (restTimerInterval) {
        clearInterval(restTimerInterval);
        restTimerInterval = null;
        updateTimerDisplay(false);
    } else {
        restJustFinished = false;
        if (restTime <= 0) restTime = restDuration;
        startRestTimer();
    }
}

function startRestTimer() {
    if (restTimerInterval) clearInterval(restTimerInterval);
    restJustFinished = false;
    if (restTime <= 0) restTime = restDuration;
    restTimerInterval = setInterval(() => {
        if (restTime > 0) {
            restTime--;
            updateTimerDisplay(false);
        } else {
            clearInterval(restTimerInterval);
            restTimerInterval = null;
            restJustFinished = true;
            playBeep(880, 'square', 0.35);
            vibrate([90, 50, 90, 50, 140]);
            updateTimerDisplay(true);
            showToast('Descanso finalizado! Bora para a próxima série.', 'fa-bell');
        }
    }, 1000);
    updateTimerDisplay(false);
}

function skipRestTimer() {
    if (restTimerInterval) { clearInterval(restTimerInterval); restTimerInterval = null; }
    restJustFinished = false;
    restTime = restDuration;
    updateTimerDisplay(false);
}

function resetRestTimer() { skipRestTimer(); }
