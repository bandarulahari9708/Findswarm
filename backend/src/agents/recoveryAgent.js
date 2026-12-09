import { CAMPUS_LOCKERS } from '../data/itemsStore.js';

function generateFourDigitPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/**
 * Agent 4 — Recovery & Handover Coordinator Agent
 * Generates 4-digit Handover PIN, assigns campus smart locker, builds notifications,
 * and marks items VERIFIED / READY_FOR_PICKUP.
 */
export function runRecoveryAgent({ match, lostItem, foundItem, appendLog }) {
  const handoverPin = foundItem.handover_pin || generateFourDigitPin();
  const pickupPoint =
    CAMPUS_LOCKERS[foundItem.location] || 'Main Gate Security Desk — Locker #04';

  foundItem.status = 'VERIFIED';
  foundItem.handover_status = 'READY_FOR_PICKUP';
  foundItem.handover_pin = handoverPin;
  foundItem.pickup_point = pickupPoint;

  if (lostItem) {
    lostItem.status = 'VERIFIED';
    lostItem.handover_status = 'READY_FOR_PICKUP';
    lostItem.handover_pin = handoverPin;
    lostItem.pickup_point = pickupPoint;
  }

  if (match) {
    match.status = 'VERIFIED';
    match.handover_pin = handoverPin;
    match.pickup_point = pickupPoint;
  }

  const ownerEmail = lostItem?.contactEmail || 'student.owner@bestiu.edu.in';
  const finderEmail = foundItem.contactEmail || 'campus.finder@bestiu.edu.in';

  const notifications = {
    owner: {
      to: ownerEmail,
      subject: `[FindSwarm AI] Ownership Verified! Pickup Ready for "${foundItem.title}"`,
      smsPreview: `BESTIU FindSwarm: Your "${foundItem.title}" is verified! Collect at ${pickupPoint}. Present Handover PIN: ${handoverPin}.`,
      emailBody: `Hi,\n\nFindSwarm AI has verified your ownership claim for "${foundItem.title}".\n\nPickup Location: ${pickupPoint}\n4-Digit Handover PIN: ${handoverPin}\n\nPlease bring your BESTIU Student ID and enter PIN ${handoverPin} at the desk to unlock your item.\n\n— FindSwarm Autonomous Recovery Coordinator`,
    },
    finder: {
      to: finderEmail,
      subject: `[FindSwarm AI] Owner Verified for "${foundItem.title}"`,
      smsPreview: `BESTIU FindSwarm: True owner verified for "${foundItem.title}". Drop/confirm at ${pickupPoint} (Ref PIN: ${handoverPin}). Thank you!`,
      emailBody: `Hi,\n\nThank you for reporting "${foundItem.title}" at ${foundItem.location}. The rightful owner has passed anti-fraud verification.\n\nDesignated Handover Desk: ${pickupPoint}\nVerification Reference PIN: ${handoverPin}\n\n— FindSwarm Autonomous Recovery Coordinator`,
    },
  };

  if (match) {
    match.notifications = notifications;
  }

  appendLog({
    agent: 'Agent 4 — Recovery Coordinator',
    stage: 'READY_FOR_PICKUP',
    level: 'success',
    itemId: foundItem.id,
    matchId: match?.matchId || null,
    message: `Generated Handover PIN [${handoverPin}], assigned pickup at "${pickupPoint}", dispatched Owner & Finder notifications, and updated status to VERIFIED / READY_FOR_PICKUP.`,
  });

  return {
    handover_pin: handoverPin,
    pickup_point: pickupPoint,
    handover_status: 'READY_FOR_PICKUP',
    notifications,
  };
}

/**
 * Completes physical handover by validating the 4-digit PIN and marking RECOVERED.
 */
export function confirmHandover({ foundItem, lostItem, match, pin, appendLog }) {
  if (!foundItem.handover_pin || String(pin).trim() !== String(foundItem.handover_pin)) {
    appendLog({
      agent: 'Agent 4 — Recovery Coordinator',
      stage: 'PIN_MISMATCH',
      level: 'error',
      itemId: foundItem.id,
      message: `Invalid Handover PIN entered at pickup desk for "${foundItem.title}".`,
    });
    return { recovered: false, error: 'Invalid 4-digit Handover PIN. Please check your notification.' };
  }

  foundItem.status = 'RECOVERED';
  foundItem.handover_status = 'COMPLETED';
  if (lostItem) {
    lostItem.status = 'RECOVERED';
    lostItem.handover_status = 'COMPLETED';
  }
  if (match) {
    match.status = 'RECOVERED';
  }

  appendLog({
    agent: 'Agent 4 — Recovery Coordinator',
    stage: 'RECOVERED',
    level: 'success',
    itemId: foundItem.id,
    matchId: match?.matchId || null,
    message: `PIN [${pin}] confirmed at ${foundItem.pickup_point}! Item "${foundItem.title}" safely returned and marked RECOVERED.`,
  });

  return {
    recovered: true,
    status: 'RECOVERED',
    pickup_point: foundItem.pickup_point,
  };
}
