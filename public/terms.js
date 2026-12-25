// The rules people agree to. Each one is enforced in server/domain.mjs, so change both together.
// If a change needs a new agreement, raise TERMS in server/shared.mjs.
const sections=[
  ['The visit',[
    'A visit is free. Asking for one doesn’t commit you to a repair.',
    'You choose a two-hour window. The worker can arrive at any point in it, or at the time they gave in their bid.',
    'You can’t book the same repair twice for the same time.',
    'A window that has started still takes new work until 30 minutes before it ends.',
  ]],
  ['The price',[
    'The worker sends labour and parts as separate lines. Work starts only after the customer approves.',
    'Any change to the work or the price needs a reason and a new approval, even when the total stays the same or falls.',
    'If a change is declined, work stays on hold. The earlier approval doesn’t come back.',
    'You pay the worker directly. LocalWorks doesn’t take, hold or refund money.',
  ]],
  ['Bids',[
    'One bid per worker. It can be changed or withdrawn until the customer chooses.',
    'Bids are private. Workers see how many there are, never who sent them or for how much.',
    'Choosing a bid closes the others. The customer still approves the quote before work starts.',
    'Changing the visit time removes all bids, because they were made for the old time.',
  ]],
  ['Workers’ time',[
    'A worker has one job at a time in each window.',
    'Finishing early frees the rest of that window. Someone done by 10 can take another 9–11 job.',
    'A job reported done before its window starts frees nothing until the customer confirms it.',
  ]],
  ['Changing your mind',[
    'A customer can cancel for free until they approve a quote. After that, message the worker or pause the job.',
    'If the window ends and nobody came, the customer can cancel even after approving.',
    'A worker who can’t come must say why. The request goes back to the customer, who can choose someone else.',
    'Either person can pause a job. The one who paused it is the one who resumes it.',
  ]],
  ['Finishing',[
    'The worker reports the job done and the customer checks it.',
    'If it isn’t fixed, the customer sends it back and says what is wrong. The price stays as approved.',
    'Confirming creates one receipt that both people keep. Only then can the customer leave a review.',
  ]],
  ['Photos and private details',[
    'Workers who are invited or can bid see your photos and job description. Your name and private note go only to the worker you book.',
    'Don’t photograph people, documents or your address. Location data is removed from every photo.',
    'Photos stay once a worker has priced the job from them. Cancelling the request deletes them.',
  ]],
  ['What LocalWorks doesn’t do',[
    'We don’t check a worker’s identity, licence or insurance, and we don’t guarantee their work. Ask before they start.',
    'For a gas leak, fire, or water near live wires, leave the area and call 112. Don’t book here.',
    'This is a prototype. These terms describe how it works and haven’t been reviewed by a lawyer.',
  ]],
];
export const termsBody=()=>sections.map(([title,rules])=>`<section><h2>${title}</h2><ul>${rules.map(rule=>`<li>${rule}</li>`).join('')}</ul></section>`).join('');
