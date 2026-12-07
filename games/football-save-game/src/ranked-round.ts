import { getFunctions, httpsCallable } from "firebase/functions";
import { firebaseApp } from "./firebase";

export interface RankedShot {
  id: number;
  kickMs: number;
  launchMs: number;
  flightMs: number;
  opensMs: number;
  closesMs: number;
  lob: boolean;
  target: number;
}

interface RoundResponse {
  roundId: string;
  startsInMs: number;
  submissionOpensInMs: number;
  shots: RankedShot[];
}

type RankingAction = { action: "start" }
  | { action: "save"; roundId: string; shotId: number }
  | { action: "submit"; roundId: string; name: string };

async function requestRanked<Result>(data: RankingAction, timeout = 5_000): Promise<Result> {
  const request = httpsCallable<RankingAction, Result>(getFunctions(firebaseApp), "footballRanking", { timeout });
  return (await request(data)).data;
}

export class RankedRound {
  readonly startTime: number;
  readonly shots: RankedShot[];
  private readonly roundId: string;
  private readonly submissionOpensAt: number;
  private readonly saves: Promise<boolean>[] = [];

  constructor(round: RoundResponse) {
    this.roundId = round.roundId;
    const now = performance.now();
    this.startTime = now + round.startsInMs;
    this.submissionOpensAt = now + round.submissionOpensInMs;
    this.shots = round.shots;
  }

  recordSave(shotId: number): void {
    this.saves.push(
      requestRanked<{ accepted: boolean }>({ action: "save", roundId: this.roundId, shotId })
        .then(result => result.accepted, () => false),
    );
  }

  async verifiedScore(): Promise<number> {
    const saves = await Promise.all(this.saves);
    return saves.filter(Boolean).length;
  }

  async submit(name: string): Promise<number> {
    const wait = this.submissionOpensAt - performance.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    const result = await requestRanked<{ score: number }>({ action: "submit", roundId: this.roundId, name }, 15_000);
    return result.score;
  }
}

export async function startRankedRound(): Promise<RankedRound | null> {
  const params = new URLSearchParams(window.location.search);
  if (!firebaseApp || params.has("duration") || params.get("autoplay") === "true") return null;

  try {
    const round = await requestRanked<RoundResponse>({ action: "start" });
    if (round.startsInMs < 1_000) return null;
    return new RankedRound(round);
  } catch (error) {
    console.warn("Ranked round unavailable:", error);
    return null;
  }
}
