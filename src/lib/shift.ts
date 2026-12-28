// Rules behind the second chat game: the reader writes the rules once, then the same 100 customers go through.
// The Expert goes silent for a stretch in the middle. A circuit breaker can stop asking it, and check back.
import { stars, type Customer, type Model } from './chat';

export interface Rules {
  // Seconds to wait for each before moving on; the Quick one takes whoever is left
  expert: number;
  regular: number;
  // Check on a silent Expert again after this many customers, or null for no breaker
  checkEvery: number | null;
}

export interface Visitor extends Customer {
  patience: number;
}

export interface Outcome {
  answeredBy: Model | null;
  seconds: number;
  // The breaker was open: the Expert was skipped, or this customer was used to check on it
  breaker: 'skipped' | 'check' | null;
  expertSilent: boolean;
}

export const VISITORS = 100;
// First and last customer (counting from 0) of the stretch where the Expert never answers
export const SILENT_FROM = 40;
export const SILENT_TO = 79;
export const SILENCES_TO_TRIP = 3;
export const LEAST_PATIENT = 5;
export const MOST_PATIENT = 10;

export const isSilent = (index: number) => index >= SILENT_FROM && index <= SILENT_TO;

// A fixed list, so that two runs differ only because the rules did
function makeVisitors(): Visitor[] {
  let seed = 20;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  return Array.from({ length: VISITORS }, (_, i) => {
    const slowExpert = random() < 0.1;
    const badRegular = random() < 0.08;
    const expert = slowExpert ? between(5, 7) : between(2, 4);
    return {
      patience: between(LEAST_PATIENT, MOST_PATIENT),
      expert: isSilent(i) ? Infinity : expert,
      regular: badRegular ? Infinity : between(2, 3),
      quick: 1,
    };
  });
}
export const visitors = makeVisitors();

function serve(visitor: Visitor, plan: [Model, number][]): Pick<Outcome, 'answeredBy' | 'seconds'> {
  let elapsed = 0;
  for (const [model, limit] of plan) {
    if (limit === 0) continue;
    const until = Math.min(elapsed + limit, visitor.patience);
    if (elapsed + visitor[model] <= until) return { answeredBy: model, seconds: elapsed + visitor[model] };
    elapsed = until;
    if (elapsed === visitor.patience) break;
  }
  return { answeredBy: null, seconds: elapsed };
}

export function runShift({ expert, regular, checkEvery }: Rules): Outcome[] {
  let silences = 0;
  let open = false;
  let skipped = 0;
  return visitors.map((visitor) => {
    const check = open && checkEvery !== null && skipped >= checkEvery;
    const askExpert = !open || check;
    const served = serve(visitor, [
      ['expert', askExpert ? expert : 0],
      ['regular', regular],
      ['quick', Infinity],
    ]);
    if (!askExpert) {
      skipped++;
      return { ...served, breaker: 'skipped', expertSilent: false };
    }
    const expertSilent = served.answeredBy !== 'expert';
    silences = expertSilent ? silences + 1 : 0;
    open = checkEvery !== null && (check ? expertSilent : silences >= SILENCES_TO_TRIP);
    skipped = 0;
    return { ...served, breaker: check ? 'check' : null, expertSilent };
  });
}

export const totalStars = (outcomes: Outcome[]) =>
  outcomes.reduce((sum, { answeredBy }) => sum + (answeredBy ? stars[answeredBy] : 0), 0);
export const lostCount = (outcomes: Outcome[]) => outcomes.filter(({ answeredBy }) => !answeredBy).length;
export const averageWait = (outcomes: Outcome[]) =>
  outcomes.reduce((sum, { seconds }) => sum + seconds, 0) / outcomes.length;

export const EXPERT_LIMITS = { min: 1, max: 8 };
export const REGULAR_LIMITS = { min: 0, max: 6 };
export const CHECK_LIMITS = { min: 1, max: 30 };

// The most stars any setting of the sliders can reach, found by trying them all once
let best: number | undefined;
export function bestPossible() {
  if (best !== undefined) return best;
  best = 0;
  for (let expert = EXPERT_LIMITS.min; expert <= EXPERT_LIMITS.max; expert++)
    for (let regular = REGULAR_LIMITS.min; regular <= REGULAR_LIMITS.max; regular++)
      for (let check = CHECK_LIMITS.min - 1; check <= CHECK_LIMITS.max; check++)
        best = Math.max(best, totalStars(runShift({ expert, regular, checkEvery: check || null })));
  return best;
}
