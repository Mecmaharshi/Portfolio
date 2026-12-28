import { useEffect, useState } from 'react';
import type { Model } from '../lib/chat';
import {
  averageWait,
  bestPossible,
  CHECK_LIMITS,
  EXPERT_LIMITS,
  isSilent,
  LEAST_PATIENT,
  lostCount,
  MOST_PATIENT,
  REGULAR_LIMITS,
  runShift,
  SILENCES_TO_TRIP,
  SILENT_FROM,
  SILENT_TO,
  totalStars,
  VISITORS,
  type Outcome,
  type Rules,
} from '../lib/shift';
import { play } from '../scripts/sound';

const RUN_MS = 3000;
const KEEP_ATTEMPTS = 5;

const colors: Record<Model, string> = { expert: 'var(--signal)', regular: 'var(--accent)', quick: 'var(--muted)' };
const stretches = [
  { from: 0, to: SILENT_FROM - 1, label: 'The Expert is fine' },
  { from: SILENT_FROM, to: SILENT_TO, label: 'The Expert is silent' },
  { from: SILENT_TO + 1, to: VISITORS - 1, label: 'The Expert is back' },
];

interface Attempt {
  rules: Rules;
  stars: number;
}

const secs = (n: number) => `${n} second${n === 1 ? '' : 's'}`;
const people = (n: number) => `${n} customer${n === 1 ? '' : 's'}`;
const sameRules = (a: Rules, b: Rules) =>
  a.expert === b.expert && a.regular === b.regular && a.checkEvery === b.checkEvery;

function describe(rules: Rules, outcomes: Outcome[]): string {
  const summary = `${totalStars(outcomes)} stars, and ${people(lostCount(outcomes))} left. The average wait was ${averageWait(outcomes).toFixed(1)} seconds.`;
  const lostInSilence = lostCount(outcomes.filter((_, i) => isSilent(i)));
  if (rules.checkEvery === null)
    return `${summary} While the Expert was silent, everyone still waited up to ${secs(rules.expert)} for it first${lostInSilence > 0 ? `, and ${lostInSilence} of them left` : ''}.`;
  const skippedWhen = (test: (index: number) => boolean) =>
    outcomes.filter((outcome, i) => outcome.breaker === 'skipped' && test(i)).length;
  const early = skippedWhen((i) => i < SILENT_FROM);
  if (early > 0)
    return `${summary} Your limit for the Expert is so short that the breaker switched it off while it was only slow. ${people(early)} never got to ask it, before anything had gone wrong.`;
  const checks = outcomes.filter((outcome, i) => outcome.breaker === 'check' && isSilent(i)).length;
  const late = skippedWhen((i) => i > SILENT_TO);
  return `${summary} The breaker has a price too: ${people(checks)} waited just to check on a silent Expert${late > 0 ? `, and ${late} never got to ask it although it was already back` : ''}.`;
}

interface SliderProps {
  id: string;
  label: string;
  value: number;
  text: string;
  limits: { min: number; max: number };
  onChange: (value: number) => void;
}

function Slider({ id, label, value, text, limits, onChange }: SliderProps) {
  return (
    <div>
      <label htmlFor={id} className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="font-semibold whitespace-nowrap tabular-nums">{text}</span>
      </label>
      <input
        id={id}
        type="range"
        min={limits.min}
        max={limits.max}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full cursor-pointer accent-[var(--accent)]"
      />
    </div>
  );
}

// Second chat game: write the rules once, then watch the same 100 customers go through them.
export default function ChatRules() {
  const [expert, setExpert] = useState(6);
  const [regular, setRegular] = useState(3);
  const [breaker, setBreaker] = useState(false);
  const [checkEvery, setCheckEvery] = useState(10);
  const [run, setRun] = useState<{ rules: Rules; outcomes: Outcome[] } | null>(null);
  // How many customers of the current run are on screen
  const [shown, setShown] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const rules: Rules = { expert, regular, checkEvery: breaker ? checkEvery : null };
  const running = run !== null && shown < VISITORS;
  const finished = run !== null && !running;
  const visible = run ? run.outcomes.slice(0, shown) : [];

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setShown((n) => Math.min(n + 1, VISITORS)), RUN_MS / VISITORS);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!finished || !run) return;
    play('chime');
    const attempt = { rules: run.rules, stars: totalStars(run.outcomes) };
    setAttempts((past) => [...past.filter((a) => !sameRules(a.rules, attempt.rules)), attempt].slice(-KEEP_ATTEMPTS));
  }, [finished, run]);

  // A new rule makes the results on screen out of date
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setRun(null);
      setShown(0);
    };

  const start = () => {
    play('select');
    setRun({ rules, outcomes: runShift(rules) });
    setShown(matchMedia('(prefers-reduced-motion: reduce)').matches ? VISITORS : 0);
  };

  const tally = (model: Model | null) => visible.filter((outcome) => outcome.answeredBy === model).length;
  const compared =
    attempts.some((attempt) => attempt.rules.checkEvery === null) &&
    attempts.some((attempt) => attempt.rules.checkEvery !== null);

  return (
    <section
      aria-label="Game: write the rules"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div className="grid gap-x-10 gap-y-3 p-4 sm:grid-cols-2 sm:p-6">
        <div>
          <Slider
            id="limit-expert"
            label="Wait for the Expert"
            value={expert}
            text={`up to ${secs(expert)}`}
            limits={EXPERT_LIMITS}
            onChange={change(setExpert)}
          />
          <Slider
            id="limit-regular"
            label="Then the Regular"
            value={regular}
            text={regular === 0 ? 'skip it' : `up to ${secs(regular)}`}
            limits={REGULAR_LIMITS}
            onChange={change(setRegular)}
          />
          <p className="text-sm text-muted">
            Then the Quick one, 1 second. At worst that’s {expert + regular + 1} seconds, and customers leave after{' '}
            {LEAST_PATIENT} to {MOST_PATIENT}.
          </p>
        </div>
        <div>
          <button
            type="button"
            role="switch"
            aria-checked={breaker}
            onClick={() => {
              change(setBreaker)(!breaker);
              play('select');
            }}
            className="group flex min-h-11 w-full touch-manipulation items-center justify-between gap-3 text-left"
          >
            <span className="font-semibold">Circuit breaker</span>
            <span
              className="flex h-6 w-11 shrink-0 items-center rounded-full bg-muted p-0.5 transition-colors group-aria-checked:bg-ok"
              aria-hidden="true"
            >
              <span className="size-5 rounded-full bg-surface transition-transform group-aria-checked:translate-x-5" />
            </span>
          </button>
          <p className="mb-3 text-sm text-muted">
            After {SILENCES_TO_TRIP} silences in a row, stop asking the Expert. Check on it again now and then.
          </p>
          <div className={breaker ? '' : 'invisible'}>
            <Slider
              id="check-every"
              label="Check again after"
              value={checkEvery}
              text={people(checkEvery)}
              limits={CHECK_LIMITS}
              onChange={change(setCheckEvery)}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={running ? undefined : start}
          aria-disabled={running}
          className="min-h-14 touch-manipulation rounded-xl bg-text px-5 text-lg font-semibold text-bg transition select-none active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:active:scale-100 sm:col-span-2"
        >
          {running ? 'Customers are coming…' : `Send ${VISITORS} customers`}
        </button>
      </div>

      <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
        <div className="grid gap-3" aria-hidden="true">
          {stretches.map(({ from, to, label }) => (
            <div key={from}>
              <p className={`text-sm ${isSilent(from) ? 'font-medium text-danger' : 'text-muted'}`}>{label}</p>
              <div className="mt-1 grid grid-cols-10 gap-1 sm:grid-cols-20">
                {Array.from({ length: to - from + 1 }, (_, n) => {
                  const outcome = visible[from + n];
                  const color = outcome?.answeredBy && colors[outcome.answeredBy];
                  return (
                    <span
                      key={n}
                      className={`grid h-5 place-content-center rounded border ${!outcome ? 'border-border' : color ? 'border-transparent' : 'border-2 border-danger'}`}
                      style={color ? { background: color } : undefined}
                    >
                      {outcome?.breaker === 'check' && (
                        <span className={`size-2 rounded-full ${color ? 'bg-surface' : 'bg-danger'}`} />
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {(['expert', 'regular', 'quick'] as const).map((model) => (
            <li key={model} className="flex items-center gap-2">
              <span className="size-3 rounded-sm" style={{ background: colors[model] }} aria-hidden="true" />
              {{ expert: 'Expert ★★★', regular: 'Regular ★★', quick: 'Quick ★' }[model]}
              <span className="font-semibold tabular-nums">{tally(model)}</span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <span className="size-3 rounded-sm border-2 border-danger" aria-hidden="true" />
            Left <span className="font-semibold tabular-nums">{tally(null)}</span>
          </li>
          <li className={`flex items-center gap-2 text-muted ${breaker ? '' : 'invisible'}`}>
            <span className="grid size-3 place-content-center rounded-sm bg-muted" aria-hidden="true">
              <span className="size-1.5 rounded-full bg-surface" />
            </span>
            checking on the Expert
          </li>
        </ul>
      </div>

      <p className="min-h-46 border-t border-border px-4 py-4 sm:min-h-26 sm:px-6" aria-live="polite">
        {finished && run
          ? describe(run.rules, run.outcomes)
          : running
            ? 'Watch the middle.'
            : 'It’s the same 100 customers every time, so only your rules make the difference.'}
      </p>

      {attempts.length > 0 && (
        <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
          <p className={compared ? 'font-medium' : 'text-sm text-muted'}>
            {compared
              ? 'That’s a circuit breaker: stop asking someone who keeps failing, and check now and then whether they’re back.'
              : breaker
                ? 'Now try the same limits without the breaker.'
                : 'Now switch on the circuit breaker and try again.'}
          </p>
          <ol className="mt-3 grid gap-3 text-sm">
            {attempts.map((attempt) => (
              <li
                key={`${attempt.rules.expert}-${attempt.rules.regular}-${attempt.rules.checkEvery}`}
                className="grid grid-cols-[1fr_2.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[17rem_1fr_2.5rem]"
              >
                <span className="col-span-2 text-muted sm:col-span-1">
                  Expert {attempt.rules.expert}s,{' '}
                  {attempt.rules.regular ? `Regular ${attempt.rules.regular}s` : 'no Regular'},{' '}
                  {attempt.rules.checkEvery ? `check after ${attempt.rules.checkEvery}` : 'no breaker'}
                </span>
                <span
                  className={`h-3 rounded-full ${attempt.rules.checkEvery ? 'bg-ok' : 'bg-accent'}`}
                  style={{ width: `${(attempt.stars / bestPossible()) * 100}%` }}
                  aria-hidden="true"
                />
                <span className="text-right font-medium tabular-nums">{attempt.stars}★</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            {attempts.some((attempt) => attempt.stars === bestPossible())
              ? `${bestPossible()} stars: no rules can do better than that.`
              : `The best possible rules reach ${bestPossible()} stars.`}
          </p>
        </div>
      )}
    </section>
  );
}
