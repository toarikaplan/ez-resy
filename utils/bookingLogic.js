import axios from "axios";
import FormData from "form-data";
import { slotParser } from "./slotParser.js";
import { convertDateToLongFormat } from "./helpers.js";
import {
  existingReservationConfig,
  slotConfig,
  bookingConfig,
  finalConfig,
} from "../config.js";

// First, we'll see if we already have a reservation
async function checkForExistingBooking() {
  let config = existingReservationConfig(process.env.AUTH_TOKEN);
  let venueId = process.env.VENUE_ID;

  // helper to extract a YYYY-MM-DD date from a reservation object
  const extractDateFromReservation = (reservation) => {
    if (!reservation) return null;

    const candidates = [
      reservation.start_date,
      reservation.start,
      reservation.start_at,
      reservation.starts_at,
      reservation.reservation_date,
      reservation.reservation_time,
      reservation.time,
      reservation.date,
      reservation.booked_at,
      reservation.created_at,
    ];

    for (const cand of candidates) {
      if (!cand) continue;
      // if it's already a YYYY-MM-DD or ISO string, grab the date portion
      const match = String(cand).match(/(\d{4}-\d{2}-\d{2})/);
      if (match) return match[1];
    }

    // fallback: stringify the whole object and search for the first YYYY-MM-DD
    try {
      const text = JSON.stringify(reservation);
      const match = text.match(/(\d{4}-\d{2}-\d{2})/);
      if (match) return match[1];
    } catch (e) {
      // ignore
    }

    return null;
  };

  try {
    const response = await axios.request(config);
    const reservations = response.data?.reservations || [];
    if (reservations.length === 0) {
      console.log('Found no reservations');
      return false;
    }

    // Find reservations for this venue
    const venueReservations = reservations.filter(r => r?.venue?.id == venueId);
    if (venueReservations.length === 0) {
      console.log('Found reservations, but none for this venue');
      return false;
    }

    // Check if any of the venue's reservations are on the same day as requested
    const requestedDay = process.env.DATE; // expected format YYYY-MM-DD
    for (const res of venueReservations) {
      const resDay = extractDateFromReservation(res);
      if (resDay && resDay === requestedDay) {
        console.log(`You already have a reservation for ${requestedDay} at this venue.`);
        return true;
      }
    }

    // There are reservations for this venue but none match the requested day
    console.log('Found an existing reservation for this venue, but on a different day — continuing.');
    return false;
  } catch (error) {
    console.log(error);
    // If we can't determine existing reservations, don't stop the booking flow
    return false;
  }
}

// Then, we'll check to see if there are any reservations available
async function fetchDataAndParseSlots() {
  try {
    const response = await axios.request(slotConfig);
    if (response.data.results.venues.length === 0) {
      console.log(
        "No slots available. Please run again after reservations open.",
      );
      return false;
    }
    console.log(
      `Checking for reservations at ${
        response.data.results.venues[0].venue.name
      } on ${convertDateToLongFormat(process.env.DATE)} for ${
        process.env.PARTY_SIZE
      } people...`,
    );
    let slots = response.data.results.venues[0].slots;
    const slotId = await slotParser(slots);
    return slotId;
  } catch (error) {
    console.log(error);
  }
}

// If there are reservations available, we'll grab the booking token
async function getBookingConfig(slotId) {
  try {
    const response = await axios.request(bookingConfig(slotId));
    return response.data.book_token.value;
  } catch (error) {
    console.log(error);
  }
}

// Finally, we'll make the reservation
async function makeBooking(book_token) {
  let config = finalConfig(process.env.AUTH_TOKEN);
  const formData = new FormData();
  formData.append(
    "struct_payment_method",
    JSON.stringify({ id: process.env.PAYMENT_ID }),
  );
  formData.append("book_token", book_token);
  formData.append("source_id", "resy.com-venue-details");

  try {
    const response = await axios.post(config.url, formData, {
      headers: {
        ...config.headers,
        ...formData.getHeaders(),
      },
    });
    return response.data;
  } catch (error) {
    console.log(error.response.data);
  }
}

export {
  checkForExistingBooking,
  fetchDataAndParseSlots,
  getBookingConfig,
  makeBooking,
};
