import type { Fix } from '../lib/seat';
import SituationPicker, { type Situation } from './SituationPicker';

type RealFix = Exclude<Fix, 'none'>;

const situations: Situation<RealFix>[] = [
  {
    name: 'A cinema seat',
    story: 'People need a few minutes to find their card and pay.',
    answers: {
      hold: ['good', 'Everyone gets time to pay, and a seat nobody pays for comes back.'],
      recheck: ['works', 'But someone could type in all their card details and lose the seat at the very end.'],
      lock: ['poor', 'One person who wanders off keeps the seat for good.'],
    },
  },
  {
    name: 'A flash sale',
    story: '100 cheap phones, and 50,000 people tapping “buy” in the same minute.',
    answers: {
      recheck: ['good', 'Nobody waits in line. Most people miss out, but they find out straight away.'],
      hold: ['works', 'But phones sit saved for people who change their mind, while everyone else sees “sold out”.'],
      lock: ['poor', 'Everyone would be stuck in line behind one person making up their mind.'],
    },
  },
  {
    name: 'A bank transfer',
    story: 'Two payments leave the same account in the same second. The money must not be spent twice.',
    answers: {
      lock: [
        'good',
        'The computer does every step itself, in a fraction of a second. Nobody can walk away, so the price of locking almost disappears.',
      ],
      recheck: ['works', 'But when two payments clash, one of them has to start again.'],
      hold: ['poor', 'No person is deciding anything here, so there is nobody to save time for.'],
    },
  },
];

// Closing question of the seat article: the same three fixes, judged in three real situations.
export default function SeatChoose() {
  return (
    <SituationPicker
      label="Which fix would you choose?"
      prompt="What would you pick?"
      options={[
        { id: 'lock', label: 'Lock it' },
        { id: 'recheck', label: 'Check twice' },
        { id: 'hold', label: 'Hold it' },
      ]}
      situations={situations}
      verdicts={{ good: 'Good fit.', works: 'Works, at a price.', poor: 'Poor fit.' }}
      before="Each of these has more than one workable answer."
      after="It always comes down to the same question: who could walk away, and how long can everyone else wait?"
    />
  );
}
