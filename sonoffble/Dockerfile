ARG BUILD_FROM
FROM ${BUILD_FROM}

# Original image 0.3.1 of the eWeLink-Remote Gateway (Node server + BLE runtime).
# We only replace the broken Bluetooth passive-scan check:
#   - /app/patch/bt-mode.js         Evaluation of HA's Bluetooth options form
#   - /app/patch/bluetooth-fix.js   Hooks into HA.queryBluetoothConfig via --require
#   - /etc/services.d/nodejs-app/run starts the Node server with this patch
COPY patch/ /app/patch/
COPY nodejs-app-run /etc/services.d/nodejs-app/run

RUN chmod +x /etc/services.d/nodejs-app/run \
    && sed -i 's/\r$//' /etc/services.d/nodejs-app/run /app/patch/*.js
