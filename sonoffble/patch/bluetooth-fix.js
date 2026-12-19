'use strict';

/**
 * Loaded via `node --require` BEFORE the actual server.
 *
 * Replaces HA.prototype.queryBluetoothConfig() of the original server
 * (/app/server/src/ha.js). The original:
 *   - only read data_schema[0].description.suggested_value === true  -> newer HA returns
 *     { name: 'mode', default: 'passive' } instead  => the check always failed
 *   - left one options flow open in HA per query (every 60 s)
 *
 * The new version reads the mode correctly, aborts the flow again, and falls back to the
 * original function on any error.
 */

const Module = require('module');
const path = require('path');
const { evaluateOptionsFlow } = require('./bt-mode');

const OPTIONS_FILE = '/data/options.json';
const REQUEST_TIMEOUT_MS = 10000;
const TAG = '[bt-fix]';

let logger = null;
function log() {
  if (!logger) {
    try {
      const mod = require('/app/server/src/common/logger');
      logger = mod.default || mod;
    } catch (e) {
      logger = console;
    }
  }
  return logger;
}
function info(...a) { (log().info || console.log).apply(log(), [TAG, ...a]); }
function warn(...a) { (log().warn || console.warn).apply(log(), [TAG, ...a]); }
function error(...a) { (log().error || console.error).apply(log(), [TAG, ...a]); }

/** bluetooth_check: passive_or_auto (default) | passive_only | off */
function readCheckMode() {
  try {
    const opts = JSON.parse(require('fs').readFileSync(OPTIONS_FILE, 'utf8'));
    const v = opts && opts.bluetooth_check;
    if (v === 'passive_only' || v === 'off' || v === 'passive_or_auto') return v;
  } catch (e) {
    // File missing / invalid -> default
  }
  return 'passive_or_auto';
}

let lastSummary = '';
function logOnChange(summary, level) {
  if (summary === lastSummary) return;
  lastSummary = summary;
  (level === 'warn' ? warn : info)(summary);
}

async function checkEntry(axios, base, headers, entryId, acceptAuto) {
  let flow = null;
  try {
    const res = await axios.post(
      `${base}/api/config/config_entries/options/flow`,
      { handler: entryId, show_advanced_options: false },
      { headers, timeout: REQUEST_TIMEOUT_MS },
    );
    flow = res.data;
    return evaluateOptionsFlow(flow, acceptAuto);
  } finally {
    // Close the open flow again, otherwise flows pile up in HA.
    if (flow && flow.type === 'form' && flow.flow_id) {
      try {
        await axios.delete(`${base}/api/config/config_entries/options/flow/${flow.flow_id}`, {
          headers,
          timeout: REQUEST_TIMEOUT_MS,
        });
      } catch (e) {
        warn('Could not abort options flow:', e.message);
      }
    }
  }
}

async function queryBluetoothConfig(ha) {
  const axios = require('axios');
  const base = ha.options.haConfig.supervisorUrl;
  const headers = ha.createHttpHeaders();
  const checkMode = readCheckMode();

  const result = { isHaveBluetoothHardwareInfo: false, isConfigBluetoothPassiveScanning: false };

  const res = await axios.get(`${base}/api/config/config_entries/entry`, {
    headers,
    params: { domain: 'bluetooth' },
    timeout: REQUEST_TIMEOUT_MS,
  });
  const entries = Array.isArray(res.data) ? res.data : [];
  const loaded = entries.filter(
    (e) => e && e.domain === 'bluetooth' && e.state === 'loaded' && e.entry_id,
  );

  if (loaded.length === 0) {
    logOnChange('No loaded Bluetooth integration found.', 'warn');
    return result;
  }
  result.isHaveBluetoothHardwareInfo = true;

  if (checkMode === 'off') {
    result.isConfigBluetoothPassiveScanning = true;
    logOnChange('Passive-scan check is disabled (bluetooth_check: off).');
    return result;
  }

  const acceptAuto = checkMode === 'passive_or_auto';
  const verdicts = [];
  for (const entry of loaded) {
    let verdict;
    try {
      verdict = await checkEntry(axios, base, headers, entry.entry_id, acceptAuto);
    } catch (e) {
      verdict = { ok: false, mode: null, reason: `query failed: ${e.message}` };
    }
    verdicts.push(`${entry.title || entry.entry_id}: ${verdict.reason}`);
    if (verdict.ok) {
      result.isConfigBluetoothPassiveScanning = true;
      logOnChange(`Bluetooth OK - ${verdicts[verdicts.length - 1]}`);
      return result;
    }
  }

  logOnChange(
    `Bluetooth passive scanning not detected - ${verdicts.join(' | ')}. ` +
      'In HA, go to Bluetooth > Configure and set the scan mode to "Passive" ' +
      '(or set the add-on option bluetooth_check to "off").',
    'warn',
  );
  return result;
}

function installPatch(HA) {
  const original = HA.prototype.queryBluetoothConfig;
  HA.prototype.queryBluetoothConfig = async function patchedQueryBluetoothConfig() {
    try {
      return await queryBluetoothConfig(this);
    } catch (e) {
      error('New check failed, using the original check:', e.message);
      return original.call(this);
    }
  };
  info('Patch for queryBluetoothConfig active (bluetooth_check=' + readCheckMode() + ').');
}

let patched = false;
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  const exported = originalLoad.apply(this, arguments);
  if (!patched && typeof request === 'string' && /(^|[\\/])ha(\.js)?$/.test(request)) {
    try {
      const resolved = Module._resolveFilename(request, parent, isMain);
      if (path.basename(resolved) === 'ha.js' && path.basename(path.dirname(resolved)) === 'src') {
        const HA = exported && (exported.default || exported);
        if (HA && HA.prototype && typeof HA.prototype.queryBluetoothConfig === 'function') {
          installPatch(HA);
          patched = true;
        }
      }
    } catch (e) {
      // different module named "ha" -> ignore
    }
  }
  return exported;
};

setTimeout(() => {
  if (!patched) console.error(TAG, 'WARNING: ha.js not found, patch NOT active.');
}, 60000).unref();
