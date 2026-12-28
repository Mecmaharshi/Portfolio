import type { Lever } from '../lib/storm';
import SituationPicker, { type Situation } from './SituationPicker';

const situations: Situation<Lever>[] = [
  {
    name: 'An app that lost its connection',
    story: '“Trying again in 8 seconds…”',
    answers: {
      space: [
        'good',
        'The wait often doubles each time: 1 second, then 2, 4, 8. That gives the other side room to get back up.',
      ],
      shed: ['poor', 'Nobody told the app to go away. It decided by itself to hold off for a while.'],
      skip: ['poor', 'Someone is still waiting here: you. The app is only choosing when to ask again.'],
    },
  },
  {
    name: 'A concert ticket site',
    story: '“You’re in the waiting room. 4,312 people are ahead of you.”',
    answers: {
      shed: [
        'good',
        'It’s a polite “too busy”. The waiting room is cheap to run, and the shop behind it only ever sees a short line.',
      ],
      space: ['poor', 'You aren’t trying again and again. You’re being kept outside until there’s room.'],
      skip: ['poor', 'Everyone in that room still wants a ticket, so there’s nobody to skip.'],
    },
  },
  {
    name: 'A clinic with numbered tickets',
    story: 'They call number 47. Nobody stands up, so they call 48.',
    answers: {
      skip: [
        'good',
        'Calling out to an empty chair takes a few seconds. Holding the appointment for it would take the whole slot.',
      ],
      shed: ['poor', 'Nobody was refused. Number 47 had already left.'],
      space: ['poor', 'Nobody is trying again here. The clinic is just moving on.'],
    },
  },
];

// Closing exercise of "Why won't it load?": spot the three fixes in everyday life.
export default function ShopMatch() {
  return (
    <SituationPicker
      label="Which fix is this?"
      prompt="Which fix is this?"
      options={[
        { id: 'shed', label: 'Turn away' },
        { id: 'skip', label: 'Skip' },
        { id: 'space', label: 'Wait longer' },
      ]}
      situations={situations}
      verdicts={{ good: 'That’s it.', poor: 'Not this one.' }}
      before="Match all three to finish."
      after="So the next time a page won’t load, you know what helps: stop refreshing, and give it a moment."
      needsGood
    />
  );
}
