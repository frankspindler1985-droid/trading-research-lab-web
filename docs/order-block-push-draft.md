# Draft: background order-block alerts

No production scheduler, FCM device registration or delivery is enabled here.

Requirement: server-side polling of the same selected H1/H4 blocks as the dashboard, then an opt-in Android notification, at most once for proximity and once for touch per block. The price comparison uses completed five-minute candles and does not promise a tick-by-tick warning. Run shortly after M5 closes, skip stale, missing or incomplete data; never replay old touches or notify if a block is invalidated. Message uses the instrument, timeframe and event only (no account activity or orders).

The pure evaluator in tools/order_block_alert.mjs and its fixture test are preparatory. Integration still requires extracting/shared scanner logic (same block identity and rounding), a hosted schedule with bounded concurrency, persisted per-block state and an atomic event outbox, authenticated opt-in registration and reset, an authorized Firebase Cloud Messaging project, Android channel/permission/token rotation, and a release-signed APK with a controlled handset test. Never place service credentials in the repository or the app. Retain the previous dashboard and APK.
