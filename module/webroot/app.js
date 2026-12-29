import './material.js';
import { MESSAGES, RTL_LOCALES } from './locales.js';

const NODES = [
  '/sys/kernel/bypass_charge/bypass_charging',
  '/sys/class/power_supply/battery/bypass_charging',
];
const NODE_LIST = NODES.map((n) => `'${n}'`).join(' ');
const BATTERY_STATUS = '/sys/class/power_supply/battery/status';
const BATTERY_CAPACITY = '/sys/class/power_supply/battery/capacity';
const BATTERY_TEMP = '/sys/class/power_supply/battery/temp';
const CURRENT_NODES = [
  '/sys/class/power_supply/battery/current_now',
  '/sys/class/power_supply/current_now',
];
const CURRENT_LIST = CURRENT_NODES.map((n) => `'${n}'`).join(' ');
const STATE_DIR = '/data/adb/bypass-charging';
const STATE_FILE = `${STATE_DIR}/state`;

const LANG_KEY = 'bp.lang';
const COLOR_KEY = 'bp.color';
const BG_KEY = 'bp.bg';

const PALETTES = {
  orange: { h: 25, s: 85, label: 'colorOrange' },
  blue: { h: 218, s: 80, label: 'colorBlue' },
  green: { h: 142, s: 60, label: 'colorGreen' },
  purple: { h: 280, s: 65, label: 'colorPurple' },
  pink: { h: 330, s: 70, label: 'colorPink' },
  teal: { h: 178, s: 60, label: 'colorTeal' },
  monet: { label: 'colorMonet' },
};

const BACKGROUNDS = {
  default: { h: 25, s: 60, label: 'bgDefault' },
  neutral: { h: 0, s: 0, label: 'bgNeutral' },
  blue: { h: 218, s: 28, label: 'colorBlue' },
  green: { h: 142, s: 22, label: 'colorGreen' },
  purple: { h: 280, s: 26, label: 'colorPurple' },
  pink: { h: 330, s: 28, label: 'colorPink' },
};

function readSetting(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value || fallback;
  } catch {
    return fallback;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable; keep in-memory */
  }
}

let langPref = readSetting(LANG_KEY, 'system');
if (langPref !== 'system' && !Object.prototype.hasOwnProperty.call(MESSAGES, langPref)) {
  langPref = 'system';
}
let colorPref = readSetting(COLOR_KEY, 'monet');
if (!Object.prototype.hasOwnProperty.call(PALETTES, colorPref)) {
  colorPref = 'monet';
}
let bgPref = readSetting(BG_KEY, 'default');
if (!Object.prototype.hasOwnProperty.call(BACKGROUNDS, bgPref)) {
  bgPref = 'default';
}

function systemLocale() {
  const tags = [navigator.language, ...(Array.isArray(navigator.languages) ? navigator.languages : [])]
    .filter(Boolean)
    .map((tag) => String(tag).replace('_', '-').toLowerCase());
  for (const tag of tags) {
    const [base, ...rest] = tag.split('-');
    if (base === 'zh') {
      if (rest.includes('hk') || rest.includes('mo')) return 'zh-HK';
      if (rest.includes('tw') || rest.includes('hant')) return 'zh-TW';
      return 'zh-CN';
    }
    if (base === 'pt' && rest.includes('br')) return 'pt-BR';
    const mapped = base === 'in' ? 'id' : base === 'iw' ? 'he' : base === 'tl' ? 'fil' : base;
    if (Object.prototype.hasOwnProperty.call(MESSAGES, mapped)) return mapped;
  }
  return 'en';
}

let locale = langPref === 'system' ? systemLocale() : langPref;

function t(key) {
  const strings = MESSAGES[locale] || MESSAGES.en;
  return strings[key] ?? MESSAGES.en[key] ?? key;
}

function applyPalette(name) {
  const root = document.documentElement;
  const vars = [
    '--md-sys-color-primary', '--md-sys-color-on-primary',
    '--md-sys-color-primary-container', '--md-sys-color-on-primary-container',
    '--md-sys-color-secondary', '--md-sys-color-on-secondary',
    '--md-sys-color-secondary-container', '--md-sys-color-on-secondary-container',
    '--md-sys-color-tertiary', '--md-sys-color-on-tertiary',
    '--md-sys-color-tertiary-container', '--md-sys-color-on-tertiary-container',
    '--md-sys-color-inverse-primary',
  ];
  if (name === 'monet') {
    vars.forEach((v) => root.style.removeProperty(v));
    root.dataset.color = 'monet';
    return;
  }
  delete root.dataset.color;
  const palette = PALETTES[name];
  if (!palette || name === 'orange') {
    vars.forEach((v) => root.style.removeProperty(v));
    return;
  }
  const { h, s } = palette;
  const t3 = (h + 50) % 360;
  const set = (name, light, dark) => root.style.setProperty(`--md-sys-color-${name}`, `light-dark(${light}, ${dark})`);
  set('primary', `hsl(${h} ${s}% 40%)`, `hsl(${h} ${Math.round(s * 0.75)}% 78%)`);
  set('on-primary', '#ffffff', `hsl(${h} ${Math.round(s * 0.6)}% 22%)`);
  set('primary-container', `hsl(${h} ${Math.round(s * 0.85)}% 90%)`, `hsl(${h} ${Math.round(s * 0.6)}% 32%)`);
  set('on-primary-container', `hsl(${h} ${Math.round(s * 0.7)}% 20%)`, `hsl(${h} ${Math.round(s * 0.7)}% 90%)`);
  set('secondary', `hsl(${h} 22% 42%)`, `hsl(${h} 22% 80%)`);
  set('on-secondary', '#ffffff', `hsl(${h} 22% 24%)`);
  set('secondary-container', `hsl(${h} 24% 90%)`, `hsl(${h} 20% 30%)`);
  set('on-secondary-container', `hsl(${h} 24% 20%)`, `hsl(${h} 22% 90%)`);
  set('tertiary', `hsl(${t3} ${Math.round(s * 0.6)}% 42%)`, `hsl(${t3} ${Math.round(s * 0.55)}% 78%)`);
  set('on-tertiary', '#ffffff', `hsl(${t3} 30% 26%)`);
  set('tertiary-container', `hsl(${t3} ${Math.round(s * 0.55)}% 88%)`, `hsl(${t3} 35% 30%)`);
  set('on-tertiary-container', `hsl(${t3} ${Math.round(s * 0.5)}% 20%)`, `hsl(${t3} 40% 90%)`);
  set('inverse-primary', `hsl(${h} ${s}% 78%)`, `hsl(${h} ${s}% 40%)`);
}

applyPalette(colorPref);

function applyBackground(name) {
  const root = document.documentElement;
  const vars = [
    '--md-sys-color-surface', '--md-sys-color-on-surface',
    '--md-sys-color-surface-variant', '--md-sys-color-on-surface-variant',
    '--md-sys-color-outline', '--md-sys-color-outline-variant',
    '--md-sys-color-surface-container-lowest', '--md-sys-color-surface-container-low',
    '--md-sys-color-surface-container', '--md-sys-color-surface-container-high',
    '--md-sys-color-surface-container-highest', '--md-sys-color-surface-dim',
    '--md-sys-color-surface-bright', '--md-sys-color-inverse-surface',
    '--md-sys-color-inverse-on-surface',
  ];
  const preset = BACKGROUNDS[name];
  if (!preset || name === 'default') {
    vars.forEach((v) => root.style.removeProperty(v));
    return;
  }
  const { h, s } = preset;
  const set = (n, light, dark) => root.style.setProperty(`--md-sys-color-${n}`, `light-dark(${light}, ${dark})`);
  set('surface', `hsl(${h} ${s}% 97%)`, `hsl(${h} ${Math.round(s * 0.6)}% 10%)`);
  set('on-surface', `hsl(${h} ${Math.min(s, 18)}% 12%)`, `hsl(${h} ${Math.min(s, 14)}% 90%)`);
  set('surface-variant', `hsl(${h} ${s}% 90%)`, `hsl(${h} ${Math.round(s * 0.7)}% 30%)`);
  set('on-surface-variant', `hsl(${h} ${Math.min(s, 14)}% 33%)`, `hsl(${h} ${Math.min(s, 12)}% 80%)`);
  set('outline', `hsl(${h} ${Math.min(s, 12)}% 52%)`, `hsl(${h} ${Math.min(s, 10)}% 62%)`);
  set('outline-variant', `hsl(${h} ${Math.round(s * 0.7)}% 82%)`, `hsl(${h} ${Math.round(s * 0.7)}% 30%)`);
  set('surface-container-lowest', `hsl(${h} ${s}% 99%)`, `hsl(${h} ${Math.round(s * 0.7)}% 7%)`);
  set('surface-container-low', `hsl(${h} ${s}% 96%)`, `hsl(${h} ${Math.round(s * 0.7)}% 12%)`);
  set('surface-container', `hsl(${h} ${s}% 94%)`, `hsl(${h} ${Math.round(s * 0.7)}% 14%)`);
  set('surface-container-high', `hsl(${h} ${s}% 92%)`, `hsl(${h} ${Math.round(s * 0.7)}% 18%)`);
  set('surface-container-highest', `hsl(${h} ${s}% 90%)`, `hsl(${h} ${Math.round(s * 0.7)}% 22%)`);
  set('surface-dim', `hsl(${h} ${s}% 86%)`, `hsl(${h} ${Math.round(s * 0.6)}% 10%)`);
  set('surface-bright', `hsl(${h} ${s}% 99%)`, `hsl(${h} ${Math.round(s * 0.7)}% 26%)`);
  set('inverse-surface', `hsl(${h} ${Math.min(s, 12)}% 20%)`, `hsl(${h} ${Math.min(s, 12)}% 90%)`);
  set('inverse-on-surface', `hsl(${h} ${s}% 95%)`, `hsl(${h} ${Math.min(s, 14)}% 20%)`);
}

applyBackground(bgPref);

const ui = {
  card: document.getElementById('controlCard'),
  switch: document.getElementById('bypassSwitch'),
  refresh: document.getElementById('refreshBtn'),
  stateLabel: document.getElementById('stateLabel'),
  stateTitle: document.getElementById('stateTitle'),
  stateDesc: document.getElementById('stateDesc'),
  capacity: document.getElementById('capacity'),
  batteryStatus: document.getElementById('batteryStatus'),
  temperature: document.getElementById('temperature'),
  currentNow: document.getElementById('currentNow'),
  nodeState: document.getElementById('nodeState'),
  toast: document.getElementById('toast'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsDialog: document.getElementById('settingsDialog'),
  settingsDone: document.getElementById('settingsDone'),
  languageSelect: document.getElementById('languageSelect'),
  colorSwatches: document.getElementById('colorSwatches'),
  backgroundSwatches: document.getElementById('backgroundSwatches'),
};

function languageName(code) {
  try {
    const names = new Intl.DisplayNames([code], { type: 'language' });
    return names.of(code) || code;
  } catch {
    return code;
  }
}

function buildLanguageSelect() {
  if (!ui.languageSelect) return;
  ui.languageSelect.innerHTML = '';
  const addOption = (value, label, selected) => {
    const option = document.createElement('md-select-option');
    option.value = value;
    option.setAttribute('headline', label);
    const text = document.createElement('span');
    text.setAttribute('slot', 'headline');
    text.textContent = label;
    option.appendChild(text);
    if (selected) option.selected = true;
    ui.languageSelect.appendChild(option);
  };
  addOption('system', t('languageSystem'), langPref === 'system');
  for (const code of Object.keys(MESSAGES)) {
    addOption(code, languageName(code), langPref === code);
  }
  ui.languageSelect.value = langPref;
}

function buildColorSwatches() {
  if (!ui.colorSwatches) return;
  ui.colorSwatches.innerHTML = '';
  for (const [name, palette] of Object.entries(PALETTES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.dataset.color = name;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', name === colorPref ? 'true' : 'false');
    btn.setAttribute('aria-label', t(palette.label));
    btn.title = t(palette.label);
    if (name === 'monet') {
      btn.classList.add('monet');
    } else {
      btn.style.setProperty('--sw-h', palette.h);
      btn.style.setProperty('--sw-s', `${palette.s}%`);
    }
    btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg>';
    btn.addEventListener('click', () => {
      colorPref = name;
      writeSetting(COLOR_KEY, name);
      applyPalette(name);
      buildColorSwatches();
    });
    ui.colorSwatches.appendChild(btn);
  }
}

function buildBackgroundSwatches() {
  if (!ui.backgroundSwatches) return;
  ui.backgroundSwatches.innerHTML = '';
  for (const [name, preset] of Object.entries(BACKGROUNDS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch bg';
    btn.dataset.bg = name;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', name === bgPref ? 'true' : 'false');
    btn.setAttribute('aria-label', t(preset.label));
    btn.title = t(preset.label);
    btn.style.setProperty('--sw-h', preset.h);
    btn.style.setProperty('--sw-s', `${preset.s}%`);
    btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg>';
    btn.addEventListener('click', () => {
      bgPref = name;
      writeSetting(BG_KEY, name);
      applyBackground(name);
      buildBackgroundSwatches();
    });
    ui.backgroundSwatches.appendChild(btn);
  }
}

function applyStaticTranslations() {
  document.documentElement.lang = locale;
  document.documentElement.dir = RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
  });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => {
    el.setAttribute('label', t(el.dataset.i18nLabel));
  });
}

let lastFields = null;
let lastError = null;

function setLanguage(pref) {
  langPref = pref === 'system' || Object.prototype.hasOwnProperty.call(MESSAGES, pref) ? pref : 'system';
  writeSetting(LANG_KEY, langPref);
  locale = langPref === 'system' ? systemLocale() : langPref;
  buildLanguageSelect();
  buildColorSwatches();
  buildBackgroundSwatches();
  applyStaticTranslations();
  if (lastFields) renderStatus(lastFields);
  else if (lastError) renderError(lastError.titleKey, lastError.detailKey, lastError.detail);
}

buildLanguageSelect();
buildColorSwatches();
buildBackgroundSwatches();
applyStaticTranslations();

const bridge = typeof ksu !== 'undefined' && typeof ksu.exec === 'function';
let supported = false;
let bypassOn = false;
let busy = false;
let seq = 0;
let toastTimer;

const STATUS_CMD = [
  `for node in ${NODE_LIST}; do`,
  '  [ -e "$node" ] && break',
  '  node=',
  'done',
  'if [ -n "$node" ]; then',
  "  printf 'supported=1\\n'",
  "  printf 'bypass=%s\\n' \"$(cat \"$node\" 2>/dev/null)\"",
  "  printf 'node_path=%s\\n' \"$node\"",
  `  printf 'battery_status=%s\\n' "$(cat ${BATTERY_STATUS} 2>/dev/null)"`,
  `  printf 'capacity=%s\\n' "$(cat ${BATTERY_CAPACITY} 2>/dev/null)"`,
  `  printf 'temp=%s\\n' "$(cat ${BATTERY_TEMP} 2>/dev/null)"`,
  '  cpath=',
  `  for p in ${CURRENT_LIST}; do [ -e "$p" ] && { cpath=$p; break; }; done`,
  `  if [ -n "$cpath" ]; then printf 'current_now=%s\\n' "$(cat "$cpath" 2>/dev/null)"; fi`,
  'else',
  "  printf 'supported=0\\n'",
  'fi',
].join('\n');

function writeCommand(enable) {
  const value = enable ? '1' : '0';
  return [
    `for node in ${NODE_LIST}; do`,
    '  [ -e "$node" ] && break',
    '  node=',
    'done',
    '[ -n "$node" ] || { echo "Node bypass tidak ditemukan." >&2; exit 2; }',
    `echo ${value} > "$node" 2>/dev/null || { echo "Gagal menulis node bypass." >&2; exit 3; }`,
    `mkdir -p ${STATE_DIR} 2>/dev/null || { echo "Gagal membuat direktori state." >&2; exit 4; }`,
    `echo ${value} > ${STATE_FILE} 2>/dev/null || { echo "Gagal menyimpan state boot." >&2; exit 5; }`,
  ].join('\n');
}

function exec(cmd) {
  return new Promise((resolve) => {
    if (!bridge) {
      resolve({ errno: 127, stdout: '', stderr: t('bridgeUnavailable') });
      return;
    }

    const key = `_bp_cb_${Date.now()}_${++seq}`;
    let settled = false;
    let timer;

    const finish = (errno, stdout, stderr) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete window[key];
      const code = Number(errno);
      resolve({
        errno: Number.isFinite(code) ? code : 1,
        stdout: stdout || '',
        stderr: stderr || '',
      });
    };

    window[key] = finish;
    timer = setTimeout(() => finish(124, '', t('shellTimeout')), 8000);

    try {
      ksu.exec(cmd, '{}', key);
    } catch (error) {
      finish(1, '', error && error.message ? error.message : String(error));
    }
  });
}

function parseFields(text) {
  const fields = {};
  for (const line of String(text).split('\n')) {
    const eq = line.indexOf('=');
    if (eq > 0) fields[line.slice(0, eq)] = line.slice(eq + 1);
  }
  return fields;
}

function formatTemperature(raw) {
  const n = Number(String(raw ?? '').trim());
  if (!String(raw ?? '').trim() || !Number.isFinite(n)) return '—';
  return (n / 10).toFixed(1);
}

function formatCurrent(raw) {
  const n = Number(String(raw ?? '').trim());
  if (!String(raw ?? '').trim() || !Number.isFinite(n)) return '—';
  const ma = Math.abs(n) / 1000;
  return Number.isInteger(ma) ? String(ma) : ma.toFixed(1);
}

function batteryStatusLabel(raw) {
  const labels = {
    Charging: t('batteryCharging'),
    Discharging: t('batteryNotCharging'),
    'Not charging': t('batteryNotCharging'),
    Full: t('batteryFull'),
  };
  return labels[raw] || raw || '—';
}

function writeError(result) {
  const keys = { 2: 'errNodeMissing', 3: 'errWriteNode', 4: 'errStateDir', 5: 'errSaveState' };
  const key = keys[result.errno];
  return key ? t(key) : (result.stderr.trim() || t('changeFailed'));
}

function showToast(message) {
  if (!ui.toast) return;
  ui.toast.textContent = message;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 3200);
}

function syncControls() {
  const switchOff = busy || !supported || !bridge;
  if (ui.switch) {
    ui.switch.disabled = switchOff;
    ui.switch.toggleAttribute('disabled', switchOff);
    ui.switch.setAttribute('aria-busy', busy ? 'true' : 'false');
  }
  if (ui.refresh) {
    ui.refresh.disabled = busy;
    ui.refresh.toggleAttribute('disabled', busy);
    ui.refresh.classList.toggle('is-busy', busy);
    ui.refresh.setAttribute('aria-busy', busy ? 'true' : 'false');
  }
}

function renderUnsupported() {
  supported = false;
  bypassOn = false;
  ui.card.dataset.state = 'unsupported';
  ui.stateLabel.textContent = t('unavailable');
  ui.stateTitle.textContent = t('nodeMissingTitle');
  ui.stateDesc.textContent = t('nodeMissingDesc');
  ui.capacity.textContent = '—';
  ui.batteryStatus.textContent = '—';
  if (ui.temperature) ui.temperature.textContent = '—';
  if (ui.currentNow) ui.currentNow.textContent = '—';
  ui.nodeState.textContent = t('missing');
  ui.nodeState.dataset.state = 'error';
  if (ui.switch) ui.switch.selected = false;
  syncControls();
}

function renderError(titleKey, detailKey, detail) {
  lastError = { titleKey, detailKey, detail };
  supported = false;
  bypassOn = false;
  ui.card.dataset.state = 'error';
  ui.stateLabel.textContent = t('problem');
  ui.stateTitle.textContent = t(titleKey);
  ui.stateDesc.textContent = detail || (detailKey ? t(detailKey) : '');
  ui.capacity.textContent = '—';
  ui.batteryStatus.textContent = '—';
  if (ui.temperature) ui.temperature.textContent = '—';
  if (ui.currentNow) ui.currentNow.textContent = '—';
  ui.nodeState.textContent = t('unknown');
  ui.nodeState.dataset.state = 'error';
  if (ui.switch) ui.switch.selected = false;
  syncControls();
}

function renderStatus(fields) {
  lastFields = fields;
  if (fields.supported !== '1') {
    renderUnsupported();
    return;
  }

  supported = true;
  bypassOn = fields.bypass === '1';
  ui.card.dataset.state = bypassOn ? 'active' : 'idle';
  ui.capacity.textContent = fields.capacity ? `${fields.capacity}%` : '—';
  ui.batteryStatus.textContent = batteryStatusLabel(fields.battery_status);
  if (ui.temperature) ui.temperature.textContent = formatTemperature(fields.temp);
  if (ui.currentNow) ui.currentNow.textContent = formatCurrent(fields.current_now);
  ui.nodeState.textContent = t('present');
  ui.nodeState.dataset.state = 'ok';
  ui.stateLabel.textContent = bypassOn ? t('activeLabel') : t('inactiveLabel');
  ui.stateTitle.textContent = bypassOn ? t('activeTitle') : t('inactiveTitle');
  ui.stateDesc.textContent = bypassOn ? t('activeDesc') : t('inactiveDesc');
  if (ui.switch) ui.switch.selected = bypassOn;
  syncControls();
}

async function loadStatus() {
  if (!bridge) {
    renderError('mustOpenFromKsu', 'bridgeMissingDesc');
    return;
  }
  const result = await exec(STATUS_CMD);
  if (result.errno !== 0) {
    renderError('readFailed', 'shellFailed', result.stderr.trim());
    return;
  }
  renderStatus(parseFields(result.stdout));
}

let pollBusy = false;

async function pollStatus() {
  if (!bridge || busy || pollBusy || document.hidden) return;
  pollBusy = true;
  try {
    const result = await exec(STATUS_CMD);
    if (result.errno === 0) renderStatus(parseFields(result.stdout));
  } finally {
    pollBusy = false;
  }
}

const POLL_MS = 1000;
setInterval(pollStatus, POLL_MS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) pollStatus();
});

async function runBusy(task) {
  if (busy) return;
  busy = true;
  syncControls();
  try {
    await task();
  } catch (error) {
    renderError('unexpectedError', null, error && error.message ? error.message : String(error));
  } finally {
    busy = false;
    syncControls();
  }
}

ui.switch.addEventListener('change', () => {
  const enable = Boolean(ui.switch.selected);
  if (busy) {
    ui.switch.selected = bypassOn;
    return;
  }
  runBusy(async () => {
    ui.stateLabel.textContent = t('applying');
    ui.stateTitle.textContent = enable ? t('enabling') : t('disabling');
    ui.stateDesc.textContent = t('writing');
    const result = await exec(writeCommand(enable));
    const ok = result.errno === 0;
    showToast(ok ? (enable ? t('enabledToast') : t('disabledToast')) : writeError(result));
    await loadStatus();
  });
});

ui.refresh.addEventListener('click', () => {
  runBusy(async () => {
    ui.stateLabel.textContent = t('checking');
    ui.stateTitle.textContent = t('refreshingTitle');
    ui.stateDesc.textContent = t('refreshingDesc');
    await loadStatus();
  });
});

if (ui.settingsBtn && ui.settingsDialog) {
  ui.settingsBtn.addEventListener('click', () => {
    ui.settingsDialog.show();
  });
}
if (ui.settingsDone && ui.settingsDialog) {
  ui.settingsDone.addEventListener('click', () => {
    ui.settingsDialog.close();
  });
}
if (ui.languageSelect) {
  ui.languageSelect.addEventListener('change', () => {
    setLanguage(ui.languageSelect.value);
  });
}

runBusy(async () => {
  await loadStatus();
});
