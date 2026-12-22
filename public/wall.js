// Pieces of the kitchen wall that every screen hangs its job on.
import {icon, repairIcon} from './icons.js';
import {dateLabel, escape as esc, windowLabel} from './catalogue.js';

const pictures = {Plumbing: ['tap', 'Brass kitchen tap on green tiles'], Electrical: ['electrical', 'Yellow lamp, wall fan and a loose socket'], Carpentry: ['carpentry', 'Slipping wall shelf above a red toolbox']};
export function picture(trade, {cls = '', sizes = '56vw', described = false, eager = false} = {}) {
  const [file, alt] = pictures[trade] ?? pictures.Plumbing;
  return `<img${cls ? ` class="${cls}"` : ''} src="/img/${file}-800.webp" srcset="/img/${file}-800.webp 800w, /img/${file}.webp 1500w" sizes="${sizes}" width="800" height="640" alt="${described ? alt : ''}"${eager ? '' : ' loading="lazy"'}>`;
}

// Five moments, the same for both people. The first unfinished one is where the job is now.
const moments = ['Request', 'Worker', 'Price', 'Repair', 'Check'];
const now = {CHOOSING: 1, BIDDING: 1, REQUESTED: 1, UNMATCHED: 1, ACCEPTED: 2, QUOTED: 2, TERMS_DECLINED: 2, APPROVED: 3, WORK_REPORTED: 4, COMPLETED: 5};
export function progress(stage) {
  const at = now[stage] ?? 0;
  if (stage === 'CANCELLED') return '';
  return `<ol class="steps-line" aria-label="Progress">${moments.map((name, i) => `<li${i < at ? ' class="was"' : i === at ? ' class="is" aria-current="step"' : ''}>${name}</li>`).join('')}</ol>`;
}

// The job itself: what, when, where. It stays put while the page under it changes.
// An offer names the job on its own card, so there the wall only shows how far along it is.
export function jobBand({task, trade, date, window, area, stage}, back = '', named = true) {
  const done = stage === 'COMPLETED';
  return `<div class="band job-band${done ? ' after-dark' : ''}">${done ? '<img class="band-pic" src="/img/night-1400.webp" alt="" width="1400" height="788">' : named ? picture(trade, {cls: 'band-pic', eager: true}) : ''}<div class="wrap">${back}
    ${named ? `<div class="band-job">${repairIcon(task, trade, 72)}<div><strong>${esc(task)}</strong>
      <p><span>${icon('day', 19)}${dateLabel(date)}</span> <span>${icon('clock', 19)}${windowLabel[window]} IST</span> <span>${icon('pin', 19)}${esc(area)}</span></p></div></div>` : ''}
    ${progress(stage)}</div></div>`;
}
