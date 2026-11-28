'use strict';

/* =========================================================================
   PORTWATCH HUB — comportamento
   ========================================================================= */

const IS_DESKTOP = Boolean(window.portwatch && window.portwatch.isDesktop);
const LS_KEY = 'portwatch-hub.config';
const SITE_URL = 'https://portwatch-vi.xyz/';
const TRACKER_GITHUB = 'https://github.com/4lwayz/portwatch-vi';
const RELEASES_URL = 'https://github.com/nicogarciasci/portwatch-hub/releases/latest';

// Fontes de runtime curadas pelo hub. Nao sao forks do tracker: sao
// snapshots publicos de codigo que rodam o GTA VI e ficam disponiveis
// para qualquer usuario, sem depender da API de forks do GitHub.
const RUNTIME_FORKS = [
  {
    repo: 'Ancient-Souzou/Whiplash-Contribution',
    label: 'Whiplash/Contribution',
    folder: 'Whiplash-Contribution',
    branch: 'main',
    owner: 'Ancient-Souzou',
    pushedAt: '2026-11-28T20:03:03Z',
    description: 'Community AMD-focused VIctory source snapshot. Not an official Whiplash release.',
  },
];

const DEFAULTS = {
  language: null,
  theme: 'vice',
  downloadsDir: '',
  refreshMinutes: 5,
  githubToken: '',
  uiSounds: true,
  radioOn: true,
  radioStation: 'neon',
  musicVolume: 55,
  startFullscreen: false,
  reduceMotion: false,
  gameExe: '',
  runtimeFork: '',
  runtimeSources: {},
  forkInstalls: {},
  dexnomSource: '',
  dexnomRuntime: '',
  dexnomInstallDir: '',
  dexnomRayTracing: false,
  launchProfile: 'series-x',
  launchResolution: '',
  launchVram: 'auto',
  launchSafe: false,
  forkBuildProfile: 'release',
  autoUpdateCheck: true,
  autoUpdateDownload: false,
};

const VIEW_META = {
  play: { kickerKey: 'view.play.kicker', titleKey: 'view.play.title', footer: false },
  race: { kickerKey: 'view.race.kicker', titleKey: 'view.race.title', footer: false },
  downloads: { kickerKey: 'view.downloads.kicker', titleKey: 'view.downloads.title', footer: false },
  hardware: { kickerKey: 'view.hardware.kicker', titleKey: 'view.hardware.title', footer: false },
  saves: { kickerKey: 'view.saves.kicker', titleKey: 'view.saves.title', footer: false },
  settings: { kickerKey: 'view.settings.kicker', titleKey: 'view.settings.title', footer: true },
  about: { kickerKey: 'view.about.kicker', titleKey: 'view.about.title', footer: false },
};

const state = {
  config: { ...DEFAULTS },
  defaults: { ...DEFAULTS },
  appVersion: '2.7.5',
  site: SITE_URL,
  trackerRepo: TRACKER_GITHUB,
  tracker: null,
  trackerMeta: null,
  trackerLoading: false,
  trackerError: null,
  forks: [],
  forksMeta: null,
  forksLoading: false,
  forksError: null,
  downloads: { dir: '', items: [] },
  downloading: new Map(),
  picking: new Set(),
  dexnom: {
    status: null,
    loading: false,
    settingUp: false,
    launchBusy: false,
    msvcInstalling: false,
    msvcLogStarted: false,
    msvcStage: '',
    log: [],
  },
  saves: {
    status: null,
    loading: false,
    busy: false,
  },
  update: {
    current: '2.7.5',
    latest: '',
    available: false,
    checkedAt: null,
    releaseUrl: RELEASES_URL,
    notes: '',
    publishedAt: null,
    assets: { update: null, portable: null },
    ready: null,
    checking: false,
    downloading: false,
    applying: false,
    progress: null,
    error: null,
    packaged: false,
  },
  dlQuery: '',
  filter: 'all',
  sort: 'score',
  hw: {
    data: null,
    loading: false,
    error: null,
    manual: false,
    target: 'low',
    selection: { gpu: null, cpu: null, ram: null, storage: null },
  },
};

let draft = null;
let activeView = null;
let lastFocus = null;
let refreshTimer = null;
let tickTimer = null;
let updateTimer = null;
let updateBootTimer = null;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pad = (n) => String(n).padStart(2, '0');

/* =========================================================================
   UTILITÁRIOS
   ========================================================================= */

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => {
    if (char === '&') return '&amp;';
    if (char === '<') return '&lt;';
    if (char === '>') return '&gt;';
    if (char === '"') return '&quot;';
    return '&#39;';
  });
}

function fmtBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value.toLocaleString(currentLocale(), { maximumFractionDigits: 1 })} ${units[i]}`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const month = monthShort(d.getMonth());
  const day = pad(d.getDate());
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return currentLanguage() === 'en' ? `${month} ${day} · ${time}` : `${day} ${month} · ${time}`;
}

function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatScore(value) {
  const number = Math.round((Number(value) || 0) * 10) / 10;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function safeFolder(value) {
  return (
    String(value || '')
      .replace(/[^\w.-]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 80) || 'repo'
  );
}

function toast(message, tone = 'ok', ttl = 3400) {
  const wrap = $('#toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast' + (tone === 'warn' ? ' warn' : tone === 'bad' ? ' bad' : '');
  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(dot, text);
  wrap.appendChild(el);
  while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
  window.setTimeout(() => {
    el.classList.add('is-out');
    window.setTimeout(() => el.remove(), 320);
  }, ttl);
}

function saveLocal(config) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(config));
  } catch {
    /* preview sem storage */
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function persist(patch) {
  Object.assign(state.config, patch);
  if (IS_DESKTOP) {
    state.config = await window.portwatch.saveConfig(patch);
  } else {
    saveLocal(state.config);
  }
  return state.config;
}

/* =========================================================================
   TEMA VISUAL
   ========================================================================= */

function normalizeTheme(value) {
  return value === 'losSantos' ? 'losSantos' : 'vice';
}

function currentTheme() {
  return normalizeTheme(state.config.theme);
}

function syncThemePicker(theme) {
  const value = normalizeTheme(theme);
  $$('[data-theme-choice]').forEach((btn) => {
    const active = btn.dataset.themeChoice === value;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function stationDisplay(station) {
  if (currentTheme() === 'losSantos' && station.ls) {
    return { name: station.ls.name, tagline: station.ls.tagline };
  }
  return { name: station.name, tagline: station.tagline };
}

function refreshStationLabels() {
  $$('#radioStations .station').forEach((row) => {
    const station = radioStationById(row.dataset.station);
    const display = stationDisplay(station);
    const freq = row.querySelector('.station-freq');
    const name = row.querySelector('.station-txt b');
    const tag = row.querySelector('.station-txt small');
    if (freq) freq.textContent = station.frequency;
    if (name) name.textContent = display.name;
    if (tag) tag.textContent = display.tagline;
  });
}

function applyTheme(theme) {
  const value = normalizeTheme(theme);
  document.body.dataset.theme = value;
  syncThemePicker(value);
  if ($('#radioStations') && $('#radioStations').children.length) {
    refreshStationLabels();
    updateRadioUI();
  }
}

async function setTheme(theme) {
  const value = normalizeTheme(theme);
  const changed = currentTheme() !== value;

  state.config.theme = value;
  if (draft) draft.theme = value;
  applyTheme(value);

  if (!changed) return;

  try {
    state.config = await persist({ theme: value });
  } catch {
    toast(t('toast.saveError'), 'bad');
  }

  blip({ freq: 720, slide: 1.25, dur: 0.06, gain: 0.012, type: 'triangle' });
}

/* =========================================================================
   MODELO DE PONTUAÇÃO DO PORTWATCH
   ========================================================================= */

const MILESTONES = [
  { key: 'groundwork', at: 0 },
  { key: 'loads', at: 10 },
  { key: 'boots', at: 20 },
  { key: 'menu', at: 30 },
  { key: 'world', at: 40 },
  { key: 'playable', at: 50 },
  { key: 'complete', at: 100 },
];

const TRACKS = [
  { key: 'story', weight: 0.35 },
  { key: 'render', weight: 0.25 },
  { key: 'perf', weight: 0.2 },
  { key: 'stability', weight: 0.2 },
];

const GROUNDWORK = [
  { key: 'loader', weight: 0.2 },
  { key: 'shaders', weight: 0.28 },
  { key: 'graphics', weight: 0.32 },
  { key: 'proven', weight: 0.2 },
];

const STABILITY = {
  unknown: 0,
  constant: 0,
  often: 0.25,
  sometimes: 0.55,
  rarely: 0.8,
  stable: 1,
};

const LADDER = ['loads', 'boots', 'menu', 'world', 'playable'];
const TICK = Object.fromEntries(MILESTONES.map((m) => [m.key, m.at]));

function clamp01(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : 0;
}

function ladderValue(value) {
  if (value === true) return 1;
  if (value === false || value == null) return 0;
  return clamp01(value);
}

function groundworkFraction(gw) {
  return GROUNDWORK.reduce((sum, item) => sum + item.weight * clamp01(gw && gw[item.key]), 0);
}

function trackValues(gta = {}) {
  return {
    story: clamp01(gta.story),
    render: clamp01(gta.render),
    perf: clamp01((Number(gta.fps) || 0) / 30),
    stability:
      typeof gta.stability === 'number'
        ? clamp01(gta.stability)
        : STABILITY[gta.stability] || STABILITY.unknown,
  };
}

function scoreEffort(effort) {
  const gw = groundworkFraction(effort.groundwork);
  const gta = effort.gta || {};
  let score = TICK.loads * gw;
  let reached = 'groundwork';
  let prevTick = score;

  for (const key of LADDER) {
    const value = ladderValue(gta[key]);
    if (value >= 1) {
      score = TICK[key];
      prevTick = score;
      reached = key;
      continue;
    }
    if (value > 0) score = Math.max(score, prevTick + value * (TICK[key] - prevTick));
    break;
  }

  const tracks = trackValues(gta);
  const quality = TRACKS.reduce((sum, track) => sum + track.weight * tracks[track.key], 0);
  if (reached === 'playable') {
    score = TICK.playable + quality * (TICK.complete - TICK.playable);
    if (quality >= 1) reached = 'complete';
  }

  if (Number.isFinite(effort.manualScore)) {
    score = Math.min(100, Math.max(0, effort.manualScore));
  }

  return {
    score: Math.round(score * 10) / 10,
    groundwork: gw,
    reached,
    tracks,
    playable: reached === 'playable' || reached === 'complete',
  };
}

function isPrivateBuild(effort) {
  return !(typeof effort.repo === 'string' && effort.repo.includes('/'));
}

function overall(efforts) {
  const scored = (efforts || [])
    .filter((effort) => !effort.nuked)
    .map((effort) => ({ effort, ...scoreEffort(effort) }))
    .sort((a, b) => b.score - a.score || (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));

  const top = scored.slice(0, 3);
  const leader = scored[0] || null;
  const furthestIndex = scored.reduce((best, item) => {
    const index = MILESTONES.findIndex((m) => m.key === item.reached);
    return index > best ? index : best;
  }, 0);

  return {
    leader,
    score: leader ? leader.score : 0,
    top3: top.length
      ? Math.round((top.reduce((sum, item) => sum + item.score, 0) / top.length) * 10) / 10
      : 0,
    furthest: MILESTONES[furthestIndex],
    ranked: scored,
  };
}

function stageLabel(reached) {
  return t(`race.stage.${reached || 'groundwork'}`);
}

function basedOnNames(effort) {
  const ids = Array.isArray(effort.basedOn) ? effort.basedOn : [];
  if (!ids.length || !state.tracker) return '';
  return ids
    .map((id) => {
      const target = state.tracker.efforts.find((item) => item.id === id);
      return target ? target.name : id;
    })
    .join(', ');
}

/* =========================================================================
   ESTADO / CONFIGURAÇÃO
   ========================================================================= */

async function loadState() {
  if (IS_DESKTOP) {
    try {
      const snap = await window.portwatch.getState();
      state.config = { ...DEFAULTS, ...(snap.defaults || {}), ...(snap.config || {}) };
      state.defaults = { ...DEFAULTS, ...(snap.defaults || {}) };
      state.appVersion = snap.appVersion || state.appVersion;
      state.site = snap.site || SITE_URL;
      state.trackerRepo = snap.tracker || TRACKER_GITHUB;
      state.downloads.dir = snap.downloadsDir || state.config.downloadsDir || '';
      if (snap.update) state.update = { ...state.update, ...snap.update };
      state.update.current = state.appVersion;
    } catch {
      toast(t('toast.state'), 'bad');
    }
  } else {
    const saved = loadLocal();
    state.config = { ...DEFAULTS, ...(saved || {}) };
    state.defaults = { ...DEFAULTS };
    state.downloads.dir = state.config.downloadsDir || '';
  }
}

function syncControlsFrom(source) {
  $$('[data-bind]').forEach((el) => {
    const key = el.dataset.bind;
    let value = source[key];
    if (key === 'language' && !value) value = currentLanguage();
    if (el.type === 'checkbox') el.checked = Boolean(value);
    else el.value = value == null ? '' : value;
    if (el.type === 'range') updateSlider(el);
  });
  syncThemePicker(source.theme);
}

function updateSlider(el) {
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const value = Number(el.value || 0);
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  el.style.setProperty('--fill', pct.toFixed(1));
}

function applyStateToUI() {
  const source = draft || state.config;
  const theme = draft ? draft.theme : state.config.theme;
  const reduce = draft ? draft.reduceMotion : state.config.reduceMotion;

  document.body.classList.toggle('reduce-motion', Boolean(reduce));
  if (reduce) {
    const scene = $('#scene');
    if (scene) {
      scene.style.setProperty('--mx', '0');
      scene.style.setProperty('--my', '0');
    }
  }
  applyTheme(theme);
  syncControlsFrom(source);

  const version = `v${state.appVersion}`;
  const versionTag = $('#versionTag');
  if (versionTag) versionTag.textContent = version;
  const aboutVersion = $('#aboutVersion');
  if (aboutVersion) aboutVersion.textContent = version;

  const dlDir = state.config.downloadsDir || state.downloads.dir || '—';
  const dlDirEl = $('#dlDir');
  if (dlDirEl) dlDirEl.textContent = dlDir;
  const settingsDlDir = $('#settingsDlDir');
  if (settingsDlDir) settingsDlDir.textContent = dlDir;
  const aboutDownloads = $('#aboutDownloads');
  if (aboutDownloads) aboutDownloads.textContent = dlDir;

  const aboutLang = $('#aboutLang');
  if (aboutLang) aboutLang.textContent = languageLabel(state.config.language || currentLanguage());
  const aboutRefresh = $('#aboutRefresh');
  if (aboutRefresh) aboutRefresh.textContent = `${state.config.refreshMinutes || 5} min`;

  renderHome();
  renderAbout();
  updateRadioUI();
  applyMusicVolume();
  renderHardware();
}

async function refreshState() {
  if (!IS_DESKTOP) {
    applyStateToUI();
    return;
  }
  try {
    const snap = await window.portwatch.getState();
    state.config = { ...DEFAULTS, ...(snap.defaults || {}), ...(snap.config || {}) };
    state.defaults = { ...DEFAULTS, ...(snap.defaults || {}) };
    state.appVersion = snap.appVersion || state.appVersion;
    state.site = snap.site || SITE_URL;
    state.trackerRepo = snap.tracker || TRACKER_GITHUB;
    state.downloads.dir = snap.downloadsDir || state.config.downloadsDir || '';
    if (snap.update) state.update = { ...state.update, ...snap.update };
    state.update.current = state.appVersion;
  } catch {
    /* mantém o estado atual */
  }
  applyStateToUI();
}

/* =========================================================================
   DADOS: TRACKER E FORKS
   ========================================================================= */

async function fetchRace(force = false) {
  if (state.trackerLoading) return;
  state.trackerLoading = true;
  renderHome();
  renderRace();

  try {
    let result;
    if (IS_DESKTOP) {
      result = await window.portwatch.race(force);
    } else {
      const res = await fetch(`/api/tracker${force ? '?force=1' : ''}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      result = { ok: true, data, updated: data.updated || null, fetchedAt: Date.now() };
    }

    if (!result || !result.ok || !result.data) {
      throw new Error((result && result.error) || 'tracker');
    }

    state.tracker = result.data;
    state.trackerMeta = {
      updated: result.updated || result.data.updated || null,
      cached: Boolean(result.cached),
      stale: Boolean(result.stale),
      fetchedAt: result.fetchedAt || Date.now(),
      error: result.error || null,
    };
    state.trackerError = null;
  } catch (err) {
    state.trackerError = String(err && err.message ? err.message : err);
  } finally {
    state.trackerLoading = false;
  }

  renderAllData();
}

async function fetchForks(force = false) {
  if (state.forksLoading) return;
  state.forksLoading = true;
  renderDownloads();

  try {
    let result;
    if (IS_DESKTOP) {
      result = await window.portwatch.forks(force);
    } else {
      const res = await fetch(`/api/forks${force ? '?force=1' : ''}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      result = { ok: true, forks: data.forks || data, fetchedAt: Date.now() };
    }

    if (!result || !result.ok) throw new Error((result && result.error) || 'forks');

    state.forks = Array.isArray(result.forks) ? result.forks : [];
    state.forksMeta = {
      fetchedAt: result.fetchedAt || Date.now(),
      cached: Boolean(result.cached),
      stale: Boolean(result.stale),
      error: result.error || null,
    };
    state.forksError = null;
  } catch (err) {
    state.forksError = String(err && err.message ? err.message : err);
  } finally {
    state.forksLoading = false;
  }

  renderAllData();
}

async function refreshAll({ force = true, silent = false } = {}) {
  await Promise.allSettled([fetchRace(force), fetchForks(force)]);
  if (IS_DESKTOP) await loadDownloads();

  if (!silent) {
    if (state.tracker) {
      toast(t('toast.raceUpdated', { count: state.tracker.efforts.length }));
    } else {
      toast(t('toast.raceError'), 'warn');
    }
  }
}

function renderAllData() {
  renderHome();
  renderRace();
  renderDownloads();
  renderPlay();
  renderSaves();
  renderAbout();
}

/* =========================================================================
   HOME
   ========================================================================= */

function countProjects() {
  if (!state.tracker) return 0;
  return state.tracker.efforts.filter(
    (effort) => !effort.nuked && typeof effort.repo === 'string' && effort.repo.includes('/')
  ).length;
}

function renderHome() {
  const efforts = (state.tracker && state.tracker.efforts) || [];
  const meta = state.trackerMeta;
  const summary = overall(efforts);
  const leader = summary.leader;
  const live = Boolean(state.tracker) && !(meta && meta.stale);
  const loading = state.trackerLoading && !state.tracker;

  const pill = $('#heroPill');
  if (pill) {
    pill.textContent = t(live ? 'home.live' : 'home.offline');
    pill.classList.toggle('is-off', !live);
  }

  const dot = $('#heroDot');
  if (dot) {
    dot.classList.toggle('bad', !state.tracker && !loading);
    dot.classList.toggle('warn', Boolean(meta && meta.stale));
  }

  const heroMeta = $('#heroMetaText');
  if (heroMeta) {
    if (loading) heroMeta.textContent = t('home.loading');
    else if (!state.tracker) heroMeta.textContent = t('home.error');
    else if (leader) {
      heroMeta.textContent = t('home.meta', {
        count: efforts.length,
        name: leader.effort.name,
        score: formatScore(leader.score),
      });
    } else heroMeta.textContent = t('home.error');
  }

  const homeLeader = $('#homeLeader');
  if (homeLeader) homeLeader.textContent = leader ? leader.effort.name : '—';
  const homeStage = $('#homeLeaderStage');
  if (homeStage) {
    homeStage.textContent = loading
      ? t('home.loading')
      : leader
        ? stageLabel(leader.reached)
        : t('home.error');
  }
  const homeScore = $('#homeScore');
  if (homeScore) homeScore.textContent = leader ? `${formatScore(leader.score)}%` : '—';
  const homeBar = $('#homeBar');
  if (homeBar) homeBar.style.width = `${leader ? Math.min(100, leader.score) : 0}%`;
  const homeTop3 = $('#homeTop3');
  if (homeTop3) homeTop3.textContent = state.tracker ? `${formatScore(summary.top3)}%` : '—';
  const homeEfforts = $('#homeEfforts');
  if (homeEfforts) homeEfforts.textContent = state.tracker ? String(efforts.length) : '—';
  const homeUpdated = $('#homeUpdated');
  if (homeUpdated) homeUpdated.textContent = meta && meta.updated ? fmtTime(meta.updated) : '—';

  const projects = countProjects();
  const forks = state.forks.length + RUNTIME_FORKS.length;
  const homeProjects = $('#homeProjects');
  if (homeProjects) homeProjects.textContent = state.tracker ? String(projects) : '—';
  const homeForks = $('#homeForks');
  if (homeForks) homeForks.textContent = state.forks.length || RUNTIME_FORKS.length ? String(forks) : '—';
  const dlCountPill = $('#dlCountPill');
  if (dlCountPill) dlCountPill.textContent = projects || forks ? String(projects + forks) : '—';
}

/* =========================================================================
   CORRIDA
   ========================================================================= */

function buildRaceData() {
  const efforts = (state.tracker && state.tracker.efforts) || [];
  const ranked = efforts
    .filter((effort) => !effort.nuked && !isPrivateBuild(effort))
    .map((effort) => ({ effort, ...scoreEffort(effort) }))
    .sort((a, b) => b.score - a.score || (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));
  ranked.forEach((item, index) => {
    item.rank = index + 1;
  });

  const privateBuilds = efforts
    .filter((effort) => !effort.nuked && isPrivateBuild(effort))
    .map((effort) => ({ effort, ...scoreEffort(effort) }));

  const watchlist = efforts
    .filter((effort) => !effort.nuked && effort.tier === 'watchlist')
    .map((effort) => ({ effort, ...scoreEffort(effort) }));

  const nuked = efforts
    .filter((effort) => effort.nuked)
    .map((effort) => ({ effort, ...scoreEffort(effort) }));

  return { ranked, privateBuilds, watchlist, nuked };
}

function sortRaceItems(items, mode) {
  const list = items.slice();
  if (mode === 'stars') {
    list.sort((a, b) => (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));
  } else if (mode === 'active') {
    list.sort(
      (a, b) =>
        Date.parse(b.effort.stats?.pushedAt || 0) - Date.parse(a.effort.stats?.pushedAt || 0)
    );
  } else {
    list.sort((a, b) => b.score - a.score || (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));
  }
  return list;
}

function raceCard(entry, kind) {
  const effort = entry.effort;
  const repo = typeof effort.repo === 'string' ? effort.repo : '';
  const branch = effort.branch || 'main';
  const label = effort.name || (repo ? repo.split('/')[1] : effort.id);
  const target = effort.target || '';
  const approach = effort.approach || '';
  const stars = effort.stats?.stars || 0;
  const pushed = effort.stats?.pushedAt;
  const verified = effort.verification === 'verified' ? t('race.verified') : t('race.self');
  const privateBuild = kind === 'private';
  const nuked = kind === 'nuked';
  const note = nuked && effort.nuked && effort.nuked.note ? effort.nuked.note : '';
  const summary = note || effort.summary || '';
  const highlight = !note && Array.isArray(effort.highlights) && effort.highlights.length ? effort.highlights[0] : '';
  const based = privateBuild ? basedOnNames(effort) : '';
  const downloadLabel = t('race.download');
  const scoreText = privateBuild ? t('race.notRanked') : `${formatScore(entry.score)}<em>%</em>`;

  const badges = [];
  if (target) {
    badges.push(`<span class="race-badge${/gta/i.test(target) ? ' is-gta' : ''}">${esc(target)}</span>`);
  }
  if (approach) badges.push(`<span class="race-badge">${esc(approach)}</span>`);
  if (effort.tier === 'watchlist') badges.push(`<span class="race-badge is-watch">${t('race.watch')}</span>`);
  if (privateBuild) badges.push(`<span class="race-badge is-private">${t('race.private')}</span>`);
  if (nuked) badges.push(`<span class="race-badge is-nuked">${t('race.offline')}</span>`);

  return `
    <article class="race-card${privateBuild ? ' is-private' : ''}${nuked ? ' is-nuked' : ''}" data-id="${esc(effort.id)}">
      <div class="race-rank">${entry.rank ? pad(entry.rank) : '—'}</div>
      <div class="race-main">
        <div class="race-title-row">
          <b class="race-name">${esc(effort.name)}</b>
          ${badges.join('')}
        </div>
        ${summary ? `<p class="race-summary">${esc(summary)}</p>` : ''}
        ${highlight ? `<p class="race-hl"><span aria-hidden="true">›</span>${esc(highlight)}</p>` : ''}
        ${based ? `<p class="race-hl"><span aria-hidden="true">↳</span>${esc(t('race.basedOn', { names: based }))}</p>` : ''}
        <div class="race-meta">
          <span><svg class="ic"><use href="#i-star"></use></svg>${stars}</span>
          ${pushed ? `<span>${esc(t('dl.updated', { when: fmtDate(pushed) }))}</span>` : ''}
          <span class="race-verif">${esc(verified)}</span>
        </div>
      </div>
      <div class="race-side">
        <b class="race-score${privateBuild ? ' is-plain' : ''}">${scoreText}</b>
        <span class="race-stage">${esc(stageLabel(entry.reached))}</span>
        <div class="race-mini-bar"><i style="width:${privateBuild || nuked ? 0 : Math.min(100, entry.score)}%"></i></div>
        <div class="race-actions">
          ${
            repo && !nuked
              ? `<button class="mini-btn" type="button" data-dl-repo="${esc(repo)}" data-dl-branch="${esc(branch)}" data-dl-name="${esc(label)}" data-dl-label="${esc(label)}">${downloadLabel}</button>`
              : ''
          }
          ${
            repo && !nuked
              ? `<button class="icon-btn" type="button" data-external="https://github.com/${esc(repo)}" title="${esc(t('race.link'))}" aria-label="${esc(t('race.link'))}"><svg class="ic"><use href="#i-external"></use></svg></button>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

function raceGroup(title, note, items, kind) {
  if (!items.length) return '';
  return `
    <section class="race-group">
      <div class="race-group-head">
        <h3>${esc(title)}</h3>
        <span>${items.length}</span>
      </div>
      ${note ? `<p class="race-group-note">${esc(note)}</p>` : ''}
      <div class="race-cards">${items.map((item) => raceCard(item, kind)).join('')}</div>
    </section>
  `;
}

function renderRace() {
  const list = $('#raceList');
  if (!list) return;

  const data = buildRaceData();
  const summary = overall((state.tracker && state.tracker.efforts) || []);
  const meta = state.trackerMeta;

  const set = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  set('#raceOverall', state.tracker ? `${formatScore(summary.score)}%` : '—');
  set('#raceTop3', state.tracker ? `${formatScore(summary.top3)}%` : '—');
  set('#raceFurthest', state.tracker ? stageLabel(summary.furthest.key) : '—');
  set('#raceTracked', state.tracker ? String(state.tracker.efforts.length) : '—');
  set('#raceUpdated', meta && meta.updated ? fmtTime(meta.updated) : '—');

  $$('#raceFilters .chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.filter === state.filter);
  });
  const sortSelect = $('#raceSort');
  if (sortSelect) sortSelect.value = state.sort;

  if (!state.tracker) {
    list.innerHTML = state.trackerLoading
      ? `<p class="empty-note">${esc(t('race.loading'))}</p>`
      : `<p class="empty-note">${esc(t('race.error'))}${state.trackerError ? ` · ${esc(state.trackerError)}` : ''}</p>`;
  } else {
    const ranked = sortRaceItems(data.ranked, state.sort);
    const privateBuilds = sortRaceItems(data.privateBuilds, state.sort);
    const watchlist = sortRaceItems(data.watchlist, state.sort);
    const nuked = data.nuked;

    const groups = [];
    if (state.filter === 'all' || state.filter === 'gta' || state.filter === 'generic') {
      const filtered =
        state.filter === 'gta'
          ? ranked.filter((item) => /gta/i.test(item.effort.target || ''))
          : state.filter === 'generic'
            ? ranked.filter((item) => !/gta/i.test(item.effort.target || ''))
            : ranked;
      const title =
        state.filter === 'gta' ? t('race.gta') : state.filter === 'generic' ? t('race.generic') : t('race.tracked');
      groups.push(raceGroup(title, '', filtered, 'ranked'));
    }
    if (state.filter === 'all' || state.filter === 'private') {
      groups.push(raceGroup(t('race.privateTitle'), t('race.privateNote'), privateBuilds, 'private'));
    }
    if (state.filter === 'all' || state.filter === 'watch') {
      groups.push(raceGroup(t('race.watchTitle'), t('race.watchNote'), watchlist, 'watch'));
    }
    if (state.filter === 'all') {
      groups.push(raceGroup(t('race.offline'), '', nuked, 'nuked'));
    }

    list.innerHTML = groups.filter(Boolean).join('') || `<p class="empty-note">${esc(t('race.empty'))}</p>`;
  }

  const note = $('#raceNote');
  if (note) {
    if (!meta) {
      note.textContent = '';
    } else {
      const parts = [t('home.updatedAgo', { when: fmtDate(meta.updated) })];
      if (meta.cached) parts.push(t('home.cache'));
      if (meta.stale) parts.push(t('home.stale'));
      note.textContent = parts.join(' · ');
    }
  }
}

/* =========================================================================
   DOWNLOADS
   ========================================================================= */

function projectItems() {
  const efforts = (state.tracker && state.tracker.efforts) || [];
  return efforts
    .filter((effort) => !effort.nuked && typeof effort.repo === 'string' && effort.repo.includes('/'))
    .map((effort) => {
      const label = effort.name || effort.id;
      return {
        kind: 'project',
        key: effort.repo,
        repo: effort.repo,
        branch: effort.branch || 'main',
        label,
        folder: safeFolder(label),
        stars: effort.stats?.stars || 0,
        pushedAt: effort.stats?.pushedAt || null,
        owner: effort.repo.split('/')[0],
        description: effort.summary || '',
      };
    });
}

function runtimeForkItems() {
  return RUNTIME_FORKS.map((fork) => ({
    kind: 'runtime',
    key: fork.repo,
    repo: fork.repo,
    branch: fork.branch || 'main',
    label: fork.label || fork.folder,
    folder: fork.folder,
    stars: null,
    pushedAt: fork.pushedAt || null,
    owner: fork.owner || fork.repo.split('/')[0],
    description: fork.description || '',
  }));
}

function forkItems() {
  return state.forks.map((fork) => {
    const fullName = fork.fullName || `${fork.owner}/${fork.name}`;
    return {
      kind: 'fork',
      key: fullName,
      repo: fullName,
      branch: fork.branch || 'main',
      label: fork.name || fullName.split('/')[1],
      folder: safeFolder(fullName.replace('/', '-')),
      stars: fork.stars || 0,
      pushedAt: fork.pushedAt || null,
      owner: fork.owner || fullName.split('/')[0],
      description: fork.description || '',
      archived: Boolean(fork.archived),
    };
  });
}

function allDownloadItems() {
  return [...projectItems(), ...runtimeForkItems(), ...forkItems()];
}

function downloadedSet() {
  return new Set((state.downloads.items || []).map((item) => String(item.name || '').toLowerCase()));
}

function isDownloaded(folder) {
  return downloadedSet().has(String(folder || '').toLowerCase());
}

function matchesQuery(item, query) {
  if (!query) return true;
  return `${item.label} ${item.repo} ${item.owner}`.toLowerCase().includes(query);
}

function runtimeForkForFolder(folder) {
  const status = state.dexnom.status;
  const forks = (status && status.forks) || [];
  const target = String(folder || '').toLowerCase();
  return forks.find((fork) => String(fork.folder || '').toLowerCase() === target) || null;
}

function downloadRow(item) {
  const progress = state.downloading.get(item.repo);
  const done = isDownloaded(item.folder);
  const percent = progress ? Math.min(100, Math.round(Number(progress.percent) || 0)) : 0;

  let action;
  if (progress) {
    const label = progress.phase === 'extract' ? t('dl.extract') : `${t('dl.downloading')} ${percent}%`;
    action = `<button class="mini-btn dl-action" type="button" disabled>${esc(label)}</button>`;
  } else if (done) {
    const fork = runtimeForkForFolder(item.folder);
    const play = fork
      ? `<button class="mini-btn dl-action is-play" type="button" data-play-fork="${esc(fork.id)}"><svg class="ic"><use href="#i-gamepad"></use></svg>${esc(t('play.play'))}</button>`
      : '';
    const update =
      item.kind === 'runtime'
        ? `<button class="mini-btn dl-action" type="button" data-update-runtime="${esc(item.repo)}"><svg class="ic"><use href="#i-refresh"></use></svg>${esc(t('dl.update'))}</button>`
        : '';
    action = `<div class="dl-row-actions">${update}${play}<button class="mini-btn dl-action is-done" type="button" data-open-folder="${esc(item.folder)}">${esc(t('dl.openFolder'))}</button></div>`;
  } else {
    action = `<button class="mini-btn dl-action" type="button" data-dl-repo="${esc(item.repo)}" data-dl-branch="${esc(item.branch)}" data-dl-name="${esc(item.folder)}" data-dl-label="${esc(item.label)}">${esc(t('dl.download'))}</button>`;
  }

  const pushed = item.pushedAt ? ` · ${t('dl.updated', { when: fmtDate(item.pushedAt) })}` : '';
  const archived = item.archived ? ` · ${t('race.offline')}` : '';
  const stars = Number(item.stars) > 0 ? ` · ${item.stars}★` : '';
  const icon = item.kind === 'project' ? 'i-folder' : 'i-code';
  const badge =
    item.kind === 'project'
      ? t('dl.projects')
      : item.kind === 'runtime'
        ? t('dl.runtimeBadge')
        : t('dl.forksCount');

  return `
    <div class="dl-row" data-repo="${esc(item.repo)}">
      <span class="dl-ico" aria-hidden="true"><svg class="ic"><use href="#${icon}"></use></svg></span>
      <div class="dl-copy">
        <div class="dl-title">
          <b>${esc(item.label)}</b>
          <span class="dl-badge">${esc(badge)}</span>
        </div>
        <small>${esc(item.repo)} · ${esc(item.branch)}${esc(stars)}${esc(pushed)}${esc(archived)}</small>
        <div class="dl-progress"${progress ? '' : ' hidden'}><i style="width:${percent}%"></i></div>
      </div>
      ${action}
    </div>
  `;
}

function renderDownloadList(root, items, emptyKey) {
  if (!root) return;
  if (!items.length) {
    root.innerHTML = `<p class="empty-note">${esc(t(emptyKey))}</p>`;
    return;
  }
  root.innerHTML = items.map(downloadRow).join('');
}

function renderDownloads() {
  const query = state.dlQuery.trim().toLowerCase();
  const projects = projectItems();
  const runtimeForks = runtimeForkItems();
  const forks = forkItems();
  const visibleProjects = projects.filter((item) => matchesQuery(item, query));
  const visibleRuntimeForks = runtimeForks.filter((item) => matchesQuery(item, query));
  const visibleForks = forks.filter((item) => matchesQuery(item, query));

  renderDownloadList(
    $('#dlProjects'),
    visibleProjects,
    state.tracker ? 'dl.empty' : state.trackerLoading ? 'race.loading' : 'race.error'
  );
  renderDownloadList($('#dlRuntimeForks'), visibleRuntimeForks, 'dl.empty');
  renderDownloadList(
    $('#dlForks'),
    visibleForks,
    state.forks.length ? 'dl.empty' : state.forksLoading ? 'race.loading' : 'dl.empty'
  );

  const count = (visible, total) => (query ? `${visible} / ${total}` : String(total));
  const projectsCount = $('#dlProjectsCount');
  if (projectsCount) projectsCount.textContent = state.tracker ? count(visibleProjects.length, projects.length) : '—';
  const runtimeForksCount = $('#dlRuntimeForksCount');
  if (runtimeForksCount) runtimeForksCount.textContent = count(visibleRuntimeForks.length, runtimeForks.length);
  const forksCount = $('#dlForksCount');
  if (forksCount) forksCount.textContent = state.forks.length ? count(visibleForks.length, forks.length) : '—';
  const total = $('#dlTotal');
  if (total) {
    total.textContent = t('dl.count', {
      n: visibleProjects.length + visibleRuntimeForks.length + visibleForks.length,
    });
  }

  const dir = state.config.downloadsDir || state.downloads.dir || '—';
  const dirEl = $('#dlDir');
  if (dirEl) dirEl.textContent = dir;
  const settingsDir = $('#settingsDlDir');
  if (settingsDir) settingsDir.textContent = dir;

  const totalItems = projects.length + runtimeForks.length + forks.length;
  const pill = $('#dlCountPill');
  if (pill) pill.textContent = totalItems ? String(totalItems) : '—';
  const homeProjects = $('#homeProjects');
  if (homeProjects) homeProjects.textContent = state.tracker ? String(projects.length) : '—';
  const homeForks = $('#homeForks');
  if (homeForks) {
    const forkTotal = forks.length + runtimeForks.length;
    homeForks.textContent = state.forks.length || runtimeForks.length ? String(forkTotal) : '—';
  }
}

async function loadDownloads() {
  if (IS_DESKTOP) {
    try {
      const result = await window.portwatch.downloads();
      if (result && result.ok) {
        state.downloads = {
          dir: result.dir || state.config.downloadsDir || '',
          items: Array.isArray(result.items) ? result.items : [],
        };
      }
    } catch {
      /* lista é opcional */
    }
  } else {
    state.downloads = {
      dir: state.config.downloadsDir || state.downloads.dir || '',
      items: state.downloads.items || [],
    };
  }
  renderDownloads();
}

function syncDownloadButton(repo) {
  const progress = state.downloading.get(repo);
  if (!progress) return;
  const percent = Math.min(100, Math.round(Number(progress.percent) || 0));
  const label = progress.phase === 'extract' ? t('dl.extract') : `${t('dl.downloading')} ${percent}%`;

  $$('[data-dl-repo]').forEach((btn) => {
    if (btn.dataset.dlRepo !== repo) return;
    btn.disabled = true;
    btn.textContent = label;
  });

  $$('[data-update-runtime]').forEach((btn) => {
    if (btn.dataset.updateRuntime !== repo) return;
    btn.disabled = true;
    btn.textContent = label;
  });

  $$('.dl-row').forEach((row) => {
    if (row.dataset.repo !== repo) return;
    const bar = row.querySelector('.dl-progress');
    const fill = row.querySelector('.dl-progress i');
    if (bar) bar.hidden = false;
    if (fill) fill.style.width = `${percent}%`;
    const btn = row.querySelector('.dl-action');
    if (btn && btn.disabled) btn.textContent = label;
  });
}

function handleDownloadProgress(payload) {
  if (!payload || !payload.repo) return;
  if (payload.phase === 'done' || payload.phase === 'error') {
    state.downloading.delete(payload.repo);
    renderDownloads();
    renderRace();
    if (payload.phase === 'done') loadDexnomStatus();
    return;
  }
  state.downloading.set(payload.repo, payload);
  syncDownloadButton(payload.repo);
}

async function startDownload(item) {
  if (!item || !item.repo) return;
  if (!IS_DESKTOP) {
    toast(t('toast.downloadDesktop'), 'warn');
    return;
  }
  if (state.downloading.has(item.repo) || state.picking.has(item.repo)) return;

  let targetDir = null;
  if (item.kind === 'fork') {
    state.picking.add(item.repo);
    try {
      const picked = await window.portwatch.pickDownloadDir();
      if (!picked || !picked.ok || !picked.dir) return;
      targetDir = picked.dir;
    } catch {
      toast(t('toast.pickFolderError'), 'bad');
      return;
    } finally {
      state.picking.delete(item.repo);
    }
  }
  if (state.downloading.has(item.repo)) return;

  state.downloading.set(item.repo, { repo: item.repo, phase: 'download', percent: 0 });
  syncDownloadButton(item.repo);
  toast(t('toast.downloadStarted', { name: item.label }), 'ok', 2200);

  try {
    const result = await window.portwatch.download({
      repo: item.repo,
      branch: item.branch,
      name: item.folder || safeFolder(item.label),
      dir: targetDir || undefined,
    });
    if (!result || !result.ok) {
      throw new Error((result && result.detail) || t('dl.toastError', { name: item.label }));
    }
    await loadDownloads();
    toast(t('toast.downloadDone', { name: item.label }));
  } catch (err) {
    toast(t('toast.downloadError', { name: item.label }), 'bad');
    showDialog({
      title: t('dlg.downloadTitle'),
      message: t('dlg.downloadMsg'),
      detail: String(err && err.message ? err.message : err),
    });
  } finally {
    state.downloading.delete(item.repo);
    renderDownloads();
    renderRace();
  }
}

async function updateRuntimeFork(item) {
  if (!item || !item.repo) return;
  if (!IS_DESKTOP) {
    toast(t('toast.downloadDesktop'), 'warn');
    return;
  }
  if (state.dexnom.settingUp) {
    toast(t('toast.updateForkBusy'), 'warn', 5000);
    return;
  }
  const game = state.dexnom.status && state.dexnom.status.game;
  if (game && game.running) {
    toast(t('toast.updateForkRunning'), 'warn', 5000);
    return;
  }
  if (state.downloading.has(item.repo)) return;

  state.downloading.set(item.repo, { repo: item.repo, phase: 'download', percent: 0 });
  syncDownloadButton(item.repo);
  toast(t('toast.updateForkStarted', { name: item.label }), 'ok', 2600);

  try {
    const result = await window.portwatch.updateRepo({
      repo: item.repo,
      branch: item.branch,
      name: item.folder,
    });
    if (!result || !result.ok) {
      const code = result && result.error;
      if (code === 'running') toast(t('toast.updateForkRunning'), 'warn', 5000);
      else if (code === 'busy') toast(t('toast.updateForkBusy'), 'warn', 5000);
      else if (code === 'missing') toast(t('toast.folderMissing'), 'warn', 5000);
      else throw new Error((result && result.detail) || t('dl.toastError', { name: item.label }));
      return;
    }
    await loadDownloads();
    await loadDexnomStatus();
    renderDownloads();
    openView('play');
    toast(t('toast.updateForkDone', { name: item.label }), 'ok', 4200);
    await prepareDexnom();
  } catch (err) {
    toast(t('toast.updateForkError', { name: item.label }), 'bad');
    showDialog({
      title: t('dlg.updateTitle'),
      message: t('dlg.updateMsg'),
      detail: String(err && err.message ? err.message : err),
    });
  } finally {
    state.downloading.delete(item.repo);
    renderDownloads();
    renderRace();
  }
}

function findDownloadItem(repo) {
  return allDownloadItems().find((item) => item.repo === repo) || null;
}

async function openDownloadsFolder() {
  if (!IS_DESKTOP) {
    toast(t('toast.openDesktop'), 'warn');
    return;
  }
  const result = await window.portwatch.openPath('downloads');
  if (result && result.ok === false) {
    toast(result.missing ? t('toast.folderMissing') : t('toast.folderError'), 'warn');
  }
}

async function openDownloaded(folder) {
  if (!IS_DESKTOP) {
    toast(t('toast.openDesktop'), 'warn');
    return;
  }
  const result = await window.portwatch.openDownload(folder);
  if (result && result.ok === false) {
    toast(result.missing ? t('toast.folderMissing') : t('toast.folderError'), 'warn');
  }
}

async function chooseDownloadsDir() {
  if (!IS_DESKTOP) {
    toast(t('toast.openDesktop'), 'warn');
    return;
  }
  const result = await window.portwatch.chooseDownloadsDir();
  if (result && result.ok) {
    state.config.downloadsDir = result.dir;
    state.downloads.dir = result.dir;
    if (draft) draft.downloadsDir = result.dir;
    applyStateToUI();
    renderDownloads();
    loadDexnomStatus();
  }
}

function openExternal(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return;
  if (IS_DESKTOP) window.portwatch.openExternal(url);
  else window.open(url, '_blank', 'noopener');
}

function onListClick(event) {
  const playBtn = event.target.closest('[data-play-fork]');
  if (playBtn) {
    selectRuntimeFork(playBtn.dataset.playFork);
    openView('play');
    return;
  }

  const updateBtn = event.target.closest('[data-update-runtime]');
  if (updateBtn) {
    const item = findDownloadItem(updateBtn.dataset.updateRuntime);
    if (!item) return;
    showDialog({
      title: t('dl.updateTitle', { name: item.label }),
      message: t('dl.updateMsg'),
      detail: t('dl.updateDetail'),
      confirmLabel: t('dl.updateConfirm'),
      cancelLabel: t('dlg.cancel'),
      onConfirm: () => updateRuntimeFork(item),
    });
    return;
  }

  const downloadBtn = event.target.closest('[data-dl-repo]');
  if (downloadBtn) {
    const repo = downloadBtn.dataset.dlRepo;
    const item =
      findDownloadItem(repo) || {
        repo,
        branch: downloadBtn.dataset.dlBranch || 'main',
        label: downloadBtn.dataset.dlLabel || repo,
        folder: downloadBtn.dataset.dlName || safeFolder(repo.split('/')[1]),
      };
    startDownload(item);
    return;
  }

  const openBtn = event.target.closest('[data-open-folder]');
  if (openBtn) {
    openDownloaded(openBtn.dataset.openFolder);
    return;
  }

  const externalBtn = event.target.closest('[data-external]');
  if (externalBtn) {
    openExternal(externalBtn.dataset.external);
  }
}

/* =========================================================================
   JOGAR - RUNTIMES
   ========================================================================= */

const DEXNOM_RUST_URL = 'https://rustup.rs/';
const DEXNOM_MSVC_URL = 'https://visualstudio.microsoft.com/visual-cpp-build-tools/';

function dexnomCheck(id, tone, text) {
  const row = $(`#${id}`);
  if (!row) return;
  row.classList.toggle('is-ok', tone === 'ok');
  row.classList.toggle('is-warn', tone === 'warn');
  row.classList.toggle('is-bad', tone === 'bad');
  const path = row.querySelector('.play-path');
  if (path) {
    path.textContent = text || '—';
    path.title = text || '';
  }
}

function appendDexnomLog(line) {
  const pre = $('#playLog');
  if (!pre) return;
  const atBottom = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 30;
  pre.textContent = pre.textContent ? `${pre.textContent}\n${line}` : line;
  if (atBottom) pre.scrollTop = pre.scrollHeight;
}

function renderDexnomLog() {
  const card = $('#playLogCard');
  const pre = $('#playLog');
  if (!card || !pre) return;
  card.hidden = !state.dexnom.log.length && !state.dexnom.settingUp;
  pre.textContent = state.dexnom.log.join('\n');
  pre.scrollTop = pre.scrollHeight;
}

async function loadDexnomStatus() {
  if (!IS_DESKTOP) {
    state.dexnom.status = null;
    renderPlay();
    return;
  }
  state.dexnom.loading = true;
  renderPlay();
  try {
    const status = await window.portwatch.dexnomStatus();
    state.dexnom.status = status;
    state.dexnom.settingUp = Boolean(status && status.setup && status.setup.running);
    state.dexnom.msvcInstalling = Boolean(status && status.msvcInstall && status.msvcInstall.running);
    state.dexnom.msvcLogStarted = Boolean(
      state.dexnom.msvcLogStarted || (status && (status.msvcLogExists || (status.msvcInstall && status.msvcInstall.running)))
    );
    if (status && status.setup && status.setup.running) {
      const lines = Array.isArray(status.setup.lines) ? status.setup.lines : [];
      if (lines.length && !state.dexnom.log.length) {
        state.dexnom.log = lines.slice(-600);
        renderDexnomLog();
      }
    }
    if (status.gameExe) state.config.gameExe = status.gameExe;
    if (status.selectedId) state.config.runtimeFork = status.selectedId;
    if (status.runtime) state.config.dexnomRuntime = status.runtime.dir;
    if (status.source) state.config.dexnomSource = status.source.dir;
    if (status.installDir) state.config.dexnomInstallDir = status.installDefault ? '' : status.installDir;
  } catch {
    state.dexnom.status = null;
  } finally {
    state.dexnom.loading = false;
    renderPlay();
    if (activeView === 'downloads') renderDownloads();
  }
}

async function selectRuntimeFork(id) {
  if (!IS_DESKTOP || !id) return;
  const previous = state.config.runtimeFork;
  try {
    const result = await window.portwatch.runtimeSelect(id);
    if (result && result.status) state.dexnom.status = result.status;
    if (result && result.ok) {
      if (result.status && result.status.selectedId) state.config.runtimeFork = result.status.selectedId;
      if (result.status && result.status.selectedId !== previous) {
        state.dexnom.log = [];
        renderDexnomLog();
      }
    } else if (result && !result.canceled) {
      toast(t('play.sourceInvalid'), 'warn');
    }
    renderPlay();
    if (activeView === 'saves') loadSavesStatus();
  } catch {
    toast(t('play.sourceInvalid'), 'warn');
  }
}

function selectedPlayFork(status) {
  const forks = (status && status.forks) || [];
  return forks.find((fork) => fork.id === status.selectedId) || null;
}

function renderPlay() {
  const status = state.dexnom.status;
  const forks = (status && status.forks) || [];
  const fork = selectedPlayFork(status);
  const strategy = fork ? fork.strategy : '';
  const setupRunning = state.dexnom.settingUp || Boolean(status && status.setup && status.setup.running);
  const running = Boolean(status && status.game && status.game.running);
  const source = status && status.source;
  const gameExe = status && status.gameExe;
  const gameIsSeriesX = /scarlett/i.test(gameExe || '');
  const buildProfile = state.config.forkBuildProfile === 'diag' ? 'diag' : 'release';
  const rust = status && status.rust;
  const msvc = status && status.msvc;
  const runtime = status && status.runtime;
  const rustOk = Boolean(rust && rust.ok);
  const msvcOk = Boolean(msvc && msvc.ok && msvc.sdk);
  const needsBuild = strategy === 'setup' || strategy === 'script' || strategy === 'build';
  const msvcInstalling =
    state.dexnom.msvcInstalling || Boolean(status && status.msvcInstall && status.msvcInstall.running);

  const select = $('#playForkSelect');
  if (select) {
    if (!forks.length) {
      select.innerHTML = `<option value="">${esc(t('play.noForks'))}</option>`;
      select.disabled = true;
    } else {
      select.innerHTML = forks
        .map((item) => {
          const suffix = item.ready ? '' : ` · ${t('play.notPrepared')}`;
          const selected = item.id === status.selectedId ? ' selected' : '';
          return `<option value="${esc(item.id)}"${selected}>${esc(item.name + suffix)}</option>`;
        })
        .join('');
      select.disabled = state.dexnom.loading || setupRunning;
    }
  }

  const heroName = $('#playHeroName');
  if (heroName) heroName.textContent = fork ? fork.name : t('play.noForkTitle');
  const heroDesc = $('#playHeroDesc');
  if (heroDesc) {
    heroDesc.textContent = fork ? t(`play.strategyDesc.${strategy}`) : t('play.descEmpty');
  }
  const tags = $('#playHeroTags');
  if (tags) {
    const list = [];
    if (fork) list.push(t(`play.strategy.${strategy}`));
    if (fork) list.push(fork.ready ? t('play.prepared') : t('play.notPrepared'));
    list.push(t('play.tagRt'));
    tags.innerHTML = list.map((label) => `<span class="play-tag">${esc(label)}</span>`).join('');
  }

  dexnomCheck('playCheckSource', fork ? 'ok' : 'bad', fork ? fork.sourceDir : t('play.sourceMissing'));
  dexnomCheck('playCheckGame', gameExe ? 'ok' : 'bad', gameExe || t('play.gameMissing'));

  const installLabel = $('#playInstallLabel');
  if (installLabel) installLabel.textContent = strategy === 'setup' ? t('play.installDir') : t('play.dataDir');
  const installDir = status && status.installDir;
  const installText = installDir
    ? `${status.installDefault && strategy === 'setup' ? `${t('play.defaultFolder')} · ` : ''}${installDir}`
    : t('play.installMissing');
  dexnomCheck(
    'playCheckInstall',
    fork ? (strategy === 'setup' && !status.installExists ? 'warn' : 'ok') : 'bad',
    fork ? installText : t('play.installMissing')
  );
  const chooseInstall = $('#playChooseInstall');
  if (chooseInstall) chooseInstall.hidden = strategy !== 'setup';

  dexnomCheck(
    'playCheckRust',
    rustOk ? 'ok' : needsBuild ? 'warn' : 'ok',
    rustOk ? rust.version || t('play.detected') : t('play.rustMissing')
  );
  const msvcText = msvcOk
    ? [msvc.path, msvc.version ? `MSVC ${msvc.version}` : '', msvc.sdkVersion ? `SDK ${msvc.sdkVersion}` : '']
        .filter(Boolean)
        .join(' · ')
    : msvc && msvc.ok && !msvc.sdk
      ? t('play.msvcNoSdk')
      : t('play.msvcMissing');
  dexnomCheck('playCheckMsvc', msvcOk ? 'ok' : needsBuild ? 'warn' : 'ok', msvcText);
  const runtimeBuild =
    runtime && runtime.buildProfile
      ? t(runtime.buildProfile === 'diag' ? 'play.buildDiagShort' : 'play.buildReleaseShort')
      : '';
  dexnomCheck(
    'playCheckRuntime',
    runtime ? 'ok' : 'warn',
    runtime
      ? `${runtime.exe}${runtimeBuild ? ` · ${runtimeBuild}` : ''}`
      : t('play.runtimeMissing')
  );

  const buildField = $('#playBuildField');
  const buildSelect = $('#playBuildType');
  const showBuild = strategy === 'script' || strategy === 'build';
  if (buildField) buildField.hidden = !showBuild;
  if (buildSelect) {
    buildSelect.value = buildProfile;
    buildSelect.disabled = setupRunning;
  }

  const prereq = $('#playPrereq');
  if (prereq) {
    const missingRust = Boolean(status) && needsBuild && !rustOk;
    const missingMsvc = Boolean(status) && needsBuild && !msvcOk;
    prereq.hidden = !missingRust && !missingMsvc;
    const text = $('#playPrereqText');
    if (text) {
      const parts = [];
      if (missingRust) parts.push(t('play.prereqRust'));
      if (missingMsvc) parts.push(t('play.prereqMsvc'));
      text.textContent = parts.join(' ');
    }
    const rustBtn = $('#playPrereqRust');
    if (rustBtn) rustBtn.hidden = !missingRust;
    const msvcBtn = $('#playPrereqMsvc');
    if (msvcBtn) msvcBtn.hidden = !missingMsvc;
    const installBtn = $('#playInstallMsvc');
    if (installBtn) {
      installBtn.hidden = !missingMsvc || msvcInstalling;
      installBtn.disabled = msvcInstalling;
      const span = installBtn.querySelector('span');
      if (span) span.textContent = msvcInstalling ? t('play.installingMsvc') : t('play.installMsvc');
    }
    const locateBtn = $('#playLocateMsvc');
    if (locateBtn) {
      locateBtn.hidden = !missingMsvc;
      locateBtn.disabled = msvcInstalling;
    }
    const msvcState = $('#playMsvcState');
    if (msvcState) {
      msvcState.hidden = !msvcInstalling;
      msvcState.textContent = state.dexnom.msvcStage || t('play.msvcInstallRunning');
    }
    const msvcLog = $('#playMsvcLog');
    if (msvcLog) msvcLog.hidden = !state.dexnom.msvcLogStarted;
    const cmd = $('#playMsvcCmd');
    if (cmd) cmd.hidden = !missingMsvc || msvcInstalling;
  }

  const setupState = $('#playSetupState');
  if (setupState) {
    setupState.classList.toggle('is-run', setupRunning);
    setupState.classList.toggle('is-ok', !setupRunning && Boolean(runtime));
    setupState.classList.toggle('is-warn', !setupRunning && !runtime);
    setupState.textContent = setupRunning
      ? t('play.preparing')
      : runtime
        ? t('play.prepared')
        : t('play.notPrepared');
  }

  const gameState = $('#playGameState');
  if (gameState) {
    gameState.classList.toggle('is-run', running);
    gameState.classList.toggle('is-ok', !running && Boolean(runtime && gameExe));
    gameState.classList.toggle('is-warn', !running && !(runtime && gameExe));
    gameState.textContent = running
      ? t('play.running')
      : runtime && gameExe
        ? t('play.ready')
        : t('play.notReady');
  }

  const canPrepare =
    Boolean(status && fork && source && gameExe) &&
    (strategy === 'exe' ? false : rustOk && msvcOk) &&
    !setupRunning &&
    !msvcInstalling &&
    (strategy !== 'setup' || Boolean(status.installDir));
  const prepare = $('#playPrepare');
  if (prepare) {
    prepare.disabled = !canPrepare;
    const span = prepare.querySelector('span');
    if (span) {
      span.textContent =
        strategy === 'script' || strategy === 'build'
          ? buildProfile === 'diag'
            ? t('play.buildDiagAction')
            : t('play.buildReleaseAction')
          : t('play.prepare');
    }
  }
  const cancel = $('#playCancelSetup');
  if (cancel) cancel.hidden = !setupRunning;

  const canPlay = Boolean(runtime && gameExe) && !setupRunning;
  const launch = $('#playLaunch');
  const label = $('#playLaunchLabel');
  if (launch) {
    launch.disabled = state.dexnom.launchBusy || (!running && !canPlay);
    launch.classList.toggle('is-stop', running);
    const use = launch.querySelector('.ic use');
    if (use) use.setAttribute('href', running ? '#i-stop' : '#i-play');
  }
  if (label) label.textContent = running ? t('play.stop') : t('play.play');

  const stop = $('#playStop');
  if (stop) stop.hidden = true;
  const openLog = $('#playOpenLog');
  if (openLog) openLog.hidden = !state.dexnom.log.length;

  const note = $('#playGameNote');
  if (note) {
    note.textContent = running
      ? t('play.gameRunningNote')
      : runtime && gameExe
        ? t('play.gameReadyNote', { fork: fork ? fork.name : '' })
        : fork
          ? t('play.gameNoteFork', { fork: fork.name })
          : t('play.gameNote');
  }

  const launchProfile = ['series-x', 'series-s'].includes(state.config.launchProfile)
    ? state.config.launchProfile
    : 'series-x';
  const launchResolution = ['', '1280x720', '1664x936', '1920x1080', '2560x1440', '3840x2160'].includes(
    state.config.launchResolution
  )
    ? state.config.launchResolution
    : '';
  const launchVram = ['auto', '4', '6', '8', '10', '12', '16'].includes(
    String(state.config.launchVram)
  )
    ? String(state.config.launchVram)
    : 'auto';
  const launchSafe = Boolean(state.config.launchSafe);
  const rtEnabled = Boolean(state.config.dexnomRayTracing);
  // O play.ps1 das forks não aceita perfil: ele sempre usa Series X. O build
  // Series X do jogo também não deve rodar com o perfil Series S.
  const effectiveProfile = strategy === 'script' || gameIsSeriesX ? 'series-x' : launchProfile;

  const profileSelect = $('#playProfile');
  if (profileSelect) {
    profileSelect.value = effectiveProfile;
    profileSelect.disabled = strategy === 'script';
    profileSelect.title = strategy === 'script' ? t('play.profileScriptNote') : '';
    const seriesSOption = profileSelect.querySelector('option[value="series-s"]');
    if (seriesSOption) seriesSOption.disabled = gameIsSeriesX;
  }
  const resolutionSelect = $('#playResolution');
  if (resolutionSelect) resolutionSelect.value = launchResolution;
  const vramSelect = $('#playVram');
  if (vramSelect) vramSelect.value = launchVram;
  const rt = $('#playRt');
  if (rt) rt.checked = rtEnabled;
  const rtLabel = $('#playRtLabel');
  if (rtLabel) rtLabel.textContent = strategy === 'script' ? t('play.rtScript') : t('play.rt');
  const safe = $('#playSafe');
  if (safe) safe.checked = launchSafe;

  const summary = $('#playOptionsSummary');
  if (summary) {
    const parts = [
      effectiveProfile === 'series-s' ? t('play.profileS') : t('play.profileX'),
      launchResolution ? launchResolution.replace('x', ' × ') : t('play.resAutoSummary'),
      launchVram === 'auto' ? t('play.vramAutoSummary') : `VRAM ${launchVram} GB`,
      rtEnabled ? t('play.rtOn') : t('play.rtOff'),
    ];
    if (launchSafe) parts.push(t('play.safe'));
    summary.textContent = parts.join(' · ');
  }
  const optionsNote = $('#playOptionsNote');
  if (optionsNote) {
    const isDexnom = Boolean(fork && /dexnom/i.test(`${fork.name || ''} ${fork.id || ''}`));
    optionsNote.textContent =
      strategy === 'script'
        ? t('play.profileScriptNote')
        : isDexnom
          ? t(gameIsSeriesX ? 'play.optionsNoteDexnomSeriesX' : 'play.optionsNoteDexnom')
          : t('play.optionsNote');
  }
  const openRuntime = $('#playOpenRuntime');
  if (openRuntime) openRuntime.disabled = !runtime;
  const openSource = $('#playOpenSource');
  if (openSource) openSource.disabled = !source;
}

async function chooseDexnomSource() {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomChooseSource();
  if (result && result.status) state.dexnom.status = result.status;
  if (result && result.ok) {
    if (result.status && result.status.source) state.config.dexnomSource = result.status.source.dir;
    if (result.status && result.status.selectedId) state.config.runtimeFork = result.status.selectedId;
    state.dexnom.log = [];
    renderDexnomLog();
    toast(t('play.sourceSaved'), 'ok');
  } else if (result && !result.canceled) {
    toast(t('play.sourceInvalid'), 'warn');
  }
  renderPlay();
  renderDownloads();
}

async function chooseDexnomGame() {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomChooseGame();
  if (result && result.status) state.dexnom.status = result.status;
  if (result && result.ok) {
    if (result.status && result.status.gameExe) state.config.gameExe = result.status.gameExe;
    toast(t('play.gameSaved'), 'ok');
  } else if (result && !result.canceled) {
    toast(t('play.gameInvalid'), 'warn');
  }
  renderPlay();
}

async function chooseDexnomInstall() {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomChooseInstall();
  if (result && result.status) state.dexnom.status = result.status;
  if (result && result.ok) {
    if (result.status && result.status.installDir) state.config.dexnomInstallDir = result.status.installDir;
    if (result.status && result.status.runtime) state.config.dexnomRuntime = result.status.runtime.dir;
    toast(t('play.installSaved'), 'ok');
  } else if (result && !result.canceled) {
    toast(t('play.installInvalid'), 'warn');
  }
  renderPlay();
}

async function chooseMsvcDir() {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomChooseMsvc();
  if (result && result.status) state.dexnom.status = result.status;
  if (result && result.ok) {
    toast(t('play.msvcLocated'), 'ok');
  } else if (result && !result.canceled) {
    toast(t('play.msvcInvalid'), 'warn', 6000);
  }
  renderPlay();
}

function installMsvcTools() {
  if (!IS_DESKTOP || state.dexnom.msvcInstalling) return;
  const free = state.dexnom.status && state.dexnom.status.systemFreeGB;
  const detail =
    free == null
      ? t('play.msvcInstallDetail')
      : `${t('play.msvcInstallDetail')}\n${t('play.msvcSystemFree', { free })}`;
  showDialog({
    title: t('play.msvcInstallTitle'),
    message: t('play.msvcInstallMsg'),
    detail,
    confirmLabel: t('play.installNow'),
    cancelLabel: t('play.cancel'),
    onConfirm: startMsvcInstall,
  });
}

async function startMsvcInstall() {
  if (!IS_DESKTOP || state.dexnom.msvcInstalling) return;
  state.dexnom.msvcInstalling = true;
  state.dexnom.msvcLogStarted = true;
  state.dexnom.msvcStage = t('play.msvcInstallRunning');
  renderPlay();
  const result = await window.portwatch.dexnomInstallMsvc();
  if (!result || !result.ok) {
    state.dexnom.msvcInstalling = false;
    state.dexnom.msvcStage = '';
    renderPlay();
    if (result && result.error === 'busy') {
      toast(t('play.msvcBusy'), 'warn');
      return;
    }
    if (result && result.error === 'disk') {
      showDialog({
        title: t('play.msvcInstallFailed'),
        message: t('play.msvcInstallDisk', { free: result.freeGB == null ? '—' : result.freeGB }),
      });
      return;
    }
    showDialog({
      title: t('play.msvcInstallFailed'),
      message: (result && result.detail) || t('play.msvcInstallFailedMsg'),
    });
    return;
  }
  toast(t('play.msvcInstallStarted'), 'ok', 5000);
}

async function prepareDexnom() {
  if (!IS_DESKTOP) return;
  const buildProfile = state.config.forkBuildProfile === 'diag' ? 'diag' : 'release';
  const result = await window.portwatch.dexnomPrepare({ buildProfile });
  if (!result || !result.ok) {
    const code = result && result.error;
    if (code === 'msvc') {
      toast(t('play.needMsvc'), 'warn', 5000);
      const box = $('#playPrereq');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (code === 'rust') {
      toast(t('play.needRust'), 'warn');
    } else if (code === 'game') {
      toast(t('play.needGame'), 'warn');
    } else if (code === 'source') {
      toast(t('play.needSource'), 'warn');
    } else if (code === 'install') {
      toast(t('play.installInvalid'), 'warn', 5000);
    } else if (code === 'disk') {
      showDialog({
        title: t('play.diskTitle'),
        message: t('play.diskMsg', { free: result.freeGB == null ? '—' : result.freeGB }),
      });
    } else if (code === 'busy') {
      toast(t('play.busy'), 'warn');
    } else {
      showDialog({
        title: t('play.failTitle'),
        message: (result && result.detail) || t('play.failMsg'),
      });
    }
    return;
  }
  state.dexnom.log = [];
  state.dexnom.settingUp = true;
  renderDexnomLog();
  renderPlay();
  toast(t('play.prepareStarted'), 'ok', 4600);
}

async function cancelDexnomSetup() {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomCancel();
  if (result && result.ok) toast(t('play.canceling'), 'warn');
}

async function toggleDexnomGame() {
  if (!IS_DESKTOP) return;
  const running = Boolean(state.dexnom.status && state.dexnom.status.game && state.dexnom.status.game.running);
  if (running) {
    await window.portwatch.dexnomStop();
    return;
  }
  state.dexnom.launchBusy = true;
  renderPlay();
  try {
    const result = await window.portwatch.dexnomLaunch();
    if (!result || !result.ok) {
      const code = result && result.error;
      if (code === 'runtime') toast(t('play.needPrepare'), 'warn');
      else if (code === 'game') toast(t('play.needGame'), 'warn');
      else if (code === 'source') toast(t('play.needSource'), 'warn');
      else if (code === 'running') toast(t('play.alreadyRunning'), 'warn');
      else {
        showDialog({
          title: t('play.failTitle'),
          message: (result && result.detail) || t('play.launchFail'),
        });
      }
    }
  } finally {
    state.dexnom.launchBusy = false;
    await loadDexnomStatus();
  }
}

async function openDexnomPath(kind) {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.dexnomOpen(kind);
  if (result && result.ok === false) {
    toast(result.missing ? t('toast.folderMissing') : t('toast.folderError'), 'warn');
  }
}

function handleDexnomSetup(payload) {
  if (!payload) return;
  if (payload.type === 'start') {
    state.dexnom.settingUp = true;
    state.dexnom.log = [];
    renderDexnomLog();
    renderPlay();
    return;
  }
  if (payload.type === 'line') {
    state.dexnom.log.push(payload.line);
    if (state.dexnom.log.length > 1200) {
      state.dexnom.log.splice(0, state.dexnom.log.length - 1200);
    }
    const card = $('#playLogCard');
    if (card) card.hidden = false;
    appendDexnomLog(payload.line);
    return;
  }
  if (payload.type === 'done' || payload.type === 'error') {
    state.dexnom.settingUp = false;
    if (payload.type === 'done') {
      toast(
        payload.canceled ? t('play.prepareCanceled') : t('play.prepareDone'),
        payload.canceled ? 'warn' : 'ok'
      );
    } else {
      toast(t('play.prepareFailed'), 'bad', 5000);
      showDialog({
        title: t('play.failTitle'),
        message: t('play.prepareFailedMsg'),
        detail: payload.tail || '',
      });
    }
    loadDexnomStatus();
  }
}

function handleDexnomGame(payload) {
  if (!payload) return;
  if (!state.dexnom.status) state.dexnom.status = {};
  state.dexnom.status.game = { running: Boolean(payload.running), pid: payload.pid || null };
  if (payload.running) {
    toast(t('play.launched'), 'ok');
  } else if (payload.error) {
    toast(t('play.launchFailedShort'), 'bad', 5000);
  } else if (payload.code != null && payload.code !== 0) {
    toast(t('play.closedCode', { code: payload.code }), 'warn');
  }
  renderPlay();
  if (activeView === 'saves') loadSavesStatus();
}

function handleDexnomMsvc(payload) {
  if (!payload) return;
  if (payload.type === 'start') {
    state.dexnom.msvcInstalling = true;
    state.dexnom.msvcLogStarted = true;
    state.dexnom.msvcStage = t('play.msvcInstallRunning');
    renderPlay();
    return;
  }
  if (payload.type === 'line') {
    state.dexnom.msvcStage = String(payload.line || '');
    state.dexnom.msvcLogStarted = true;
    renderPlay();
    return;
  }
  if (payload.type !== 'done' && payload.type !== 'error') return;

  state.dexnom.msvcInstalling = false;
  state.dexnom.msvcStage = '';
  state.dexnom.msvcLogStarted = true;
  renderPlay();

  loadDexnomStatus().then(() => {
    const status = state.dexnom.status;
    const ok = Boolean(status && status.msvc && status.msvc.ok && status.msvc.sdk);
    if (payload.type === 'done') {
      if (ok) {
        toast(t('play.msvcInstallDone'), 'ok', 5000);
        return;
      }
      toast(t('play.msvcInstallNoDetect'), 'warn', 6000);
      showDialog({
        title: t('play.msvcInstallNoDetectTitle'),
        message: t('play.msvcInstallNoDetectMsg'),
        detail: t('play.msvcInstallLogHint', {
          path: (status && status.msvcLogPath) || '',
        }),
      });
      return;
    }
    toast(t('play.msvcInstallFailed'), 'bad', 6000);
    showDialog({
      title: t('play.msvcInstallFailed'),
      message: t('play.msvcInstallFailedMsg'),
      detail: payload.tail || payload.detail || '',
    });
  });
}

function bindPlay() {
  const on = (selector, handler) => {
    const el = $(selector);
    if (el) el.addEventListener('click', handler);
  };

  on('#playRefresh', () => loadDexnomStatus());
  const forkSelect = $('#playForkSelect');
  if (forkSelect) {
    forkSelect.addEventListener('change', () => {
      state.dexnom.log = [];
      renderDexnomLog();
      selectRuntimeFork(forkSelect.value);
    });
  }
  on('#playChooseSource', chooseDexnomSource);
  on('#playChooseGame', chooseDexnomGame);
  on('#playChooseInstall', chooseDexnomInstall);
  on('#playPrepare', prepareDexnom);
  on('#playInstallMsvc', installMsvcTools);
  on('#playLocateMsvc', chooseMsvcDir);
  on('#playMsvcLog', () => openDexnomPath('msvc-log'));
  on('#playCancelSetup', cancelDexnomSetup);
  on('#playLaunch', toggleDexnomGame);
  on('#playStop', toggleDexnomGame);
  on('#playOpenSource', () => openDexnomPath('source'));
  on('#playOpenRuntime', () => openDexnomPath('runtime'));
  on('#playOpenLog', () => openDexnomPath('log'));
  on('#playRustHelp', () => openExternal(DEXNOM_RUST_URL));
  on('#playPrereqRust', () => openExternal(DEXNOM_RUST_URL));
  on('#playMsvcHelp', () => openExternal(DEXNOM_MSVC_URL));
  on('#playPrereqMsvc', () => openExternal(DEXNOM_MSVC_URL));

  const clear = $('#playLogClear');
  if (clear) {
    clear.addEventListener('click', () => {
      state.dexnom.log = [];
      renderDexnomLog();
      renderPlay();
    });
  }

  const saveLaunchOption = async (patch) => {
    await persist(patch);
    renderPlay();
  };

  const buildType = $('#playBuildType');
  if (buildType) {
    buildType.addEventListener('change', async () => {
      const buildProfile = buildType.value === 'diag' ? 'diag' : 'release';
      await saveLaunchOption({ forkBuildProfile: buildProfile });
      await loadDexnomStatus();
      toast(t('play.buildChanged'), 'ok', 4600);
    });
  }

  const rt = $('#playRt');
  if (rt) {
    rt.addEventListener('change', () => saveLaunchOption({ dexnomRayTracing: rt.checked }));
  }

  const resolution = $('#playResolution');
  const profile = $('#playProfile');
  if (profile) {
    profile.addEventListener('change', () => {
      const patch = { launchProfile: profile.value };
      if (profile.value === 'series-s' && resolution && !resolution.value) {
        patch.launchResolution = '1920x1080';
      }
      saveLaunchOption(patch);
    });
  }
  if (resolution) {
    resolution.addEventListener('change', () =>
      saveLaunchOption({ launchResolution: resolution.value })
    );
  }
  const vram = $('#playVram');
  if (vram) {
    vram.addEventListener('change', () => saveLaunchOption({ launchVram: vram.value }));
  }
  const safe = $('#playSafe');
  if (safe) {
    safe.addEventListener('change', () => saveLaunchOption({ launchSafe: safe.checked }));
  }

  const cmd = $('#playMsvcCmd');
  if (cmd) {
    cmd.title = t('play.copyHint');
    cmd.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cmd.textContent.trim());
        toast(t('play.copied'), 'ok', 1800);
      } catch {
        /* clipboard bloqueado */
      }
    });
  }
}

/* =========================================================================
   SAVES DO JOGO
   ========================================================================= */

function savesDate(ms) {
  return ms ? fmtDate(new Date(ms).toISOString()) : '—';
}

function backupLabel(name) {
  const match = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-(install|delete|restore)/.exec(
    name || ''
  );
  if (!match) return name || '';
  return `${t(`saves.backup.${match[7]}`)} · ${match[3]}/${match[2]} ${match[4]}:${match[5]}`;
}

function savesEmptyNote(text) {
  const note = document.createElement('p');
  note.className = 'empty-note';
  note.textContent = text;
  return note;
}

function savesConfigItem(config) {
  const item = document.createElement('div');
  item.className = 'saves-item';

  const main = document.createElement('div');
  main.className = 'saves-item-main';
  const title = document.createElement('b');
  title.textContent = config.name || 'default';
  const meta = document.createElement('small');
  meta.textContent = `${t('saves.containers', { count: config.containers.length })} · ${fmtBytes(
    config.bytes
  )} · ${savesDate(config.modified)}`;
  main.append(title, meta);

  if (config.containers.length) {
    const detail = document.createElement('small');
    detail.className = 'saves-item-detail';
    detail.textContent = config.containers.map((container) => container.name).join(' · ');
    detail.title = detail.textContent;
    main.appendChild(detail);
  }

  item.appendChild(main);
  return item;
}

function savesBackupItem(backup) {
  const item = document.createElement('div');
  item.className = 'saves-item';

  const main = document.createElement('div');
  main.className = 'saves-item-main';
  const title = document.createElement('b');
  title.textContent = backupLabel(backup.name);
  const meta = document.createElement('small');
  meta.textContent = `${fmtBytes(backup.bytes)} · ${savesDate(backup.modified)}`;
  main.append(title, meta);

  const restore = document.createElement('button');
  restore.type = 'button';
  restore.className = 'mini-btn';
  restore.textContent = t('saves.restore');
  restore.disabled =
    state.saves.busy || Boolean(state.saves.status && state.saves.status.gameRunning);
  restore.addEventListener('click', () => restoreGameSave(backup.name));

  item.append(main, restore);
  return item;
}

function renderSaves() {
  const status = state.saves.status;
  const busy = state.saves.busy;
  const running = Boolean(status && status.gameRunning);
  const setup = Boolean(status && status.setupRunning);
  const runtime = status && status.runtime;
  const configs = (status && status.configs) || [];
  const backups = (status && status.backups) || [];
  const locked = busy || running || setup;

  dexnomCheck(
    'savesCheckRuntime',
    runtime ? 'ok' : 'warn',
    runtime ? runtime.dir : t('saves.runtimeMissing')
  );
  dexnomCheck(
    'savesCheckFolder',
    status && status.exists ? 'ok' : 'warn',
    (status && status.savesDir) || t('saves.folderMissing')
  );
  dexnomCheck(
    'savesCheckGame',
    running ? 'warn' : 'ok',
    running ? t('saves.gameRunning') : t('saves.gameStopped')
  );

  const stateEl = $('#savesState');
  if (stateEl) {
    let label = t('saves.emptyState');
    let tone = '';
    if (!status) {
      label = t('saves.loadingShort');
      tone = 'is-warn';
    } else if (busy) {
      label = t('saves.working');
      tone = 'is-warn';
    } else if (running) {
      label = t('saves.gameRunningShort');
      tone = 'is-run';
    } else if (setup) {
      label = t('saves.setup');
      tone = 'is-warn';
    } else if (status.containerCount) {
      label = t('saves.ready');
      tone = 'is-ok';
    }
    stateEl.textContent = label;
    stateEl.className = `play-state${tone ? ` ${tone}` : ''}`;
  }

  const count = $('#savesCount');
  if (count) count.textContent = status ? String(status.containerCount) : '—';
  const size = $('#savesSize');
  if (size) size.textContent = status ? fmtBytes(status.totalBytes) : '—';
  const updated = $('#savesUpdated');
  if (updated) updated.textContent = status ? savesDate(status.modified) : '—';
  const quota = $('#savesQuota');
  if (quota) {
    quota.textContent = status
      ? t('saves.quota', { used: fmtBytes(status.totalBytes), total: fmtBytes(status.quotaBytes) })
      : '—';
  }
  const note = $('#savesNote');
  if (note) {
    note.textContent = status
      ? `TitleId ${status.titleId} · XUID ${status.xuid}`
      : '';
  }

  const list = $('#savesList');
  if (list) {
    list.textContent = '';
    if (!status) list.appendChild(savesEmptyNote(t('saves.loading')));
    else if (!configs.length) list.appendChild(savesEmptyNote(t('saves.noSaves')));
    else configs.forEach((config) => list.appendChild(savesConfigItem(config)));
  }

  const backupList = $('#savesBackupList');
  if (backupList) {
    backupList.textContent = '';
    if (!status) backupList.appendChild(savesEmptyNote(t('saves.loading')));
    else if (!backups.length) backupList.appendChild(savesEmptyNote(t('saves.noBackups')));
    else backups.forEach((backup) => backupList.appendChild(savesBackupItem(backup)));
  }
  const backupCount = $('#savesBackupCount');
  if (backupCount) backupCount.textContent = status ? String(backups.length) : '—';

  const states = [
    ['#savesInstall', !IS_DESKTOP || locked],
    ['#savesInstallFolder', !IS_DESKTOP || locked],
    ['#savesDelete', !IS_DESKTOP || locked || !configs.length],
    ['#savesRefresh', !IS_DESKTOP || busy],
    ['#savesOpen', !IS_DESKTOP || !status || !status.savesDir],
    ['#savesOpenBackups', !IS_DESKTOP || !status || !status.backupsDir],
  ];
  for (const [selector, disabled] of states) {
    const button = $(selector);
    if (button) button.disabled = disabled;
  }
}

async function loadSavesStatus() {
  if (!IS_DESKTOP) {
    state.saves.status = null;
    renderSaves();
    return;
  }
  state.saves.loading = true;
  renderSaves();
  try {
    state.saves.status = await window.portwatch.savesStatus();
  } catch {
    state.saves.status = null;
  } finally {
    state.saves.loading = false;
    renderSaves();
  }
}

function handleSavesError(result) {
  const code = result && result.error;
  if (!code) return;
  if (code === 'running') {
    toast(t('saves.errRunning'), 'warn', 5000);
    return;
  }
  if (code === 'setup') {
    toast(t('saves.errSetup'), 'warn');
    return;
  }
  if (code === 'busy') {
    toast(t('saves.errBusy'), 'warn');
    return;
  }
  if (code === 'empty') {
    toast(t('saves.errEmpty'), 'warn');
    return;
  }
  if (code === 'container') {
    toast(t('saves.errContainer'), 'warn', 6500);
    return;
  }
  if (code === 'toobig') {
    toast(t('saves.errTooBig'), 'warn', 6000);
    return;
  }
  if (code === 'missing') {
    toast(t('saves.errMissing'), 'warn');
    return;
  }
  showDialog({
    title: t('saves.failed'),
    message: code === 'format' || code === 'zip' ? t('saves.errFormat') : t('saves.failedMsg'),
    detail: (result && result.detail) || '',
  });
}

async function installGameSave(kind) {
  if (!IS_DESKTOP || state.saves.busy) return;
  state.saves.busy = true;
  renderSaves();
  let result = null;
  try {
    result = await window.portwatch.savesInstall(kind);
  } catch {
    result = { ok: false, error: 'copy' };
  }
  state.saves.busy = false;
  if (result && result.status) state.saves.status = result.status;
  renderSaves();
  if (!result || result.canceled) return;
  if (!result.ok) {
    handleSavesError(result);
    return;
  }
  toast(
    t('saves.installedToast', {
      files: result.files || 0,
      size: fmtBytes(result.bytes || 0),
    }),
    'ok',
    5000
  );
}

function deleteGameSaves() {
  if (!IS_DESKTOP || state.saves.busy) return;
  const status = state.saves.status;
  if (!status || !status.containerCount) {
    toast(t('saves.nothing'), 'warn');
    return;
  }
  showDialog({
    title: t('saves.deleteTitle'),
    message: t('saves.deleteMsg', { count: status.containerCount }),
    detail: t('saves.deleteDetail'),
    confirmLabel: t('saves.deleteConfirm'),
    cancelLabel: t('saves.cancel'),
    onConfirm: performDeleteSaves,
  });
}

async function performDeleteSaves() {
  if (!IS_DESKTOP || state.saves.busy) return;
  state.saves.busy = true;
  renderSaves();
  let result = null;
  try {
    result = await window.portwatch.savesDelete();
  } catch {
    result = { ok: false, error: 'copy' };
  }
  state.saves.busy = false;
  if (result && result.status) state.saves.status = result.status;
  renderSaves();
  if (!result || !result.ok) {
    handleSavesError(result);
    return;
  }
  toast(t('saves.deletedToast', { name: backupLabel(result.backup) }), 'ok', 5000);
}

function restoreGameSave(name) {
  if (!IS_DESKTOP || state.saves.busy) return;
  showDialog({
    title: t('saves.restoreTitle'),
    message: t('saves.restoreMsg', { name: backupLabel(name) }),
    detail: t('saves.restoreDetail'),
    confirmLabel: t('saves.restoreConfirm'),
    cancelLabel: t('saves.cancel'),
    onConfirm: () => performRestoreSaves(name),
  });
}

async function performRestoreSaves(name) {
  if (!IS_DESKTOP || state.saves.busy) return;
  state.saves.busy = true;
  renderSaves();
  let result = null;
  try {
    result = await window.portwatch.savesRestore(name);
  } catch {
    result = { ok: false, error: 'copy' };
  }
  state.saves.busy = false;
  if (result && result.status) state.saves.status = result.status;
  renderSaves();
  if (!result || !result.ok) {
    handleSavesError(result);
    return;
  }
  toast(t('saves.restoredToast'), 'ok', 4000);
}

async function openSavesFolder(kind) {
  if (!IS_DESKTOP) return;
  const result = await window.portwatch.savesOpen(kind);
  if (!result || !result.ok) toast(t('saves.openFailed'), 'warn');
}

function bindSaves() {
  const on = (selector, handler) => {
    const el = $(selector);
    if (el) el.addEventListener('click', handler);
  };
  on('#savesRefresh', loadSavesStatus);
  on('#savesInstall', () => installGameSave('zip'));
  on('#savesInstallFolder', () => installGameSave('folder'));
  on('#savesDelete', deleteGameSaves);
  on('#savesOpen', () => openSavesFolder('saves'));
  on('#savesOpenBackups', () => openSavesFolder('backups'));
}

/* =========================================================================
   SOBRE
   ========================================================================= */

function renderAbout() {
  const version = $('#aboutVersion');
  if (version) version.textContent = `v${state.appVersion}`;

  const efforts = $('#aboutEfforts');
  if (efforts) efforts.textContent = state.tracker ? String(state.tracker.efforts.length) : '—';
  const forks = $('#aboutForks');
  if (forks) forks.textContent = state.forks.length ? String(state.forks.length) : '—';
  const language = $('#aboutLang');
  if (language) language.textContent = languageLabel(state.config.language || currentLanguage());
  const dir = $('#aboutDownloads');
  if (dir) dir.textContent = state.config.downloadsDir || state.downloads.dir || '—';
  const refresh = $('#aboutRefresh');
  if (refresh) refresh.textContent = `${state.config.refreshMinutes || 5} min`;

  renderUpdate();
}

/* =========================================================================
   ATUALIZAÇÃO DO LAUNCHER
   ========================================================================= */

function updateProgressPercent() {
  const progress = state.update.progress;
  if (!progress) return 0;
  if (progress.phase === 'verify' || progress.phase === 'extract' || progress.phase === 'done') {
    return 100;
  }
  return Math.max(0, Math.min(100, Number(progress.percent) || 0));
}

function renderUpdate() {
  const update = state.update;
  const ready = update.ready;
  const available = Boolean(update.available && !ready);

  const pill = $('#updatePill');
  const pillText = $('#updatePillText');
  if (pill) {
    pill.hidden = !(IS_DESKTOP && (ready || available));
    pill.classList.toggle('is-ready', Boolean(ready));
    if (pillText) {
      if (ready) pillText.textContent = t('update.pillReady', { version: ready.version });
      else if (available) pillText.textContent = t('update.pillAvailable', { version: update.latest });
    }
  }

  const badge = $('#updateBadge');
  if (badge) {
    badge.hidden = !(ready || available);
    if (ready || available) badge.textContent = `v${ready ? ready.version : update.latest}`;
  }

  const card = $('#updateCard');
  if (card) {
    card.classList.toggle('is-ready', Boolean(ready));
    card.classList.toggle('has-update', available);
    card.classList.toggle('is-error', Boolean(update.error));
  }

  const title = $('#updateTitle');
  if (title) title.textContent = t('update.title');

  const subtitle = $('#updateSubtitle');
  if (subtitle) {
    if (update.error) subtitle.textContent = t('update.errorSub', { error: update.error });
    else if (update.checking) subtitle.textContent = t('update.checking');
    else if (update.downloading) {
      const phase = (update.progress && update.progress.phase) || 'download';
      if (phase === 'verify') subtitle.textContent = t('update.verifying');
      else if (phase === 'extract') subtitle.textContent = t('update.extracting');
      else subtitle.textContent = t('update.downloading', { percent: updateProgressPercent() });
    } else if (ready) subtitle.textContent = t('update.readySub', { version: ready.version });
    else if (available) {
      subtitle.textContent = t('update.availableSub', {
        current: update.current,
        latest: update.latest,
      });
    } else if (update.checkedAt) {
      subtitle.textContent = t('update.upToDateSub', { version: update.current });
    } else {
      subtitle.textContent = t('update.idleSub');
    }
  }

  const checkBtn = $('#updateCheckBtn');
  if (checkBtn) checkBtn.disabled = Boolean(update.checking || update.downloading || update.applying);
  const downloadBtn = $('#updateDownloadBtn');
  if (downloadBtn) {
    downloadBtn.hidden = !available;
    downloadBtn.disabled = Boolean(update.downloading || update.checking);
  }
  const applyBtn = $('#updateApplyBtn');
  if (applyBtn) {
    applyBtn.hidden = !ready;
    applyBtn.disabled = Boolean(update.applying || update.downloading);
  }
  const releaseBtn = $('#updateReleaseBtn');
  if (releaseBtn) releaseBtn.disabled = !update.releaseUrl;

  const progress = $('#updateProgress');
  const bar = $('#updateBar');
  if (progress && bar) {
    progress.hidden = !update.downloading;
    bar.style.width = `${update.downloading ? updateProgressPercent() : 0}%`;
  }

  const hint = $('#updateHint');
  if (hint) {
    if (ready) hint.textContent = t('update.readyHint');
    else if (update.error) hint.textContent = t('update.errorHint');
    else hint.textContent = t('update.hint');
  }

  const settingsStatus = $('#settingsUpdateStatus');
  if (settingsStatus) {
    if (update.error) settingsStatus.textContent = t('update.settingsError');
    else if (update.checking) settingsStatus.textContent = t('update.checking');
    else if (ready) settingsStatus.textContent = t('update.settingsReady', { version: ready.version });
    else if (available) {
      settingsStatus.textContent = t('update.settingsAvailable', { version: update.latest });
    } else {
      settingsStatus.textContent = t('update.settingsCurrent', { version: update.current });
    }
  }
}

async function checkLauncherUpdate({ silent = false, force = true } = {}) {
  if (!IS_DESKTOP) {
    if (!silent) toast(t('toast.openDesktop'), 'warn');
    return;
  }
  if (state.update.checking || state.update.downloading) return;

  state.update.checking = true;
  state.update.error = null;
  renderUpdate();

  try {
    const result = await window.portwatch.updateCheck();
    state.update = { ...state.update, ...(result || {}), checking: false };
    renderUpdate();

    if (result && result.error) {
      if (!silent) toast(t('toast.updateError'), 'warn');
      return;
    }
    if (result && result.available) {
      if (!silent) toast(t('toast.updateAvailable', { version: result.latest }));
      if (state.config.autoUpdateDownload && !result.ready) {
        await downloadLauncherUpdate({ auto: true });
      }
    } else if (!silent) {
      toast(t('toast.updateLatest'));
    }
  } catch (err) {
    state.update.checking = false;
    state.update.error = String(err && err.message ? err.message : err);
    renderUpdate();
    if (!silent) toast(t('toast.updateError'), 'warn');
  }
}

async function downloadLauncherUpdate({ auto = false } = {}) {
  if (!IS_DESKTOP || state.update.downloading) return;

  state.update.downloading = true;
  state.update.error = null;
  state.update.progress = { phase: 'download', percent: 0 };
  renderUpdate();

  try {
    const result = await window.portwatch.updateDownload({});
    const next = (result && result.state) || {};
    state.update = {
      ...state.update,
      ...next,
      downloading: false,
      applying: false,
      progress: result && result.ok ? null : state.update.progress,
    };

    if (!result || !result.ok) {
      state.update.error = (result && result.error) || 'download';
      renderUpdate();
      toast(t('toast.updateDownloadError'), 'bad');
      return;
    }

    renderUpdate();
    toast(t(auto ? 'toast.updateReadyAuto' : 'toast.updateReady', { version: result.version }));
  } catch (err) {
    state.update.downloading = false;
    state.update.error = String(err && err.message ? err.message : err);
    renderUpdate();
    toast(t('toast.updateDownloadError'), 'bad');
  }
}

function handleUpdateProgress(payload) {
  if (!payload) return;
  state.update.progress = payload;
  if (payload.phase === 'download' || payload.phase === 'verify' || payload.phase === 'extract') {
    state.update.downloading = true;
  }
  if (payload.phase === 'done') {
    state.update.downloading = false;
    state.update.error = null;
  }
  if (payload.phase === 'error') {
    state.update.downloading = false;
    state.update.error = payload.error || 'download';
  }
  renderUpdate();
}

function applyLauncherUpdate() {
  if (!IS_DESKTOP || !state.update.ready || state.update.applying) return;

  if (!state.update.packaged) {
    showDialog({
      title: t('update.devTitle'),
      message: t('update.devMessage'),
      confirmLabel: t('dlg.close'),
    });
    return;
  }

  const version = state.update.ready.version;
  showDialog({
    title: t('update.confirmTitle'),
    message: t('update.confirmMessage', { version }),
    detail: t('update.confirmDetail'),
    confirmLabel: t('update.confirmApply'),
    cancelLabel: t('update.confirmLater'),
    onConfirm: async () => {
      state.update.applying = true;
      renderUpdate();
      try {
        const result = await window.portwatch.updateApply();
        if (!result || !result.ok) {
          state.update.applying = false;
          renderUpdate();
          const error = result && result.error;
          if (error === 'dev') {
            showDialog({
              title: t('update.devTitle'),
              message: t('update.devMessage'),
              confirmLabel: t('dlg.close'),
            });
          } else if (error === 'busy') {
            showDialog({
              title: t('update.busyTitle'),
              message: t('update.busyMessage'),
              confirmLabel: t('dlg.close'),
            });
          } else {
            showDialog({
              title: t('update.errorTitle'),
              message: t('update.errorMessage'),
              confirmLabel: t('dlg.close'),
            });
          }
          return;
        }
        toast(t('update.restarting'), 'ok', 12000);
      } catch (err) {
        state.update.applying = false;
        renderUpdate();
        showDialog({
          title: t('update.errorTitle'),
          message: t('update.errorMessage'),
          detail: String(err && err.message ? err.message : err),
          confirmLabel: t('dlg.close'),
        });
      }
    },
  });
}

function scheduleUpdateChecks() {
  if (updateBootTimer) {
    window.clearTimeout(updateBootTimer);
    updateBootTimer = null;
  }
  if (updateTimer) {
    window.clearInterval(updateTimer);
    updateTimer = null;
  }
  if (!IS_DESKTOP || !state.config.autoUpdateCheck) return;

  updateBootTimer = window.setTimeout(() => {
    checkLauncherUpdate({ silent: true });
  }, 5000);
  updateTimer = window.setInterval(() => {
    checkLauncherUpdate({ silent: true });
  }, 6 * 60 * 60 * 1000);
}

function bindUpdate() {
  const pill = $('#updatePill');
  if (pill) pill.addEventListener('click', () => openView('about'));

  const check = $('#updateCheckBtn');
  if (check) check.addEventListener('click', () => checkLauncherUpdate({ silent: false, force: true }));
  const settingsCheck = $('#settingsUpdateCheck');
  if (settingsCheck) {
    settingsCheck.addEventListener('click', () => checkLauncherUpdate({ silent: false, force: true }));
  }

  const download = $('#updateDownloadBtn');
  if (download) download.addEventListener('click', () => downloadLauncherUpdate());
  const apply = $('#updateApplyBtn');
  if (apply) apply.addEventListener('click', applyLauncherUpdate);
  const release = $('#updateReleaseBtn');
  if (release) {
    release.addEventListener('click', () => openExternal(state.update.releaseUrl || RELEASES_URL));
  }
}

/* =========================================================================
   FOLHAS / NAVEGAÇÃO
   ========================================================================= */

function applyViewHeader() {
  const meta = VIEW_META[activeView];
  if (!meta) return;
  const kicker = $('#sheetKicker');
  const title = $('#sheetTitle');
  if (kicker) kicker.textContent = t(meta.kickerKey);
  if (title) title.textContent = t(meta.titleKey);
}

function openView(view) {
  const meta = VIEW_META[view];
  if (!meta) return;

  if (activeView === 'settings' && view !== 'settings') {
    draft = null;
    applyStateToUI();
  }

  activeView = view;
  lastFocus = document.activeElement;
  document.body.dataset.view = view;

  if (view === 'settings') {
    draft = { ...state.config };
    syncControlsFrom(draft);
  } else {
    draft = null;
  }

  applyViewHeader();
  $('#sheetFoot').hidden = !meta.footer;

  $$('.view').forEach((item) => item.classList.toggle('is-active', item.dataset.view === view));
  $$('.tab').forEach((tab) => tab.classList.toggle('is-active', tab.dataset.nav === view));

  const body = $('#sheetBody');
  if (body) body.scrollTop = 0;

  const overlay = $('#overlay');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');

  if (view === 'hardware') ensureHardware();
  if (view === 'play') {
    renderPlay();
    loadDexnomStatus();
  }
  if (view === 'saves') {
    renderSaves();
    loadSavesStatus();
  }
  if (view === 'race') {
    renderRace();
    if (!state.tracker && !state.trackerLoading) fetchRace();
  }
  if (view === 'downloads') {
    renderDownloads();
    if (!state.tracker && !state.trackerLoading) fetchRace();
    if (!state.forks.length && !state.forksLoading) fetchForks();
    if (IS_DESKTOP) {
      loadDownloads();
      loadDexnomStatus();
    }
  }
  if (view === 'about') renderAbout();

  window.setTimeout(() => {
    const close = $('#sheetClose');
    if (close) close.focus({ preventScroll: true });
  }, 60);
}

function closeSheet() {
  if (activeView === 'settings' && draft) {
    draft = null;
    applyStateToUI();
  }

  activeView = null;
  const overlay = $('#overlay');
  if (overlay) {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  }
  delete document.body.dataset.view;
  $$('.tab').forEach((tab) => tab.classList.toggle('is-active', tab.dataset.nav === 'home'));

  if (lastFocus && typeof lastFocus.focus === 'function') {
    lastFocus.focus({ preventScroll: true });
  }
  lastFocus = null;
}

/* =========================================================================
   DIÁLOGO
   ========================================================================= */

function showDialog({ title, message, detail, confirmLabel, cancelLabel, onConfirm } = {}) {
  const layer = $('#dialog');
  if (!layer) return;
  $('#dlgTitle').textContent = title || t('dlg.attention');
  $('#dlgMsg').textContent = message || '';
  const detailEl = $('#dlgDetail');
  detailEl.hidden = !detail;
  detailEl.textContent = detail || '';

  const actions = $('#dlgActions');
  actions.textContent = '';
  if (cancelLabel) {
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'dlg-btn';
    cancel.textContent = cancelLabel;
    cancel.addEventListener('click', closeDialog);
    actions.appendChild(cancel);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn-primary';
  close.textContent = confirmLabel || t('dlg.close');
  close.addEventListener('click', () => {
    closeDialog();
    if (onConfirm) onConfirm();
  });
  actions.appendChild(close);

  layer.classList.add('open');
  layer.setAttribute('aria-hidden', 'false');
  window.setTimeout(() => close.focus({ preventScroll: true }), 50);
}

function closeDialog() {
  const layer = $('#dialog');
  if (!layer) return;
  layer.classList.remove('open');
  layer.setAttribute('aria-hidden', 'true');
}

function isDialogOpen() {
  const layer = $('#dialog');
  return Boolean(layer && layer.classList.contains('open'));
}

/* =========================================================================
   IDIOMA
   ========================================================================= */

function isLanguageOpen() {
  const layer = $('#langLayer');
  return Boolean(layer && layer.classList.contains('open'));
}

function showLanguageChooser() {
  const layer = $('#langLayer');
  if (!layer) return;
  layer.classList.add('open');
  layer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('choosing-lang');
  window.setTimeout(() => {
    const first = layer.querySelector('[data-lang="pt-BR"]');
    if (first) first.focus({ preventScroll: true });
  }, 140);
}

function hideLanguageChooser() {
  const layer = $('#langLayer');
  if (!layer) return;
  layer.classList.remove('open');
  layer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('choosing-lang');
}

async function chooseStartupLanguage(lang) {
  if (!LANGUAGES[lang]) return;

  try {
    state.config = await persist({ language: lang });
  } catch {
    toast(t('toast.saveError'), 'bad');
  }

  if (draft) draft.language = lang;
  setLanguage(lang);
  applyI18n();
  applyViewHeader();
  applyStateToUI();
  renderAllData();
  hideLanguageChooser();
  blip({ freq: 680, slide: 1.35, dur: 0.09, gain: 0.015, type: 'triangle' });
  toast(t('toast.language'));

  if (state.config.radioOn && !audio.radioOn) startRadio({ quiet: true });
}

async function changeLanguage(lang) {
  if (!LANGUAGES[lang]) return;
  try {
    state.config = await persist({ language: lang });
  } catch {
    toast(t('toast.saveError'), 'bad');
    return;
  }
  if (draft) draft.language = lang;
  setLanguage(lang);
  applyI18n();
  applyViewHeader();
  applyStateToUI();
  renderAllData();
  toast(t('toast.language'));
}

/* =========================================================================
   AJUSTES
   ========================================================================= */

function syncDraftToControls() {
  if (!draft) return;
  syncControlsFrom(draft);
  const dir = draft.downloadsDir || state.downloads.dir || '—';
  const el = $('#settingsDlDir');
  if (el) el.textContent = dir;
  updateSlider($('[data-bind="musicVolume"]'));
}

function openSettingsDraft() {
  draft = { ...state.config };
  syncDraftToControls();
}

async function saveSettings() {
  if (!draft) return;
  const patch = { ...draft };
  if (!patch.language) patch.language = state.config.language || currentLanguage();

  try {
    state.config = await persist(patch);
    draft = null;
    setLanguage(state.config.language || 'pt-BR');
    applyI18n();
    applyStateToUI();
    renderAllData();
    if (state.config.radioOn) resumeRadioIfEnabled();
    else if (audio.radioOn) stopRadio();
    restartRefreshTimer();
    scheduleUpdateChecks();
    closeSheet();
    toast(t('toast.saved'));
    blip({ freq: 620, slide: 1.5, dur: 0.09, gain: 0.015, type: 'triangle' });
  } catch {
    toast(t('toast.saveError'), 'bad');
  }
}

function resetSettingsDraft() {
  draft = {
    ...state.defaults,
    language: state.config.language,
    radioStation: state.config.radioStation,
  };
  syncDraftToControls();
  applyTheme(draft.theme);
  document.body.classList.toggle('reduce-motion', Boolean(draft.reduceMotion));
  applyMusicVolume();
  toast(t('toast.defaults'), 'warn');
}

function restartRefreshTimer() {
  if (refreshTimer) window.clearInterval(refreshTimer);
  const minutes = Math.max(1, Number(state.config.refreshMinutes) || 5);
  refreshTimer = window.setInterval(() => {
    refreshAll({ force: true, silent: true });
  }, minutes * 60 * 1000);
}

/* =========================================================================
   EVENTOS
   ========================================================================= */

function bindWindowControls() {
  const fallback = () => toast(t('toast.windowDesktop'), 'warn');

  const min = $('#winMin');
  if (min) min.addEventListener('click', () => (IS_DESKTOP ? window.portwatch.win.minimize() : fallback()));
  const max = $('#winMax');
  if (max) max.addEventListener('click', () => (IS_DESKTOP ? window.portwatch.win.toggleMaximize() : fallback()));
  const close = $('#winClose');
  if (close) close.addEventListener('click', () => (IS_DESKTOP ? window.portwatch.win.close() : fallback()));

  const titlebar = $('#titlebar');
  if (titlebar) {
    titlebar.addEventListener('dblclick', (event) => {
      if (!IS_DESKTOP) return;
      if (event.target.closest('button')) return;
      window.portwatch.win.toggleMaximize();
    });
  }
}

function bindNavigation() {
  $$('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nav = tab.dataset.nav;
      if (nav === 'home') closeSheet();
      else openView(nav);
    });
  });

  const profile = $('#profileBtn');
  if (profile) profile.addEventListener('click', () => openView('about'));

  const close = $('#sheetClose');
  if (close) close.addEventListener('click', closeSheet);
  const cancel = $('#sheetCancel');
  if (cancel) cancel.addEventListener('click', closeSheet);

  const overlay = $('#overlay');
  if (overlay) {
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeSheet();
    });
  }

  const dialog = $('#dialog');
  if (dialog) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog();
    });
  }
}

function bindHero() {
  const race = $('#raceBtn');
  if (race) race.addEventListener('click', () => openView('race'));
  const homeRace = $('#homeRace');
  if (homeRace) homeRace.addEventListener('click', () => openView('race'));

  const homePlay = $('#homePlay');
  if (homePlay) homePlay.addEventListener('click', quickPlay);

  const site = $('#siteBtn');
  if (site) site.addEventListener('click', () => openExternal(state.site));
  const homeSite = $('#homeSite');
  if (homeSite) homeSite.addEventListener('click', () => openExternal(state.site));

  const downloads = $('#downloadsBtn');
  if (downloads) downloads.addEventListener('click', () => openView('downloads'));
  const homeDownloads = $('#homeDownloads');
  if (homeDownloads) homeDownloads.addEventListener('click', () => openView('downloads'));

  const refresh = $('#homeRefresh');
  if (refresh) refresh.addEventListener('click', () => refreshAll({ force: true }));
}

async function quickPlay() {
  if (!IS_DESKTOP) {
    toast(t('toast.openDesktop'), 'warn');
    return;
  }
  if (state.dexnom.launchBusy) return;
  state.dexnom.launchBusy = true;
  try {
    const status = await window.portwatch.dexnomStatus();
    state.dexnom.status = status;
    if (status.game && status.game.running) {
      openView('play');
      return;
    }
    if (status.setup && status.setup.running) {
      openView('play');
      toast(t('play.busy'), 'warn');
      return;
    }
    if (!status.runtime || !status.gameExe) {
      openView('play');
      if (!status.source) toast(t('play.needSource'), 'warn');
      else if (!status.gameExe) toast(t('play.needGame'), 'warn');
      else toast(t('play.needPrepare'), 'warn');
      return;
    }
    const result = await window.portwatch.dexnomLaunch();
    if (!result || !result.ok) {
      openView('play');
      const code = result && result.error;
      if (code === 'runtime') toast(t('play.needPrepare'), 'warn');
      else if (code === 'game') toast(t('play.needGame'), 'warn');
      else if (code === 'source') toast(t('play.needSource'), 'warn');
      else if (code === 'running') toast(t('play.alreadyRunning'), 'warn');
      else if (code === 'saves') toast(t('saves.errBusy'), 'warn');
      else toast((result && result.detail) || t('play.launchFail'), 'bad', 5000);
    }
  } catch {
    openView('play');
    toast(t('play.launchFail'), 'bad', 5000);
  } finally {
    state.dexnom.launchBusy = false;
  }
}

function bindRace() {
  const filters = $('#raceFilters');
  if (filters) {
    filters.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-filter]');
      if (!chip) return;
      state.filter = chip.dataset.filter;
      renderRace();
      blip({ freq: 980, dur: 0.04, gain: 0.01, type: 'triangle' });
    });
  }

  const sort = $('#raceSort');
  if (sort) {
    sort.addEventListener('change', () => {
      state.sort = sort.value;
      renderRace();
    });
  }

  const refresh = $('#raceRefreshBtn');
  if (refresh) refresh.addEventListener('click', () => refreshAll({ force: true }));

  const site = $('#raceSiteBtn');
  if (site) site.addEventListener('click', () => openExternal(state.site));

  const list = $('#raceList');
  if (list) list.addEventListener('click', onListClick);
}

function bindDownloads() {
  const search = $('#dlSearch');
  if (search) {
    search.addEventListener('input', () => {
      state.dlQuery = search.value;
      renderDownloads();
    });
  }

  const refresh = $('#dlRefreshBtn');
  if (refresh) {
    refresh.addEventListener('click', async () => {
      await refreshAll({ force: true, silent: true });
      await loadDownloads();
      toast(t('toast.raceUpdated', { count: (state.tracker && state.tracker.efforts.length) || 0 }));
    });
  }

  const choose = $('#dlChoose');
  if (choose) choose.addEventListener('click', chooseDownloadsDir);
  const open = $('#dlOpen');
  if (open) open.addEventListener('click', openDownloadsFolder);

  const projects = $('#dlProjects');
  if (projects) projects.addEventListener('click', onListClick);
  const runtimeForks = $('#dlRuntimeForks');
  if (runtimeForks) runtimeForks.addEventListener('click', onListClick);
  const forks = $('#dlForks');
  if (forks) forks.addEventListener('click', onListClick);

  const settingsChoose = $('#settingsChooseDir');
  if (settingsChoose) settingsChoose.addEventListener('click', chooseDownloadsDir);
  const settingsOpen = $('#settingsOpenDir');
  if (settingsOpen) settingsOpen.addEventListener('click', openDownloadsFolder);
}

function bindSettings() {
  $$('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeChoice));
  });

  $$('[data-bind]').forEach((el) => {
    if (el.dataset.bound === '1') return;
    el.dataset.bound = '1';

    const eventName = el.type === 'range' ? 'input' : 'change';
    el.addEventListener(eventName, () => {
      if (!draft) return;
      const key = el.dataset.bind;

      if (key === 'language') {
        changeLanguage(el.value);
        return;
      }

      if (el.type === 'checkbox') draft[key] = el.checked;
      else if (el.type === 'range') {
        draft[key] = Number(el.value);
        updateSlider(el);
        if (key === 'musicVolume') applyMusicVolume();
      } else {
        draft[key] = el.value;
      }

      if (key === 'radioOn') {
        rememberRadio(el.checked);
        if (el.checked) startRadio();
        else stopRadio();
      }
      if (key === 'reduceMotion') {
        document.body.classList.toggle('reduce-motion', Boolean(draft.reduceMotion));
      }
    });

    if (el.type === 'range') updateSlider(el);
  });

  const reset = $('#sheetReset');
  if (reset) reset.addEventListener('click', resetSettingsDraft);
  const save = $('#sheetSave');
  if (save) save.addEventListener('click', saveSettings);
}

function bindAbout() {
  const site = $('#aboutSiteBtn');
  if (site) site.addEventListener('click', () => openExternal(state.site));
  const repo = $('#aboutRepoBtn');
  if (repo) repo.addEventListener('click', () => openExternal(state.trackerRepo));
  const dir = $('#aboutOpenDir');
  if (dir) dir.addEventListener('click', openDownloadsFolder);
  const refresh = $('#aboutRefreshBtn');
  if (refresh) refresh.addEventListener('click', () => refreshAll({ force: true }));
}

function bindLanguage() {
  $$('#langLayer [data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => chooseStartupLanguage(btn.dataset.lang));
  });
}

function bindRadio() {
  const play = $('#radioPlay');
  if (play) play.addEventListener('click', toggleRadio);

  const picker = $('#radioPicker');
  if (picker) picker.addEventListener('click', toggleStationMenu);

  document.addEventListener('pointerdown', (event) => {
    if (!isStationMenuOpen()) return;
    if (!event.target.closest('#radioWrap')) closeStationMenu();
  });
}

function bindShortcuts() {
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape') {
      if (isDialogOpen()) {
        closeDialog();
        return;
      }
      if (isStationMenuOpen()) {
        closeStationMenu({ focus: true });
        return;
      }
      if (activeView) closeSheet();
      return;
    }

    if (event.key === 'F11') {
      event.preventDefault();
      if (IS_DESKTOP) window.portwatch.win.toggleFullscreen();
      else toast(t('toast.windowDesktop'), 'warn');
      return;
    }

    if (typing || isLanguageOpen() || isDialogOpen()) return;

    if (event.key === 'Enter' && !activeView) {
      event.preventDefault();
      openView('race');
      return;
    }

    if (event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      refreshAll({ force: true });
    }
  });
}

function bindSounds() {
  let hovered = null;
  document.addEventListener(
    'pointerover',
    (event) => {
      if (!audio.ctx) return;
      const el = event.target.closest('button, .race-card, .dl-row');
      if (!el || el === hovered) return;
      hovered = el;
      blip({ freq: 1500, dur: 0.025, gain: 0.006, type: 'sine' });
    },
    true
  );
  document.addEventListener(
    'pointerout',
    (event) => {
      const el = event.target.closest('button, .race-card, .dl-row');
      if (el && el === hovered) hovered = null;
    },
    true
  );
  document.addEventListener(
    'click',
    (event) => {
      if (!event.target.closest('button')) return;
      blip({ freq: 760, slide: 1.25, dur: 0.07, gain: 0.011, type: 'triangle' });
    },
    true
  );
}

/* =========================================================================
   BOOT
   ========================================================================= */

async function boot() {
  await loadState();
  setLanguage(state.config.language || 'pt-BR');
  applyI18n();
  applyStateToUI();

  buildStars();
  buildSkylines();
  buildLosSantosCity();
  bindParallax();
  startClock();

  buildStationMenu();
  updateRadioUI();

  bindWindowControls();
  bindNavigation();
  bindHero();
  bindRace();
  bindDownloads();
  bindPlay();
  bindSaves();
  bindSettings();
  bindHardware();
  bindAbout();
  bindUpdate();
  bindLanguage();
  bindShortcuts();
  bindRadio();
  bindSounds();

  if (IS_DESKTOP && window.portwatch.onDownloadProgress) {
    window.portwatch.onDownloadProgress(handleDownloadProgress);
  }
  if (IS_DESKTOP && window.portwatch.onDexnomSetup) {
    window.portwatch.onDexnomSetup(handleDexnomSetup);
  }
  if (IS_DESKTOP && window.portwatch.onDexnomGame) {
    window.portwatch.onDexnomGame(handleDexnomGame);
  }
  if (IS_DESKTOP && window.portwatch.onDexnomMsvc) {
    window.portwatch.onDexnomMsvc(handleDexnomMsvc);
  }
  if (IS_DESKTOP && window.portwatch.onUpdateProgress) {
    window.portwatch.onUpdateProgress(handleUpdateProgress);
  }

  renderRace();
  renderDownloads();
  restartRefreshTimer();
  scheduleUpdateChecks();

  document.body.classList.remove('is-loading');
  document.body.classList.add('ready');

  if (!state.config.language) showLanguageChooser();
  if (state.config.radioOn) {
    startRadio({ quiet: true });
    armAudioUnlock();
  }

  if (IS_DESKTOP) loadDownloads();
  await refreshAll({ force: false, silent: true });

  if (tickTimer) window.clearInterval(tickTimer);
  tickTimer = window.setInterval(() => {
    if (!state.trackerMeta || !state.trackerMeta.updated) return;
    renderHome();
    if (activeView === 'race') renderRace();
  }, 30000);
}

boot();
