import { avatar } from './account.js'
import { active, slotOpen, tooLate, windowLabel } from './catalogue.js'
import { planLine } from './market.js'
import { photoStrip } from './photos.js'
import { calm } from './spring.js'
import { jobBand, picture } from './wall.js'

const money = value => '₹' + value.toLocaleString('en-IN')
const day = 86_400_000
const istDate = time => new Date(time + 330 * 60_000).toISOString().slice(0, 10)
const visitDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
})
const timestamp = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
})
const when = at => `<time datetime="${new Date(at).toISOString()}">${timestamp.format(at)} IST</time>`

// Scope unsent edits to this tab and this revision of the job.
const prefix = 'LocalWorks:quote:'
const drafts = new Map()
const seen = new Set()
const keyFor = (actor, booking) => prefix + JSON.stringify([actor.id, booking.id, booking.createdAt, booking.revision])

function readDraft(key) {
  if (drafts.has(key)) return drafts.get(key)
  try {
    const draft = JSON.parse(sessionStorage.getItem(key))
    if (draft && ['scope', 'labour', 'parts', 'reason'].every(k => typeof draft[k] === 'string')) return draft
  } catch { /* Session storage can be unavailable. */ }
}

function saveDraft(key, values) {
  if (values) {
    if (drafts.size >= 50 && !drafts.has(key)) drafts.delete(drafts.keys().next().value)
    drafts.set(key, values)
  } else drafts.delete(key)
  try {
    if (values) sessionStorage.setItem(key, JSON.stringify(values))
    else sessionStorage.removeItem(key)
  } catch { /* The in-memory draft still works during navigation. */ }
}

export function clearBookingDrafts() {
  drafts.clear()
  seen.clear()
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key)
    }
  } catch { /* No session storage available. */ }
}

const rupees = (value, min) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= 99999
export function quoteTotal(labour, parts) {
  if (!rupees(labour, 1) || !rupees(parts, 0)) return null
  const total = Number(labour) + Number(parts)
  return total <= 99999 ? total : null
}

function preview(labour, parts) {
  if (labour === '' || parts === '') return 'Enter amounts'
  const total = quoteTotal(labour, parts)
  return total ? money(total) : 'Check amounts'
}

export function quoteProblem({ scope, labour, parts, reason }, previous) {
  if (!scope.trim()) return ['scope', 'Describe the work included in this quote.']
  if (!rupees(labour, 1)) return ['labour', 'Enter labour in whole rupees from ₹1 to ₹99,999.']
  if (!rupees(parts, 0)) return ['parts', 'Enter parts in whole rupees from ₹0 to ₹99,999.']
  if (!quoteTotal(labour, parts)) return ['parts', 'Keep the combined total at or below ₹99,999.']
  if (previous) {
    if (previous.scope === scope.trim().replace(/\s+/g, ' ') &&
        previous.labour === Number(labour) && previous.parts === Number(parts)) {
      return ['scope', 'Change the scope, labour or parts before sending a revision.']
    }
    if (!reason?.trim()) return ['reason', 'Explain why the quote changed.']
  }
}

const charges = [['labour', 'Labour'], ['parts', 'Parts'], ['visit', 'Visit fee']]
const decisionLabel = q => q.approved ? 'Approved' : q.rejected ? 'Declined' : 'No decision'

function priceDelta(next, previous) {
  if (next === null) return ''
  const delta = next - previous
  return !delta ? 'Same total' : `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))}`
}

function priceTable(quote, previous, ui, { task, reasonLabel = 'Reason for change', totalLabel = 'Total' } = {}) {
  const { escape: esc } = ui
  const scopeChanged = previous && quote.scope !== previous.scope
  const scope = (title, value) => `<div><dt>${title}</dt><dd>${esc(value)}</dd></div>`
  const details = (quote.reason
    ? `<div class="bk-reason"><dt>${reasonLabel}</dt><dd>${esc(quote.reason)}</dd></div>` : '') +
    (scopeChanged ? `<div class="bk-scopes bk-changed"><dt class="visually-hidden">Scope changed</dt><dd><dl>
      ${scope(previous.approved ? 'Approved work' : 'Previous work', previous.scope)}
      ${scope('Proposed work', quote.scope)}
    </dl></dd></div>` : quote.scope !== task ? scope('Scope of work', quote.scope) : '')
  return `${details ? `<dl class="bk-scope">${details}</dl>` : ''}
    <table class="bk-prices" aria-label="Quote ${quote.version} amounts">
      <thead><tr>
        <th scope="col">Item</th>
        ${previous ? `<th scope="col">${previous.approved ? 'Approved' : 'Previous'}
          <span class="${previous.approved ? 'visually-hidden' : ''}">Quote ${previous.version}${previous.approved ? '' : ' · ' + decisionLabel(previous)}</span></th>` : ''}
        <th scope="col">${previous ? 'Proposed' : 'Amount'}</th>
      </tr></thead>
      <tbody>${charges.map(([key, name]) => `<tr${previous && previous[key] !== quote[key] ? ' class="bk-changed"' : ''}>
        <th scope="row">${name}</th>
        ${previous ? `<td>${money(previous[key])}</td>` : ''}
        <td>${money(quote[key])}</td>
      </tr>`).join('')}</tbody>
      <tfoot><tr>
        <th scope="row">${totalLabel}</th>
        ${previous ? `<td>${money(previous.total)}</td>` : ''}
        <td>${money(quote.total)}</td>
      </tr></tfoot>
    </table>`
}

function nextSlots(date, booking, now) {
  return Object.entries(windowLabel).filter(([time]) =>
    !(date === booking.date && time === booking.window) &&
    slotOpen(date, time, now)
  )
}

function reschedule(booking) {
  const now = Date.now()
  const date = nextSlots(booking.date, booking, now).length ? booking.date : istDate(now + day)
  return `<form class="bk-reschedule" data-command="reschedule" novalidate>
    <div class="bk-pair">
      <label>Visit date
        <input name="date" type="date" value="${date}" min="${istDate(now)}" max="${istDate(now + day * 30)}" required>
        <span class="bk-field-error" role="alert" id="bk-date" hidden></span>
      </label>
      <label>Time (IST)
        <select name="window" required></select>
        <span class="bk-field-error" role="alert" id="bk-window" hidden></span>
      </label>
    </div>
    <button class="btn" type="submit">Try another time</button>
  </form>`
}

const dialogs = new Set(['withdrawInvite', 'issue', 'cancel', 'reject', 'discard', 'release', 'reopen'])

function button(action, label, style = '') {
  const popup = dialogs.has(action) ? ' aria-haspopup="dialog"' : ''
  return `<button class="btn ${style}" type="button" data-action="${action}"${popup}>${label}</button>`
}

function quoteForm(quote, draft, esc) {
  const { scope, labour, parts, reason } = draft
  const error = name => `<span class="bk-field-error" role="alert" id="bk-${name}" hidden></span>`
  const amount = (name, label, value) => `<label>
    <span>${label}</span>
    ${quote ? `<span aria-hidden="true">${money(quote[name])}</span>` : ''}
    <span class="bk-rupees"><input name="${name}" value="${esc(value)}" type="text" inputmode="numeric"
      aria-label="${label} in rupees" required aria-describedby="bk-charges"></span>
    ${error(name)}</label>`
  return `<form class="bk-quote" data-command="quote" novalidate>
    <label>Scope of work
      <textarea name="scope" required maxlength="200" rows="1">${esc(scope)}</textarea>
      ${error('scope')}
    </label>
    <div class="${quote ? 'bk-edit-lines' : 'bk-pair'}">
      ${quote ? `<div class="bk-edit-key"><span>Item</span>
        <span>${quote.approved ? 'Approved' : 'Previous'}</span><span>New price</span></div>` : ''}
      ${amount('labour', 'Labour', labour)}
      ${amount('parts', 'Parts', parts)}
      ${quote ? `<div class="bk-edit-fee"><span>Visit fee</span><span>${money(quote.visit)}</span><b>₹0</b></div>` : ''}
    </div>
    <p class="bk-small${quote ? ' visually-hidden' : ''}" id="bk-charges">Whole rupees. Labour starts at ₹1.</p>
    ${quote ? `<label>Reason for change
      <textarea name="reason" required maxlength="500" rows="1">${esc(reason)}</textarea>
      ${error('reason')}
    </label>` : '<p class="bk-terms">Visit fee <strong>₹0</strong></p>'}
    <div class="bk-preview">
      <span>${quote ? 'New' : 'Quote'} total</span>
      ${quote ? `<span class="bk-delta">${priceDelta(quoteTotal(labour, parts), quote.total)}</span>` : ''}
      <output aria-label="Quote total">${preview(labour, parts)}</output>
    </div>
    <p class="bk-caption">${quote ? 'Work pauses until the customer approves.' : 'Wait for approval before starting work.'}</p>
    <div class="bk-actions">
      <button type="submit" class="btn">${quote ? 'Send revision' : 'Send quote'}</button>
      ${quote ? button('discard', 'Discard changes', 'secondary') : ''}
    </div>
  </form>`
}

function feedback(review, customer, workerName, { icon, escape: esc }) {
  if (review) return `<section class="bk-review">
    <h2>${customer ? 'Your review' : 'Customer review'}</h2>
    <p class="bk-rating">${icon('star', 24)} ${esc(review.score)} out of 5</p>
    ${review.comment ? `<p class="bk-note">${esc(review.comment)}</p>` : ''}
  </section>`
  if (!customer) return ''
  return `<form class="bk-review" data-command="review">
    <fieldset>
      <legend>How was ${workerName}’s work?</legend>
      <div class="bk-stars">${[1, 2, 3, 4, 5].map(n => `<label>
        <input type="radio" name="score" value="${n}" aria-label="${n} out of 5" required>
        ${icon('star', 34)}
      </label>`).join('')}</div>
    </fieldset>
    <label>Comment (optional)
      <textarea name="comment" maxlength="500" rows="2" aria-describedby="bk-review-info"></textarea>
    </label>
    <p class="bk-small" id="bk-review-info">Your review will appear on ${workerName}’s profile. Leave out contact details.</p>
    <button type="submit" class="btn secondary">Publish review</button>
  </form>`
}

export function bookingContent(booking, state, ui) {
  const { icon, escape: esc } = ui
  const { actor, workers } = state
  const { id, task, stage, paused, assignedId, quotes, receipt } = booking
  const customer = actor.role === 'customer'
  const assigned = !customer && actor.id === assignedId
  const worker = workers.find(item => item.id === (assignedId ?? booking.offerId))
  const workerName = esc(worker?.name || receipt?.workerName || 'The worker')
  const customerName = esc(booking.customerName || 'The customer')
  const quote = quotes.at(-1)
  // Compare to the terms last agreed, even if another revision was declined in between.
  const previous = quotes.slice(0, -1).findLast(item => item.approved) || quotes.at(-2)
  const approvedBefore = booking.lastApprovedVersion || quotes.some(item => item.approved)
  const canReport = !paused && active(booking) && (customer || assigned)
  const missed = Date.now() > booking.endAt
  const canCancel = canReport && customer && (!approvedBefore || missed) &&
    ['REQUESTED', 'UNMATCHED', 'ACCEPTED', 'QUOTED', 'TERMS_DECLINED', 'APPROVED'].includes(stage)
  const canLeave = assigned && ['ACCEPTED', 'QUOTED', 'TERMS_DECLINED', 'APPROVED'].includes(stage)
  const back = booking.returned ? `<p class="bk-returned"><strong>${customer ? 'You sent this back' : 'The customer sent this back'}</strong>${esc(booking.returned.reason)}</p>` : ''
  const isOffer = !paused && stage === 'REQUESTED' && !customer && booking.offerId === actor.id
  const fact = (sign, text) => `<span>${icon(sign, 20)}${text}</span>`
  const taskLabel = esc(task)
  const version = quote ? `${taskLabel} · Quote ${quote.version}` : taskLabel
  const fee = '<p class="bk-terms"><span>Visit fee</span><strong>₹0</strong></p>'
  const meta = `<div class="job-when">${fact('day', visitDate.format(new Date(booking.date)))} ${fact('clock', windowLabel[booking.window] + ' IST')} ${fact('pin', esc(booking.area))}</div>`
  const customerTurn = ['QUOTED', 'WORK_REPORTED', 'UNMATCHED'].includes(stage)
  const workerTurn = ['REQUESTED', 'ACCEPTED', 'TERMS_DECLINED', 'APPROVED'].includes(stage)
  const turn = paused || !(customerTurn || workerTurn) ? esc(id) :
    customerTurn === customer ? 'Your turn' : customerTurn ? `${customerName}’s turn` : `${workerName}’s turn`
  const canRevise = assigned && !paused && ['QUOTED', 'APPROVED', 'TERMS_DECLINED'].includes(stage)
  const draft = assigned && !paused ? readDraft(keyFor(actor, booking)) : null
  const editing = canRevise && !!draft
  const navigation = () => customer ? button('home', 'Request another visit', 'secondary') : button('home', 'View my jobs', 'secondary')

  function panel(title, body, actions = '', label = taskLabel, paper = false) {
    const header = `<header class="bk-header"><h1 tabindex="-1">${title}</h1><p class="bk-label">${label}</p></header>`
    const summary = paper ? `<div class="bk-paper">${header}${body}</div>` : header + body
    if (isOffer) return `<div class="bk-decision job-ticket" data-offer>${picture(booking.trade, { sizes: '(max-width:760px) 100vw, 420px', eager: true })}
      <div>${summary}${actions}</div></div>`
    return `<div class="bk-decision"${editing ? ' hidden' : ''}>
      ${summary}
      ${actions}
    </div>`
  }

  function editor() {
    const fields = quoteForm(quote, draft ?? {
      scope: quote?.scope ?? task, labour: quote?.labour ?? '', parts: quote?.parts ?? '0', reason: ''
    }, esc)
    if (!quote) return panel('Prepare quote', fields, '', `${taskLabel} · ${esc(booking.area)}`)
    return `<section class="bk-change"${editing ? '' : ' hidden'}>
      <header class="bk-header">
        <h1 tabindex="-1">Revise quote</h1>
        <p class="bk-label">${taskLabel} · ${quote.approved ? 'Approved at' : 'Quote ' + quote.version + ' for'} ${money(quote.total)}</p>
      </header>
      ${fields}
    </section>`
  }

  function offerDetail() {
    const expired = tooLate(booking)
    const actions = (expired ? '' : button('accept', 'Accept visit')) + button('decline', 'Decline offer', 'secondary')
    const reason = booking.offers?.find(offer => offer.status === 'open' && offer.workerId === actor.id)?.reason
    return panel(taskLabel, `
      ${meta}
      <p>${expired ? 'This visit window is over or almost over.' : esc(reason || 'You’ve been invited to visit and prepare a quote.')}</p>
      ${booking.description?`<p class="bk-note">${esc(booking.description)}</p>`:''}
      ${photoStrip(booking)}
      ${fee}
      <p class="bk-caption">${booking.mode === 'choose' ? 'If you decline, the customer can choose another worker.' : 'If you decline, the offer moves on without an extra penalty.'}</p>`,
    `<div class="bk-actions">${actions}</div>`, `${esc(booking.trade)} · ${booking.mode === 'choose' ? 'Direct invitation' : 'Visit offer'}`)
  }

  function completed() {
    const again = customer ? `<button type="button" class="btn" data-again="${esc(id)}">Book again</button>` : ''
    return `<div class="bk-paper bk-receipt">
      <div class="bk-stamp"><strong>LocalWorks</strong>
        <span>Work receipt<br><b>${esc(receipt.bookingId)}</b></span>
      </div>
      <header class="bk-header">
        <p class="bk-saved">${icon('check', 20)} Work completed</p>
        <h1 tabindex="-1">${taskLabel}</h1>
        <p class="bk-label">${esc(receipt.workerName)} · Approved quote ${receipt.version}</p>
      </header>
      ${priceTable(receipt, null, ui)}
      <div class="bk-signatures">
        <p>${icon('check', 20)} <span><strong>${esc(receipt.workerName)}</strong> marked work done${when(receipt.reportedAt)}</span></p>
        <p>${icon('check', 20)} <span><strong>${esc(receipt.customerName)}</strong> confirmed completion${when(receipt.confirmedAt)}</span></p>
      </div>
      <p class="bk-caption">LocalWorks records the agreed price. Payments are handled separately.</p>
    </div>
    <div class="bk-actions">${again}${button('print', 'Print / save PDF', 'secondary')}</div>
    ${feedback(booking.review, customer, esc(receipt.workerName), ui)}`
  }

  function decision() {
    // A pause affects work, not the decision recorded against this quote.
    const totalLabel = quote?.rejected || stage === 'TERMS_DECLINED' ? 'Declined quote'
      : quote?.approved && quote.version === booking.approvedVersion ? 'Approved quote'
      : 'Pending approval'
    const prices = quote && (paused || stage !== 'QUOTED') ? priceTable(quote, null, ui, { totalLabel }) : ''
    const actions = content => content ? `<div class="bk-actions">${content}</div>` : ''
    const revise = canRevise ? button('edit', 'Change quote', 'secondary') : ''
    if (paused) return panel('Booking paused', `
      <p>Work is on hold. ${booking.canResume ? 'You reported an issue. Resume when it’s resolved.' :
        'The person who reported the issue can resume this booking.'}</p>
      ${prices}`, actions(booking.canResume ? button('resume', 'Resume booking') : navigation()), version, !!quote)
    if (stage === 'CANCELLED') return panel('Booking cancelled', `
      <p>This visit is closed.</p>
      ${customer && booking.cancelReason ? `<p class="bk-caption">Reason: ${esc(booking.cancelReason)}</p>` : ''}`, actions(navigation()))
    if (stage === 'COMPLETED') return completed()
    if (isOffer) return offerDetail()
    if (!customer && !assigned) return panel('Offer closed', '<p>This offer is no longer available.</p>', actions(navigation()))
    if (stage === 'REQUESTED') return panel('Visit requested', `
      <p>${workerName} can accept or decline this visit. You’ll review a quote before any work starts.</p>
      ${fee}${booking.mode==='choose'?actions(button('withdrawInvite','Choose someone else','secondary')):''}<details><summary>Change visit time ${icon('down', 20)}</summary>${reschedule(booking)}</details>`)
    if (stage === 'UNMATCHED') return panel('No worker available', `
      <p>${esc(booking.unmatchedReason || 'No worker is available for this visit.')}</p>
      <p>Choose another time. We’ll keep the repair details.</p>
      ${reschedule(booking)}`)
    if (stage === 'ACCEPTED') {
      if (customer) return panel(`${workerName} accepted your visit`,
        `<p>${workerName} will check the job and send a quote for your approval.</p>${fee}`)
      return editor()
    }
    if (stage === 'QUOTED') {
      const title = customer ? `${workerName}’s ${previous ? 'revised ' : ''}quote` : 'Waiting for approval'
      const delta = previous ? `<span class="bk-delta">${priceDelta(quote.total, previous.total)}</span>` : ''
      const terms = `<p class="bk-summary"><strong>${money(quote.total)}</strong>${delta}</p>` +
        priceTable(quote, previous, ui, { task, reasonLabel: customer ? `${workerName}’s reason` : 'Your reason' })
      const hold = `<p class="bk-notice">Work is on hold until ${customer ? 'you approve' : 'the customer approves'}.</p>`
      const choices = customer ? button('approve', `Approve ${money(quote.total)}`) +
        button('reject', previous ? 'Decline revision' : 'Decline quote', 'secondary') : revise
      return panel(title, terms, `<div class="bk-bar">${hold}${actions(choices)}</div>`, version, true)
    }
    if (stage === 'TERMS_DECLINED') return panel(previous ? 'Revision declined' : 'Quote declined', `
      <p>Work is on hold. ${approvedBefore ? 'The earlier approval no longer applies. ' : ''}${customer ? `${workerName} can send a new quote.` : 'Send a new quote to continue.'}</p>
      ${prices}`, actions(revise), version, true)
    if (stage === 'APPROVED' && quote.approved && quote.version === booking.approvedVersion) return panel(booking.returned ? 'Not finished yet' : 'Repair approved',
      back + prices, `<p class="bk-notice">${customer ? `${workerName} can now start the repair.` : 'Mark work done after the repair. The customer confirms completion.'}</p>` +
      actions(customer ? '' : button('done', 'Mark work done') + revise), version, true)
    if (stage === 'WORK_REPORTED') return panel(customer ? 'Check the repair' : 'Waiting for confirmation',
      prices, `<p class="bk-notice">${customer ? `${workerName} marked the work done. Confirm when it matches the approved quote.` :
        booking.report?.at >= booking.startAt ? 'You marked the work done. You’re free to take another job in this window while the customer checks.' : 'You marked the work done. The customer still needs to confirm.'}</p>` +
      actions(customer ? button('confirm', 'Confirm completion') + button('reopen', 'It isn’t fixed', 'secondary') : ''), `${taskLabel} · Approved quote ${quote.version}`, true)
    return panel('Check your bookings', '<p>Refresh the booking to see the latest details.</p>', actions(navigation()))
  }

  function record() {
    const earlier = stage === 'CANCELLED' ? quotes : quotes.slice(0, -1)
    const phone = customer && assignedId && worker?.phone && stage !== 'CANCELLED' ? worker.phone : ''
    return `<aside class="bk-record" aria-label="Booking record">
      <details class="bk-visit-info">
        <summary>Visit details ${icon('down', 20)}</summary>
        ${customer && worker ? `<div class="bk-who">${avatar(worker)}<div><small>${assignedId ? 'Worker' : 'Invited'}</small>
          <button class="text-link" data-action="worker">${workerName}</button>
          ${phone ? `<a class="bk-call" href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${icon('call', 20)}${esc(phone)}</a>` : ''}</div></div>` : ''}
        <dl>
          <div><dt>Booking</dt><dd>${esc(booking.trade)} · ${esc(id)}</dd></div>
          ${!customer && worker ? `<div><dt>${assignedId ? 'Worker' : 'Invited'}</dt><dd>${workerName}</dd></div>` : ''}
          ${booking.customerName && (assigned || customer) ? `<div><dt>Customer</dt><dd>${customerName}</dd></div>` : ''}
          ${booking.plan ? `<div><dt>Arrival</dt><dd>${planLine(booking.plan)}</dd></div>` : ''}
          ${!isOffer && !quote ? '<div><dt>Visit fee</dt><dd>₹0</dd></div>' : ''}
        </dl>
        ${!isOffer && booking.photos?.length ? `<section class="bk-customer-note"><h2>Photos of the problem</h2>${photoStrip(booking)}</section>` : ''}
        ${booking.description && !isOffer ? `<section class="bk-customer-note"><h2>Job description</h2><p class="bk-note">${esc(booking.description)}</p></section>` : ''}
        ${booking.note && (customer || assigned) ? `<section class="bk-customer-note"><h2>Customer note</h2>
          <p class="bk-note">${esc(booking.note)}</p></section>` : ''}
      </details>
      ${assignedId && (active(booking)||booking.messages?.length) ? `<details class="bk-messages">
        <summary><span>Visit messages${booking.messages?.length?' ('+booking.messages.length+')':''}</span>${icon('down', 20)}</summary>
        <p class="bk-small">Only you and ${customer?workerName:customerName} can see this conversation on LocalWorks.</p>
        <ol>${(booking.messages||[]).map(m=>`<li class="${m.role===actor.role?'mine':''}"><strong>${m.role===actor.role?'You':customer?workerName:customerName}</strong><p>${esc(m.body)}</p>${when(m.at)}</li>`).join('')}</ol>
        ${active(booking)?`<form data-command="message">
          <label>Message<textarea name="body" maxlength="500" rows="2" required placeholder="Arrange your visit"></textarea></label>
          <button class="btn secondary" type="submit">Send message</button>
        </form>`:''}
      </details>`:''}
      <details class="bk-events">
        <summary>Activity timeline ${icon('down', 20)}</summary>
        <ol class="bk-activity">
          ${booking.events.map(event => `<li>
            <span>${esc(event.text)}</span>${when(event.at)}
          </li>`).join('')}
        </ol>
      </details>
      ${earlier.length ? `<details class="bk-history">
        <summary>Quote history ${icon('down', 20)}</summary>
        ${earlier.slice().reverse().map(item => `<section>
          <h2>Quote ${item.version} · ${decisionLabel(item)}</h2>
          <small>Sent ${when(item.at)}</small>
          ${priceTable(item, null, ui)}
        </section>`).join('')}
      </details>` : ''}
    </aside>`
  }

  const yours = !paused && (customer ? customerTurn : workerTurn)
  return `${jobBand(booking, `<div class="bk-line">
      <button type="button" class="back" data-action="bookings">${icon('back', 20)}${customer ? 'My bookings' : 'My work'}</button>
      <span class="bk-ref${yours ? ' yours' : ''}">${turn}</span>
    </div>`, !isOffer)}
    <div class="bk-grid wrap" data-stage="${paused ? 'PAUSED' : stage}" data-role="${actor.role}">
      <section class="bk-panel">
        ${decision()}
        ${canRevise ? editor() : ''}
        <p id="bk-error" class="bk-error" role="alert" tabindex="-1" hidden></p>
      </section>
      ${record()}
      ${canReport || canLeave ? `<div class="bk-options">
        ${canReport ? button('issue', 'Pause booking', 'ghost') : ''}
        ${canLeave ? button('release', 'I can’t do this job', 'ghost') : ''}
        ${canCancel ? button('cancel', approvedBefore ? 'Nobody came. Cancel' : 'Cancel booking', 'ghost') : ''}
      </div>` : ''}
    </div>
    <dialog class="bk-dialog" aria-labelledby="bk-dialog-title" aria-describedby="bk-dialog-info"></dialog>`
}

function confirmAction(type, booking, esc) {
  const quote = booking.quotes.at(-1)
  let title, info, action, back, fields = ''
  if (type === 'withdrawInvite') {
    title = 'Withdraw this invitation?'
    info = 'The current worker will no longer be able to accept. You can then invite another worker or open bidding.'
    action = 'Withdraw invitation'
    back = 'Keep invitation'
  } else if (type === 'cancel') {
    title = 'Cancel this booking?'
    info = `This closes booking ${esc(booking.id)} and releases the visit time.`
    back = 'Keep booking'
    action = 'Cancel booking'
    fields = `<label>Reason for cancelling
      <select name="reason">
        <option>Prefer not to say</option>
        <option>Plans changed</option>
        <option>The worker didn’t come</option>
        <option>Repair no longer needed</option>
        <option>Price doesn’t work for me</option>
        <option>Other</option>
      </select>
    </label>`
  } else if (type === 'issue') {
    title = 'Pause this booking?'
    info = 'Both people will see the pause. You can resume once the issue is resolved.'
    back = 'Go back'
    action = 'Pause booking'
    fields = `<p class="bk-small">Only the service operator can read this note.</p>
      <label>What happened? (optional)
        <textarea name="reason" maxlength="500" rows="3"></textarea>
      </label>`
  } else if (type === 'release') {
    title = 'Leave this job?'
    info = 'The request goes back to the customer, who can choose someone else. They’ll see your reason. You won’t be offered this visit again at this time.'
    back = 'Keep the job'
    action = 'Leave job'
    fields = `<label>Why can’t you do it?
        <textarea name="reason" maxlength="300" rows="2" required></textarea>
      </label>`
  } else if (type === 'reopen') {
    title = 'What isn’t fixed?'
    info = 'The worker sees this and comes back to finish. The approved price doesn’t change.'
    back = 'Go back'
    action = 'Send it back'
    fields = `<label>What’s still wrong?
        <textarea name="reason" maxlength="500" rows="3" required></textarea>
      </label>`
  } else if (type === 'reject') {
    action = quote.version > 1 ? 'Decline revision' : 'Decline quote'
    title = `Decline the ${money(quote.total)} ${quote.version > 1 ? 'revision' : 'quote'}?`
    info = `Work stays on hold. ${booking.lastApprovedVersion ? 'The earlier approval won’t apply again. ' : ''}The worker can send a new quote.`
    back = 'Keep reviewing'
  } else {
    title = 'Discard your changes?'
    info = `The editor will return to quote ${quote.version}. Your unsent changes will be lost.`
    action = 'Discard changes'
    back = 'Keep editing'
  }
  return `<form data-command="${type}">
    <h2 id="bk-dialog-title">${title}</h2>
    <p id="bk-dialog-info">${info}</p>
    ${fields}
    <p class="bk-error" role="alert" tabindex="-1" hidden></p>
    <div class="bk-actions">
      <button type="button" class="btn secondary" data-action="close" autofocus>${back}</button>
      <button type="submit" class="btn danger">${action}</button>
    </div>
  </form>`
}

export function renderBooking(booking, state, ui) {
  const { id, revision } = booking
  const quote = booking.quotes.at(-1)
  const draftKey = keyFor(state.actor, booking)
  const page = document.createElement('article')
  page.className = 'bk-page'
  page.innerHTML = bookingContent(booking, state, ui)
  const dialog = page.querySelector('dialog')
  const editor = page.querySelector('.bk-quote')
  const change = page.querySelector('.bk-change')
  const schedule = page.querySelector('.bk-reschedule')
  let pending = false

  const visit = page.querySelector('.bk-visit-info')
  visit.open = window.matchMedia('(min-width: 56rem)').matches ||
    !['QUOTED', 'COMPLETED', 'WORK_REPORTED'].includes(booking.stage)
  const thread = page.querySelector('.bk-messages')
  if(thread)thread.ontoggle=()=>{
    const list=thread.querySelector('ol')
    if(thread.open)list.scrollTop=list.scrollHeight
  }
  const decision = page.querySelector('.bk-decision')
  if (!seen.has(draftKey) && !booking.paused && ['QUOTED', 'COMPLETED'].includes(booking.stage)) {
    page.classList.add('bk-reveal')
    seen.add(draftKey)
    countUp()
  }

  // A changed price travels from the old total to the new one, once, so the change is seen and not only stated.
  function countUp() {
    const total = page.querySelector('.bk-summary strong')
    const from = booking.quotes.slice(0, -1).findLast(item => item.approved)?.total
    if (!total || !from || from === quote.total || calm.matches) return
    const start = performance.now() + 350
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 700)), eased = 1 - (1 - t) ** 4
      total.textContent = money(Math.round(from + (quote.total - from) * eased))
      if (t < 1 && page.isConnected) requestAnimationFrame(step)
      else total.textContent = money(quote.total)
    }
    total.textContent = money(from)
    setTimeout(() => requestAnimationFrame(step))
  }

  function clearErrors() {
    page.querySelectorAll('.bk-error, .bk-field-error').forEach(el => { el.hidden = true })
    page.querySelectorAll('[aria-invalid]').forEach(input => {
      input.removeAttribute('aria-invalid')
      input.removeAttribute('aria-errormessage')
    })
  }

  function showError(message, input) {
    const error = input ? page.querySelector('#bk-' + input.name) : (dialog.open ? dialog : page).querySelector('.bk-error')
    error.hidden = false
    error.textContent = message
    if (input) {
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-errormessage', error.id)
    }
    const target = input || error
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center', behavior: 'instant' })
  }

  async function execute(type, trigger, values = {}) {
    if (pending) return
    pending = true
    clearErrors()
    const busy = dialog.open ? dialog : page
    busy.setAttribute('aria-busy', 'true')
    const controls = page.querySelectorAll(':is(button, input, textarea, select):enabled')
    controls.forEach(control => { control.disabled = true })
    const original = trigger.innerHTML
    const slow = setTimeout(() => { trigger.textContent = 'Saving…' }, 400)
    try {
      const command = { type, id, revision, ...values }
      if (['approve', 'reject', 'done', 'confirm'].includes(type)) command.version = quote.version
      await ui.command(command)
      if(type !== 'message') saveDraft(draftKey, null)
    } catch (error) {
      if (page.isConnected) showError(error.message || 'Couldn’t save. Check the booking before trying again.')
    } finally {
      clearTimeout(slow)
      trigger.innerHTML = original
      controls.forEach(control => { control.disabled = false })
      busy.removeAttribute('aria-busy')
      pending = false
    }
  }

  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault() })
  page.addEventListener('click', event => {
    const trigger = event.target.closest('button')
    const action = trigger?.dataset.action
    if (!action || pending || event.detail > 1) return
    if (action === 'home' || action === 'bookings') return ui.go(action)
    if (action === 'worker') return ui.showWorker(booking.assignedId ?? booking.offerId)
    if (action === 'print') return window.print()
    if (action === 'edit') {
      clearErrors()
      decision.hidden = true
      change.hidden = false
      change.querySelector('h1').focus({ preventScroll: true })
      page.scrollIntoView({ block: 'start' })
      return
    }
    if (action === 'close') return dialog.close()
    if (dialogs.has(action)) {
      dialog.innerHTML = confirmAction(action, booking, ui.escape)
      dialog.showModal()
      dialog.scrollTop = 0
      return
    }
    execute(action, trigger)
  })

  function discard() {
    dialog.close()
    saveDraft(draftKey, null)
    for (const key of ['scope', 'labour', 'parts', 'reason']) {
      editor.elements[key].value = key === 'reason' ? '' : quote[key]
    }
    clearErrors()
    updateEditor()
    change.hidden = true
    decision.hidden = false
    decision.querySelector('[data-action="edit"]').focus()
  }

  function updateEditor() {
    const values = { reason: '', ...Object.fromEntries(new FormData(editor)) }
    const { labour, parts } = values
    const output = editor.querySelector('output')
    output.value = preview(labour, parts)
    output.classList.toggle('none', !quoteTotal(labour, parts))
    if (change) {
      editor.querySelector('.bk-delta').textContent = priceDelta(quoteTotal(labour, parts), quote.total)
      for (const key of ['scope', 'labour', 'parts']) {
        const changed = key === 'scope' ? values.scope.trim().replace(/\s+/g, ' ') !== quote.scope :
          values[key] !== '' && Number(values[key]) !== quote[key]
        editor.elements[key].classList.toggle('bk-modified', changed)
      }
    }
    return values
  }

  page.addEventListener('input', clearErrors)
  if (editor) {
    updateEditor()
    editor.addEventListener('input', () => saveDraft(draftKey, updateEditor()))
  }

  if (schedule) {
    const { date, window: slot } = schedule.elements
    function availableTimes() {
      const options = nextSlots(date.value, booking, Date.now())
      slot.replaceChildren(...options.map(([value, label]) => new Option(label, value)))
      if (!options.length) slot.add(new Option('Choose another date', ''))
    }
    date.addEventListener('input', availableTimes)
    availableTimes()
  }

  page.addEventListener('submit', event => {
    event.preventDefault()
    if (pending) return
    clearErrors()
    const form = event.target
    const type = form.dataset.command
    if (type === 'discard') return discard()
    const fields = Object.fromEntries(new FormData(form))
    if (form === editor) {
      const problem = quoteProblem(fields, quote)
      if (problem) return showError(problem[1], form.elements[problem[0]])
    } else if (type === 'review') {
      fields.score = Number(fields.score)
    } else if (form === schedule) {
      const now = Date.now()
      const { date, window: slot } = form.elements
      if (!fields.date || fields.date < istDate(now) || fields.date > istDate(now + 30 * day)) {
        return showError('Choose today or a date in the next 30 days.', date)
      }
      const slots = nextSlots(fields.date, booking, now)
      if (!slots.length) return showError('No other times are available. Choose a different day.', date)
      if (!slots.some(([value]) => fields.window === value)) {
        return showError('Choose a different window that hasn’t started.', slot)
      }
    }
    execute(type, event.submitter || form.querySelector('[type="submit"]'), fields)
  })
  return page
}
