'use strict';

/**
 * Evaluation of Home Assistant's Bluetooth options form.
 *
 * Older HA:  data_schema[0] = { name: 'passive', description: { suggested_value: true|false } }
 * Newer HA:  data_schema[0] = { name: 'mode', default: 'auto'|'active'|'passive',
 *              description: { suggested_value: 'auto'|'active'|'passive' }, selector: {...} }
 *
 * The original add-on only knew the old form (suggested_value === true) and therefore
 * always reported "Passive scanning is not enabled" on newer HA versions.
 */

const MODE_FIELD_NAMES = ['mode', 'passive'];

/** @returns {'passive'|'active'|'auto'|null} */
function normalizeMode(value) {
  if (value === true) return 'passive';
  if (value === false) return 'active';
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  if (v === 'passive' || v === 'true') return 'passive';
  if (v === 'active' || v === 'false') return 'active';
  if (v === 'auto') return 'auto';
  return null;
}

/** Reads the currently stored scan mode from the serialized data_schema. */
function extractMode(dataSchema) {
  if (!Array.isArray(dataSchema)) return null;
  const field = dataSchema.find((f) => f && MODE_FIELD_NAMES.includes(f.name));
  if (!field) return null;
  const suggested = field.description ? field.description.suggested_value : undefined;
  const raw = suggested !== undefined && suggested !== null ? suggested : field.default;
  return normalizeMode(raw);
}

/**
 * Evaluates the response of POST /api/config/config_entries/options/flow.
 *
 * @param {object} flow          Response body from Home Assistant
 * @param {boolean} acceptAuto   true: mode "auto" counts as sufficient
 * @returns {{ ok: boolean, mode: string|null, reason: string }}
 */
function evaluateOptionsFlow(flow, acceptAuto) {
  if (!flow || typeof flow !== 'object') {
    return { ok: false, mode: null, reason: 'no response from the options form' };
  }

  if (flow.type === 'abort') {
    if (flow.reason === 'remote_adapters_not_supported') {
      // Bluetooth proxy / remote scanner: HA offers no option here.
      return { ok: true, mode: 'remote', reason: 'remote adapter (Bluetooth proxy)' };
    }
    if (flow.reason === 'local_adapters_no_passive_support') {
      return {
        ok: false,
        mode: 'unsupported',
        reason: 'local adapter does not support passive scanning',
      };
    }
    return { ok: false, mode: null, reason: `options form aborted (${flow.reason})` };
  }

  const mode = extractMode(flow.data_schema);
  if (mode === 'passive') return { ok: true, mode, reason: 'mode "passive"' };
  if (mode === 'auto' && acceptAuto) return { ok: true, mode, reason: 'mode "auto" (allowed)' };
  if (mode === null) {
    return { ok: false, mode, reason: 'scan mode not found in the options form' };
  }
  return { ok: false, mode, reason: `mode "${mode}" (expected: passive)` };
}

module.exports = { normalizeMode, extractMode, evaluateOptionsFlow };
