// Rules behind "The AI that wouldn't answer". One customer at a time, three AIs, and a wait that costs one
// second per move. The player never sees how long an answer will take, only that it hasn't come yet.

export type Model = 'expert' | 'regular' | 'quick';

export const MODELS: Model[] = ['expert', 'regular', 'quick'];
export const PATIENCE = 8;
export const CUSTOMERS = 6;
export const stars: Record<Model, number> = { expert: 3, regular: 2, quick: 1 };
export const usual: Record<Model, number> = { expert: 3, regular: 2, quick: 1 };

// Seconds until each AI answers this customer; Infinity means it never will
export type Customer = Record<Model, number>;

export interface Chat {
  elapsed: number;
  asking: Model | null;
  since: number;
  // Which AI each second was spent on
  spent: Model[];
  // Seconds of the longest wait for each AI that was asked
  waited: Partial<Record<Model, number>>;
  answeredBy: Model | null;
}

export const newChat: Chat = { elapsed: 0, asking: null, since: 0, spent: [], waited: {}, answeredBy: null };

export const hasLeft = (chat: Chat) => chat.answeredBy === null && chat.elapsed >= PATIENCE;
export const isOver = (chat: Chat) => chat.answeredBy !== null || hasLeft(chat);
export const score = (chat: Chat) => (chat.answeredBy ? stars[chat.answeredBy] : 0);

// Asking someone else means giving up on the current one, and starting the wait from zero
export function ask(chat: Chat, model: Model): Chat {
  if (isOver(chat) || chat.asking === model) return chat;
  return { ...chat, asking: model, since: chat.elapsed };
}

export function waitASecond(chat: Chat, customer: Customer): Chat {
  const { asking } = chat;
  if (isOver(chat) || !asking) return chat;
  const elapsed = chat.elapsed + 1;
  const waiting = elapsed - chat.since;
  return {
    ...chat,
    elapsed,
    spent: [...chat.spent, asking],
    waited: { ...chat.waited, [asking]: Math.max(waiting, chat.waited[asking] ?? 0) },
    answeredBy: waiting >= customer[asking] ? asking : null,
  };
}

// Every day follows the same story with different timings: the Expert slows down, goes silent and comes back
// unannounced, and the Regular has one bad moment while the Expert is away. The Quick one always answers.
export function newDay(random: () => number): Customer[] {
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const badMoment = between(3, 4);
  return Array.from({ length: CUSTOMERS }, (_, i) => ({
    expert: i === 1 ? between(5, 6) : i === 2 || i === 3 || (i === 4 && random() < 0.5) ? Infinity : between(2, 4),
    regular: i === badMoment ? (random() < 0.5 ? Infinity : between(4, 5)) : between(2, 3),
    quick: 1,
  }));
}

// The most stars anyone could get from this customer, knowing the future
export const bestScore = (customer: Customer) =>
  Math.max(...MODELS.filter((model) => customer[model] <= PATIENCE).map((model) => stars[model]));

// Seconds this chat spent on an AI that was never going to answer
export const wastedOnSilence = (chat: Chat, customer: Customer) =>
  chat.spent.filter((model) => customer[model] === Infinity).length;
