import './material.js';

const NODE = '/sys/class/power_supply/battery/bypass_charging';
const BATTERY_STATUS = '/sys/class/power_supply/battery/status';
const BATTERY_CAPACITY = '/sys/class/power_supply/battery/capacity';
const STATE_DIR = '/data/adb/bypass-charging';
const STATE_FILE = `${STATE_DIR}/state`;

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
  `node=${NODE}`,
  'if [ -e "$node" ]; then',
  "  printf 'supported=1\\n'",
  "  printf 'bypass=%s\\n' \"$(cat \"$node\" 2>/dev/null)\"",
  `  printf 'battery_status=%s\\n' "$(cat ${BATTERY_STATUS} 2>/dev/null)"`,
  `  printf 'capacity=%s\\n' "$(cat ${BATTERY_CAPACITY} 2>/dev/null)"`,
  'else',
  "  printf 'supported=0\\n'",
  'fi',
].join('\n');

function writeCommand(enable) {
  const value = enable ? '1' : '0';
  return [
    `node=${NODE}`,
    '[ -e "$node" ] || { echo "Node bypass tidak ditemukan." >&2; exit 2; }',
    `echo ${value} > "$node" 2>/dev/null || { echo "Gagal menulis node bypass." >&2; exit 3; }`,
    `mkdir -p ${STATE_DIR} 2>/dev/null || { echo "Gagal membuat direktori state." >&2; exit 4; }`,
    `echo ${value} > ${STATE_FILE} 2>/dev/null || { echo "Gagal menyimpan state boot." >&2; exit 5; }`,
  ].join('\n');
}

function exec(cmd) {
  return new Promise((resolve) => {
    if (!bridge) {
      resolve({ errno: 127, stdout: '', stderr: 'Bridge WebUI KernelSU tidak tersedia.' });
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
    timer = setTimeout(() => finish(124, '', 'Perintah shell timeout.'), 8000);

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
    Charging: 'Mengisi',
    Discharging: 'Tidak mengisi',
    'Not charging': 'Tidak mengisi',
    Full: 'Penuh',
  };
  return labels[raw] || raw || '—';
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
  ui.stateLabel.textContent = 'Tidak tersedia';
  ui.stateTitle.textContent = 'Node bypass tidak ditemukan';
  ui.stateDesc.textContent = 'Flash kernel dengan patch bypass charging, lalu reboot.';
  ui.capacity.textContent = '—';
  ui.batteryStatus.textContent = '—';
  ui.nodeState.textContent = 'Tidak ada';
  ui.nodeState.dataset.state = 'error';
  if (ui.switch) ui.switch.selected = false;
  syncControls();
}

function renderError(title, detail) {
  supported = false;
  bypassOn = false;
  ui.card.dataset.state = 'error';
  ui.stateLabel.textContent = 'Kendala';
  ui.stateTitle.textContent = title;
  ui.stateDesc.textContent = detail;
  ui.capacity.textContent = '—';
  ui.batteryStatus.textContent = '—';
  ui.nodeState.textContent = 'Tidak diketahui';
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
  ui.nodeState.textContent = 'Terpasang';
  ui.nodeState.dataset.state = 'ok';
  ui.stateLabel.textContent = bypassOn ? 'Bypass aktif' : 'Bypass nonaktif';
  ui.stateTitle.textContent = bypassOn ? 'Baterai tidak diisi' : 'Pengisian normal';
  ui.stateDesc.textContent = bypassOn
    ? 'Input USB tetap online. Pengisian utama dan SMB1355 paralel dimatikan.'
    : 'Kernel memakai jalur pengisian bawaan saat USB tersambung.';
  if (ui.switch) ui.switch.selected = bypassOn;
  syncControls();
}

async function loadStatus() {
  if (!bridge) {
    renderError('WebUI harus dibuka dari KernelSU', 'Bridge ksu tidak terdeteksi. Buka modul ini dari KernelSU Manager.');
    return;
  }
  const result = await exec(STATUS_CMD);
  if (result.errno !== 0) {
    renderError('Gagal membaca status', result.stderr.trim() || 'Perintah shell gagal.');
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
    renderError('Terjadi kesalahan', error && error.message ? error.message : String(error));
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
    ui.stateLabel.textContent = 'Menerapkan';
    ui.stateTitle.textContent = enable ? 'Mengaktifkan bypass…' : 'Menonaktifkan bypass…';
    ui.stateDesc.textContent = 'Menulis node kernel dan menyimpan state boot.';
    const result = await exec(writeCommand(enable));
    const ok = result.errno === 0;
    showToast(ok
      ? (enable ? 'Bypass charging aktif' : 'Bypass charging nonaktif')
      : (result.stderr.trim() || 'Gagal mengubah bypass charging.'));
    await loadStatus();
  });
});

ui.refresh.addEventListener('click', () => {
  runBusy(async () => {
    ui.stateLabel.textContent = 'Memeriksa';
    ui.stateTitle.textContent = 'Menyegarkan status…';
    ui.stateDesc.textContent = 'Membaca node kernel dan status baterai.';
    await loadStatus();
  });
});

runBusy(async () => {
  await loadStatus();
});
