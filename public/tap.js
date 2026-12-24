import {icon} from './icons.js'

const choices = {
  spout: {label: 'Spout', text: 'The tap leaks at the spout.'},
  handle: {label: 'Handle', text: 'The tap leaks at the handle.'},
  base: {label: 'Base', text: 'The tap leaks at the base.'},
  unsure: {label: 'I’m not sure', text: 'I’m not sure where the tap leaks.'}
}

function words(value) {
  return ' ' + value.toLowerCase().replace(/[’']/g, '').replace(/[\s\p{P}]+/gu, ' ').trim() + ' '
}

export function tapDetail(note, choice) {
  const sentence = choices[choice].text
  if (words(note).includes(words(sentence))) {
    return {sentence, value: note, warning: 'This is already in your details.'}
  }
  const value = note + (note && !/\s$/.test(note) ? '\n' : '') + sentence
  // Count the same UTF-16 units as the textarea and the server. Never trim the draft.
  const extra = value.length - 500
  if (extra > 0) {
    return {
      sentence, value: note, overflow: true,
      warning: `Remove ${extra} character${extra === 1 ? '' : 's'} from your details to fit this sentence.`
    }
  }
  return {sentence, value}
}

// One line drawing. The selected part fills with colour, so no marker has to line up with a photo.
const diagram = `<svg viewBox="0 0 320 250" aria-hidden="true">
  <path class="tap-counter" d="M24 226H296"/>
  <g data-part="spout"><path d="M150 96V78a42 42 0 0 0-84 0v44h18V78a24 24 0 0 1 48 0v18Z"/><path d="M61 122h28v14H61Z"/></g>
  <path d="M146 96h40v96h-40Z"/>
  <g data-part="handle"><path d="M186 122h26v28h-26Z"/><path d="M212 129h10l34-46 12 9-40 58h-16Z"/></g>
  <g data-part="base"><path d="M138 192h56v14h-56Z"/><path d="M128 206h76v20h-76Z"/></g>
  <path class="tap-drip" d="M75 150c5 8 8 12 8 17a8 8 0 0 1-16 0c0-5 3-9 8-17Z"/>
</svg>`

export function openTap(note, trigger) {
  if (!note?.isConnected || document.querySelector('dialog.tap-picker[open]')) return
  const dialog = document.createElement('dialog')
  dialog.className = 'tap-picker'
  dialog.setAttribute('aria-labelledby', 'tap-heading')
  const options = Object.entries(choices)
  dialog.innerHTML = `
    <div class="tap-heading dialog-head">
      <h2 id="tap-heading">Where is it leaking?</h2>
      <button type="button" class="tap-close close" aria-label="Close" autofocus>${icon('x', 24)}</button>
    </div>
    <div class="tap-figure">${diagram}</div>
    <div class="tap-choices" role="radiogroup" aria-labelledby="tap-heading">
      ${options.map(([id, {label}]) => `
        <label><input id="tap-${id}" type="radio" name="leak" value="${id}">${label}</label>`).join('')}
    </div>
    <div class="tap-preview" role="status" aria-atomic="true">
      <p>Choose the part that leaks.</p>
      <p class="tap-warning" hidden></p>
    </div>
    <button type="button" class="tap-add btn full" disabled>Add to details</button>
    <button type="button" class="tap-edit btn secondary full" hidden>Edit details</button>`
  const close = () => dialog.close()
  const controller = new AbortController()
  const {signal} = controller
  let restore = trigger
  dialog.addEventListener('close', () => {
    controller.abort()
    dialog.remove()
    if (restore?.isConnected && !document.querySelector('dialog[open]')) restore.focus()
  }, {once: true})
  document.body.append(dialog)
  dialog.showModal()
  window.addEventListener('hashchange', close, {signal})
  window.addEventListener('pagehide', close, {signal})
  const add = dialog.querySelector('.tap-add')
  const edit = dialog.querySelector('.tap-edit')
  const preview = dialog.querySelector('.tap-preview p')
  const warning = dialog.querySelector('.tap-warning')
  dialog.querySelector('.tap-close').onclick = close
  edit.onclick = () => { restore = note; close() }

  function previewSelection() {
    const id = dialog.querySelector('input:checked').value
    const plan = tapDetail(note.value, id)
    preview.textContent = plan.sentence
    warning.textContent = plan.warning ?? ''
    warning.hidden = !plan.warning
    add.disabled = !!plan.warning
    edit.hidden = !plan.overflow
    return plan
  }
  dialog.onchange = previewSelection
  add.onclick = () => {
    if (!dialog.open || !note.isConnected) return
    const plan = previewSelection()
    if (plan.warning) return
    note.value = plan.value
    note.dispatchEvent(new Event('input', {bubbles: true}))
    close()
  }
}
