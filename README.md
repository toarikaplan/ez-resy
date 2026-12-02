# Lazy Resy

I'm hungry and like to eat well. What can I say? 🤷‍♂️

This script can make a reservation at a restaurant on Resy. It can be run manually, or used to monitor availability for a selected date and time range.

## Installation

```bash
npm install
cp .env.example .env
```

Fill in `.env` with your own Resy venue ID, date, time range, party size, and credentials. Do not commit `.env` or share your `AUTH_TOKEN` or `PAYMENT_ID`.

| Variable | Description |
| --- | --- |
| `VENUE_ID` | Resy's venue ID. |
| `DATE` | Reservation date in `YYYY-MM-DD` format. |
| `EARLIEST` / `LATEST` | Accepted time range in 24-hour `HH:MM` format. |
| `PARTY_SIZE` | Number of guests. |
| `PAYMENT_ID` | Payment method ID for booking; required only with `AUTO_BOOK=true`. |
| `AUTH_TOKEN` | Your Resy auth token. It expires; refresh it when needed. |
| `POLL_INTERVAL_SECONDS` | Monitor polling interval (minimum 30 seconds; default 60). |
| `MAX_MONITOR_MINUTES` | Optional run limit; `0` monitors until stopped (default). |
| `AUTO_BOOK` | Set to `true` to submit a booking automatically; defaults to `false`. |

## Monitor availability

Run:

```bash
npm run monitor
```

The monitor checks for existing reservations before searching, filters slots using `EARLIEST` and `LATEST`, and exits after a successful booking. By default, it only reports matching availability and does not book. After confirming your settings, set `AUTO_BOOK=true` in `.env` to enable booking. Press `Ctrl+C` to stop it. Keep the polling interval respectful of Resy's service and usage terms.

The existing one-shot booking scripts remain available:

```bash
npm run start:today
```

`npm run start` still invokes `env_manager.sh`, which changes `DATE` to two weeks from the current date before running the one-shot script. Use `npm run start:today` to use the date already in `.env`.

## Security note

Credentials should only be stored in your local, ignored `.env` file. A credential was present in the tracked `Config2.env` file; it has been removed from the repository. If that token was real, revoke or rotate it before using the monitor. Treat payment IDs and auth tokens as secrets.
