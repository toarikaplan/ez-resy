import 'dotenv/config';

import {
  checkForExistingBooking,
  fetchDataAndParseSlots,
  getBookingConfig,
  makeBooking,
} from './utils/bookingLogic.js';
import { checkTokenExpiration } from './utils/helpers.js';

const REQUIRED_SETTINGS = ['VENUE_ID', 'DATE', 'EARLIEST', 'LATEST', 'PARTY_SIZE', 'AUTH_TOKEN'];
const missingSettings = REQUIRED_SETTINGS.filter((name) => !process.env[name]);

if (missingSettings.length > 0) {
  console.error(`Missing required .env setting(s): ${missingSettings.join(', ')}`);
  process.exit(1);
}

if (process.env.AUTO_BOOK?.toLowerCase() === 'true' && !process.env.PAYMENT_ID) {
  console.error('PAYMENT_ID is required when AUTO_BOOK=true.');
  process.exit(1);
}

const pollIntervalSeconds = Number.parseInt(process.env.POLL_INTERVAL_SECONDS || '60', 10);
if (!Number.isInteger(pollIntervalSeconds) || pollIntervalSeconds < 30) {
  console.error('POLL_INTERVAL_SECONDS must be an integer of at least 30 seconds.');
  process.exit(1);
}

const maxMonitorMinutes = process.env.MAX_MONITOR_MINUTES
  ? Number.parseInt(process.env.MAX_MONITOR_MINUTES, 10)
  : 0;
if (!Number.isInteger(maxMonitorMinutes) || maxMonitorMinutes < 0) {
  console.error('MAX_MONITOR_MINUTES must be a non-negative integer.');
  process.exit(1);
}

const autoBook = process.env.AUTO_BOOK?.toLowerCase() === 'true';
const startedAt = Date.now();
let stopping = false;

process.once('SIGINT', () => {
  stopping = true;
  console.log('\nStopping after the current check...');
});
process.once('SIGTERM', () => {
  stopping = true;
  console.log('\nStopping after the current check...');
});

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const describeError = (error) => error?.response?.status
  ? `HTTP ${error.response.status}: ${error.message}`
  : error?.message || String(error);

console.log(`Monitoring venue ${process.env.VENUE_ID} for ${process.env.DATE}, party of ${process.env.PARTY_SIZE}.`);
console.log(`Polling every ${pollIntervalSeconds}s; automatic booking is ${autoBook ? 'ON' : 'OFF'}.`);

while (!stopping) {
  if (maxMonitorMinutes > 0 && Date.now() - startedAt >= maxMonitorMinutes * 60_000) {
    console.log('Reached MAX_MONITOR_MINUTES; exiting.');
    break;
  }

  const tokenIsValid = await checkTokenExpiration(process.env.AUTH_TOKEN);
  if (!tokenIsValid) {
    console.error('AUTH_TOKEN is invalid or expired. Update it in .env before restarting.');
    process.exitCode = 1;
    break;
  }

  try {
    const alreadyBooked = await checkForExistingBooking();
    if (alreadyBooked) {
      console.log('A reservation already exists for this venue and date; stopping to avoid a duplicate.');
      break;
    }

    const slot = await fetchDataAndParseSlots();
    if (slot) {
      if (!autoBook) {
        console.log('A matching slot is available. Set AUTO_BOOK=true in .env to allow the script to book it.');
      } else {
        const bookingToken = await getBookingConfig(slot);
        if (!bookingToken) {
          console.warn('Could not prepare the booking; will check again on the next poll.');
        } else {
          const booking = await makeBooking(bookingToken);
          const reservationId = booking?.reservation_id ?? booking?.specs?.reservation_id;
          if (reservationId || booking?.resy_token) {
            console.log(`Reservation confirmed${reservationId ? ` (reservation_id: ${reservationId})` : ''}!`);
            break;
          }
          console.warn('Booking was not confirmed; will check again on the next poll.');
        }
      }
    }
  } catch (error) {
    console.error(`Availability check failed: ${describeError(error)}`);
  }

  if (!stopping) {
    await wait(pollIntervalSeconds * 1_000);
  }
}

console.log('Monitor stopped.');
