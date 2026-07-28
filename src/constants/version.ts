// Version actual de la app. La fuente de verdad es app.json (expo.version).
// Esta constante se mantiene sincronizada manualmente en cada bump
// (ver script apply-custom-config.sh en RUNBOOK.md).
//
// Por que no leemos app.json directamente:
//   - Expo NO bundlea app.json en runtime (queda en disco durante build).
//   - expo-constants funciona pero agrega una dep extra.
//   - Una constante compartida es la solucion mas simple y honesta.

export const APP_VERSION = '0.2.0';