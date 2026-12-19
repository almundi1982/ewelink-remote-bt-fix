# eWeLink-Remote Gateway – Bluetooth fix (unofficial)

A Home Assistant add-on repository with a fixed variant of the
[eWeLink-Remote Gateway](https://github.com/iHost-Open-Source-Project/hassio-ihost-addon/tree/master/hassio-ihost-ewelink-remote)
add-on (version 0.3.1) for SONOFF R5, R5W, S-Mate and S-Mate2 remotes.

> **Unofficial.** This project is not affiliated with, endorsed by or supported by iHost,
> SONOFF, eWeLink or Home Assistant. All names and trademarks belong to their respective owners.

## The problem

With Home Assistant 2026.6 and newer, the original add-on refuses to pair devices and reports:

```
Bluetooth passive scanning is not enabled !
```

even though the Bluetooth integration is set to *Passive*. See the upstream issues
[#96](https://github.com/iHost-Open-Source-Project/hassio-ihost-addon/issues/96) and
[#80](https://github.com/iHost-Open-Source-Project/hassio-ihost-addon/issues/80).

## Install

[![Open your Home Assistant instance and show the add add-on repository dialog with this repository pre-filled.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Falmundi1982%2Fewelink-remote-bt-fix)

Or manually: **Settings → Add-ons → Add-on Store → ⋮ → Repositories**, add
`https://github.com/almundi1982/ewelink-remote-bt-fix`, then install
**eWeLink-Remote Gateway (BT-Fix, unofficial)**. See [sonoffble/README.md](sonoffble/README.md) for details.

## License

[MIT](LICENSE). The original add-on repository is also MIT-licensed
(© 2025 iHost Open Source Project). This repository does not contain the original server code
(it is only distributed as a Docker image). The add-on configuration files are derived from the
original add-on by iHost Open Source Project (MIT), and the add-on builds on top of that image.
