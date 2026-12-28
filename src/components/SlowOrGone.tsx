import { useEffect, useState } from 'react';
import {
  ask,
  bestScore,
  CUSTOMERS,
  hasLeft,
  isOver,
  MODELS,
  newChat,
  newDay,
  PATIENCE,
  score,
  stars,
  usual,
  waitASecond,
  wastedOnSilence,
  type Chat,
  type Customer,
  type Model,
} from '../lib/chat';
import { play } from '../scripts/sound';

const models: Record<Model, { label: string; name: string; answer: string; color: string }> = {
  expert: { label: 'Expert', name: 'Expert', answer: 'a full, careful answer', color: 'var(--signal)' },
  regular: { label: 'Regular', name: 'Regular', answer: 'a good answer', color: 'var(--accent)' },
  quick: { label: 'Quick', name: 'Quick one', answer: 'a short, basic answer', color: 'var(--muted)' },
};

const questions = [
  'Can I return shoes I’ve worn once?',
  'My parcel says delivered, but it isn’t here.',
  'Will this lamp work in India and in France?',
  'I was charged twice. What happens now?',
  'Can you change the address on my order?',
  'Which size should I get for a 10-year-old?',
];

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// What the player couldn't know while waiting, told once the customer is done
function reveal(chat: Chat, customer: Customer): string[] {
  const lines: string[] = [];
  for (const model of MODELS) {
    const waited = chat.waited[model];
    if (chat.answeredBy === model || (waited === undefined && model !== 'expert')) continue;
    const { name } = models[model];
    const needed = customer[model];
    if (waited === undefined)
      lines.push(
        needed === Infinity
          ? `The ${name} would never have answered. Good call.`
          : `You didn’t ask the ${name}, who would have answered in ${count(needed, 'second')}.`,
      );
    else
      lines.push(
        needed === Infinity
          ? `The ${name} was never going to answer.`
          : `The ${name} was ${count(needed - waited, 'second')} away from answering.`,
      );
  }
  return lines;
}

function describe(chat: Chat, customer: Customer): string {
  if (chat.answeredBy)
    return `The ${models[chat.answeredBy].name} gave ${models[chat.answeredBy].answer} after ${count(chat.elapsed, 'second')}. ${reveal(chat, customer).join(' ')}`;
  if (hasLeft(chat)) return `The customer left without an answer. ${reveal(chat, customer).join(' ')}`;
  if (!chat.asking) return 'Who do you ask?';
  const { name } = models[chat.asking];
  const waited = chat.elapsed - chat.since;
  const left = PATIENCE - chat.elapsed;
  if (left === 1) return `The customer leaves in 1 second. Stay with the ${name}, or switch?`;
  if (waited === 0) return `You’ve asked the ${name}, who usually takes about ${count(usual[chat.asking], 'second')}.`;
  if (waited < usual[chat.asking]) return `${count(waited, 'second')}, nothing yet. That’s normal for the ${name}.`;
  return `${count(waited, 'second')}, and still nothing. Is the ${name} slow, or gone?`;
}

const Stars = ({ n }: { n: number }) => (
  <span aria-label={count(n, 'star')} role="img">
    {'★'.repeat(n)}
  </span>
);

// Push-your-luck game about timeouts: while you wait, a slow AI and a dead one look exactly the same.
export default function SlowOrGone() {
  // The day is only revealed answer by answer, so the random timings never reach the server-rendered HTML
  const [day, setDay] = useState(() => newDay(Math.random));
  const [chats, setChats] = useState<Chat[]>([newChat]);
  const current = chats.length - 1;
  const chat = chats[current];
  const customer = day[current];
  const over = isOver(chat);
  const lastOne = chats.length === CUSTOMERS;
  const total = chats.reduce((sum, c) => sum + score(c), 0);

  useEffect(() => {
    if (chat.answeredBy) play('chime');
    else if (hasLeft(chat)) play('fail');
    else if (chat.elapsed > 0) play('tick');
  }, [chat]);

  const update = (next: Chat) => setChats([...chats.slice(0, -1), next]);
  const restart = () => {
    setDay(newDay(Math.random));
    setChats([newChat]);
  };
  const canWait = !over && chat.asking !== null;

  const lost = chats.filter(hasLeft).length;
  const silent = chats.reduce((sum, c, i) => sum + wastedOnSilence(c, day[i]), 0);

  return (
    <section
      aria-label="Game: slow, or gone?"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <ol className="grid grid-cols-6 gap-1.5 border-b border-border bg-bg/40 p-3 sm:gap-3 sm:px-6 sm:py-4">
        {Array.from({ length: CUSTOMERS }, (_, i) => {
          const past = chats[i];
          const state = !past ? 'later' : hasLeft(past) ? 'left' : past.answeredBy ? 'answered' : 'now';
          return (
            <li
              key={i}
              className={`grid h-10 place-content-center rounded-lg border text-sm font-medium ${state === 'now' ? 'border-2 border-text' : state === 'left' ? 'border-danger text-danger' : state === 'answered' ? 'border-ok text-ok' : 'border-dashed border-border text-muted'}`}
            >
              <span className="sr-only">Customer {i + 1}: </span>
              {state === 'answered' ? <Stars n={score(past)} /> : state === 'left' ? 'left' : i + 1}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-4 p-4 sm:p-6">
        <div className="flex min-h-18 items-center">
          <p key={current} className="log-line rounded-2xl rounded-bl-sm bg-surface-2 px-4 py-2.5">
            {questions[current]}
          </p>
        </div>

        <div>
          <div className="flex justify-between text-sm text-muted">
            <span>The customer’s patience</span>
            <span className="tabular-nums">{count(PATIENCE - chat.elapsed, 'second')} left</span>
          </div>
          <div className="mt-2 grid grid-cols-8 gap-1" aria-hidden="true">
            {Array.from({ length: PATIENCE }, (_, i) => (
              <span
                key={i}
                className="h-4 rounded border border-border transition-colors"
                style={chat.spent[i] && { background: models[chat.spent[i]].color, borderColor: 'transparent' }}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Ask an AI">
          {MODELS.map((model) => {
            const { label, color } = models[model];
            const asking = chat.asking === model;
            const available = !over && !asking;
            return (
              <button
                key={model}
                type="button"
                onClick={available ? () => update(ask(chat, model)) : undefined}
                aria-pressed={asking}
                aria-disabled={!available}
                className="flex min-h-24 touch-manipulation flex-col items-start rounded-xl border-2 border-border p-2.5 text-left transition hover:border-muted aria-disabled:cursor-default sm:p-3"
                style={asking ? { borderColor: color } : undefined}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
                  {label}
                </span>
                <span className="text-sm">
                  <Stars n={stars[model]} />
                </span>
                <span className="mt-auto text-sm leading-tight text-muted">
                  {asking && !over ? 'thinking…' : `about ${usual[model]}s`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={canWait ? () => update(waitASecond(chat, customer)) : undefined}
          aria-disabled={!canWait}
          className="min-h-14 touch-manipulation rounded-xl bg-text px-5 text-lg font-semibold text-bg transition select-none active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:active:scale-100"
        >
          Wait 1 second
        </button>
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p
          className={`min-h-36 flex-1 sm:min-h-12 ${hasLeft(chat) ? 'font-medium text-danger' : ''}`}
          aria-live="polite"
        >
          {describe(chat, customer)}
        </p>
        <button
          type="button"
          onClick={over ? (lastOne ? restart : () => setChats([...chats, newChat])) : undefined}
          aria-disabled={!over}
          className="min-h-11 shrink-0 rounded-lg border border-border px-5 text-sm font-medium transition aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          {over && lastOne ? 'Play another day' : 'Next customer'}
        </button>
      </div>

      <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
        {over && lastOne ? (
          <>
            <p className="font-display text-xl font-semibold tracking-tight">
              {total} stars out of a possible {day.reduce((sum, c) => sum + bestScore(c), 0)}
            </p>
            <p className="mt-1 text-muted">
              {lost === 0 ? 'Nobody left without an answer.' : `${count(lost, 'customer')} left without an answer.`} You
              spent {count(silent, 'second')} waiting for answers that were never coming. While you wait, slow and gone
              look exactly the same.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">{count(total, 'star')} so far. Better answers are worth more stars.</p>
        )}
      </div>
    </section>
  );
}
