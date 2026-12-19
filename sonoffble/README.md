# eWeLink-Remote Gateway (BT-Fix, unofficial)

Variant of the `hassio-ihost-ewelink-remote` add-on 0.3.1 (R5, R5W, S-Mate, S-Mate2).
The original Docker image is left untouched; only the Bluetooth check is replaced at runtime.

*Unofficial – not affiliated with iHost, SONOFF or eWeLink.*

## What is wrong in the original

When you click "Pair", the server asks Home Assistant whether Bluetooth is set to *passive*.
It opens the Bluetooth options form (`POST /api/config/config_entries/options/flow`) and only checks
`data_schema[0].description.suggested_value === true`.

Newer Home Assistant versions changed that form: instead of a `passive` checkbox there is a
`mode` selector (`auto` / `active` / `passive`), so `suggested_value` is now a string such as
`"passive"` and never the boolean `true`. The check is therefore always `false`, the add-on reports
"Bluetooth passive scanning is not enabled", and pairing is blocked even though the mode is *Passive*.

In addition, the original leaves the options form open in Home Assistant on every query (every 60 s).

## What this add-on changes

- `patch/bt-mode.js`: reads `mode` and `passive`, from both `default` and `suggested_value`.
  Bluetooth proxies (`remote_adapters_not_supported`) are still accepted.
- `patch/bluetooth-fix.js`: replaces `HA.queryBluetoothConfig()` at runtime (via `node --require`),
  closes the options form again, and falls back to the original check on any error.
- New option `bluetooth_check`:
  - `passive_or_auto` (default): mode "Passive" or "Automatic" is enough.
  - `passive_only`: only "Passive" is accepted (as in the original).
  - `off`: no mode check (a loaded Bluetooth integration is still required).

## Installation

1. Add this repository in Home Assistant: **Settings → Add-ons → Add-on Store → ⋮ → Repositories**.
2. Install **eWeLink-Remote Gateway (BT-Fix, unofficial)** (it is built locally on your device).
3. Stop and uninstall the original add-on first, otherwise two gateways will run.
4. Start the add-on. The log must show `[bt-fix] Patch for queryBluetoothConfig active ...` and then `Bluetooth OK - ...`.

Devices paired with the original add-on are stored in its own `addon_config` folder
(`node-remote-server`) and are **not** migrated automatically. Copy that folder into the new
add-on's `addon_config` folder, or pair the remotes again.

## License

MIT, see [LICENSE](../LICENSE).
