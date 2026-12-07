import { randomInt } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { COUNTDOWN_MS, createShots, isSaveInTime, LATE_MS, ROUND_MS, SUBMISSION_MS, submissionScore } from './match.mjs';

initializeApp();
const db = getFirestore();
const options = { maxInstances: 10 };

function roundReference(data) {
  if (typeof data?.roundId !== 'string' || !/^[A-Za-z0-9]{20}$/.test(data.roundId)) {
    throw new HttpsError('invalid-argument', 'Invalid round.');
  }
  return db.collection('footballRankedRounds').doc(data.roundId);
}

async function startRound() {
  const reference = db.collection('footballRankedRounds').doc();
  const shots = createShots(() => randomInt(1_000_000) / 1_000_000);
  const serverNow = Date.now();
  const startsAt = serverNow + COUNTDOWN_MS;
  await reference.create({
    shots, startsAt, saved: [],
    expiresAt: Timestamp.fromMillis(startsAt + ROUND_MS + SUBMISSION_MS),
  });
  const startsInMs = startsAt - Date.now();
  return { roundId: reference.id, shots, startsInMs, submissionOpensInMs: startsInMs + ROUND_MS + LATE_MS };
}

async function saveShot(data) {
  const receivedAt = Date.now();
  const reference = roundReference(data);
  if (!Number.isSafeInteger(data.shotId) || data.shotId < 0) {
    throw new HttpsError('invalid-argument', 'Invalid shot.');
  }
  return db.runTransaction(async transaction => {
    const round = (await transaction.get(reference)).data();
    if (!round) return { accepted: false };
    if (round.saved.includes(data.shotId)) return { accepted: true };
    if (round.submitted || !isSaveInTime(round.shots[data.shotId], receivedAt - round.startsAt)) {
      return { accepted: false };
    }
    transaction.update(reference, { saved: FieldValue.arrayUnion(data.shotId) });
    return { accepted: true };
  });
}

async function submitRound(data) {
  const now = Date.now();
  const reference = roundReference(data);
  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 12) : '';
  if (!name) throw new HttpsError('invalid-argument', 'A player name is required.');
  return db.runTransaction(async transaction => {
    const round = (await transaction.get(reference)).data();
    if (!round) throw new HttpsError('not-found', 'Round not found.');
    if (round.submitted) return round.submitted;
    const score = submissionScore(round, now);
    if (score === null) throw new HttpsError('failed-precondition', 'Round is not open for submission.');
    const leaderboard = db.collection('leaderboard');
    const top = await transaction.get(leaderboard.orderBy('score', 'desc').orderBy('timestamp').limit(10));
    if (score === 0 || (top.size === 10 && score <= top.docs[9].get('score'))) {
      throw new HttpsError('failed-precondition', 'Score does not qualify for the leaderboard.');
    }
    const result = { score };
    transaction.create(leaderboard.doc(reference.id), {
      name, score, timestamp: FieldValue.serverTimestamp(),
    });
    transaction.update(reference, { submitted: result });
    return result;
  });
}

export const footballRanking = onCall(options, ({ data }) => {
  // Use one function so starting a round also warms the save handler.
  switch (data?.action) {
    case 'start': return startRound();
    case 'save': return saveShot(data);
    case 'submit': return submitRound(data);
    default: throw new HttpsError('invalid-argument', 'Unknown ranked round action.');
  }
});
