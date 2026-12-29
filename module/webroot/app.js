import './material.js';
import { MESSAGES, RTL_LOCALES } from './locales.js';

const NODES = [
  '/sys/kernel/bypass_charge/bypass_charging',
  '/sys/class/power_supply/battery/bypass_charging',
];
const NODE_LIST = NODES.map((n) => `'${n}'`).join(' ');
const BATTERY_STATUS = '/sys/class/power_supply/battery/status';
const BATTERY_CAPACITY = '/sys/class/power_supply/battery/capacity';
const STATE_DIR = '/data/adb/bypass-charging';
const STATE_FILE = `${STATE_DIR}/state`;

function detectLocale() {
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

const locale = detectLocale();
const strings = MESSAGES[locale] || MESSAGES.en;
const t = (key) => strings[key] ?? MESSAGES.en[key] ?? key;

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
}

applyStaticTranslations();

const ui = {
  card: document.getElementById('controlCard'),
  switch: document.getElementById('bypassSwitch'),
  refresh: document.getElementById('refreshBtn'),
  stateLabel: document.getElementById('stateLabel'),
  stateTitle: document.getElementById('stateTitle'),
  stateDesc: document.getElementById('stateDesc'),
  capacity: document.getElementById('capacity'),
  batteryStatus: document.getElementById('batteryStatus'),
  nodeState: document.getElementById('nodeState'),
  toast: document.getElementById('toast'),
};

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
  ui.nodeState.textContent = t('missing');
  ui.nodeState.dataset.state = 'error';
  if (ui.switch) ui.switch.selected = false;
  syncControls();
}

function renderError(title, detail) {
  supported = false;
  bypassOn = false;
  ui.card.dataset.state = 'error';
  ui.stateLabel.textContent = t('problem');
  ui.stateTitle.textContent = title;
  ui.stateDesc.textContent = detail;
  ui.capacity.textContent = '—';
  ui.batteryStatus.textContent = '—';
  ui.nodeState.textContent = t('unknown');
  ui.nodeState.dataset.state = 'error';
  if (ui.switch) ui.switch.selected = false;
  syncControls();
}

function renderStatus(fields) {
  if (fields.supported !== '1') {
    renderUnsupported();
    return;
  }

  supported = true;
  bypassOn = fields.bypass === '1';
  ui.card.dataset.state = bypassOn ? 'active' : 'idle';
  ui.capacity.textContent = fields.capacity ? `${fields.capacity}%` : '—';
  ui.batteryStatus.textContent = batteryStatusLabel(fields.battery_status);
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
    renderError(t('mustOpenFromKsu'), t('bridgeMissingDesc'));
    return;
  }
  const result = await exec(STATUS_CMD);
  if (result.errno !== 0) {
    renderError(t('readFailed'), result.stderr.trim() || t('shellFailed'));
    return;
  }
  renderStatus(parseFields(result.stdout));
}

async function runBusy(task) {
  if (busy) return;
  busy = true;
  syncControls();
  try {
    await task();
  } catch (error) {
    renderError(t('unexpectedError'), error && error.message ? error.message : String(error));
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

runBusy(async () => {
  await loadStatus();
});
