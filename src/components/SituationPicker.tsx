import { useState } from 'react';
import { play } from '../scripts/sound';

export type Verdict = 'good' | 'works' | 'poor';

export interface Situation<Option extends string> {
  name: string;
  story: string;
  answers: Record<Option, [Verdict, string]>;
}

interface Props<Option extends string> {
  label: string;
  prompt: string;
  options: { id: Option; label: string }[];
  situations: Situation<Option>[];
  verdicts: Partial<Record<Verdict, string>>;
  // Line at the bottom, before and after every situation has been answered
  before: string;
  after: string;
  // Some pickers only reach the closing line once every answer is the right one
  needsGood?: boolean;
}

const colors: Record<Verdict, string> = { good: 'text-ok', works: 'text-text', poor: 'text-danger' };

// Closing exercise of a playable article: judge the same few options in several real situations.
export default function SituationPicker<Option extends string>({
  label,
  prompt,
  options,
  situations,
  verdicts,
  before,
  after,
  needsGood = false,
}: Props<Option>) {
  const [picks, setPicks] = useState<(Option | null)[]>(situations.map(() => null));
  const answered = picks.filter((pick, i) => pick && (!needsGood || situations[i].answers[pick][0] === 'good')).length;

  const pick = (index: number, option: Option) => {
    setPicks(picks.map((current, i) => (i === index ? option : current)));
    const [verdict] = situations[index].answers[option];
    play(verdict === 'good' ? 'chime' : verdict === 'works' ? 'ok' : 'fail');
  };

  return (
    <section
      aria-label={label}
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      {situations.map(({ name, story, answers }, index) => {
        const chosen = picks[index];
        const answer = chosen && answers[chosen];
        return (
          <div
            key={name}
            className="grid gap-4 border-b border-border p-4 sm:grid-cols-[1fr_1.25fr] sm:gap-8 sm:p-6"
            role="group"
            aria-label={name}
          >
            <div>
              <h3 className="font-display text-xl font-semibold tracking-tight">{name}</h3>
              <p className="mt-1 text-muted">{story}</p>
            </div>
            <div>
              <div className="grid grid-cols-3 gap-2">
                {options.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={chosen === id}
                    onClick={() => pick(index, id)}
                    className="min-h-11 rounded-xl border border-border px-1 text-sm font-medium transition hover:border-muted active:scale-95 aria-pressed:border-text aria-pressed:bg-text aria-pressed:text-bg"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {/* Room for the longest answer, so the buttons below don't move */}
              <p className="mt-3 min-h-24 sm:min-h-18" aria-live="polite">
                {answer ? (
                  <span key={chosen} className="log-line block">
                    <strong className={`font-semibold ${colors[answer[0]]}`}>{verdicts[answer[0]]}</strong> {answer[1]}
                  </span>
                ) : (
                  <span className="text-muted">{prompt}</span>
                )}
              </p>
            </div>
          </div>
        );
      })}
      <p
        className={`bg-bg/40 px-4 py-4 sm:px-6 ${answered === situations.length ? 'font-medium' : 'text-sm text-muted'}`}
      >
        {answered === situations.length ? after : before}
      </p>
    </section>
  );
}
