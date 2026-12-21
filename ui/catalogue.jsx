import {createRoot} from 'react-dom/client'
import {Dialog} from '@base-ui/react/dialog'
import {DialogContent, TradeTabs} from './controls.jsx'

// The existing router replaces the home element on navigation. Release the portal
// with its host, including when Back or a session change dismisses the page.
class TradePicker extends HTMLElement {
  show(trigger) {
    this.root = createRoot(this)
    this.root.render(
      <Dialog.Root defaultOpen onOpenChangeComplete={open => {
        if (!open) this.remove()
      }}>
        <DialogContent title="Choose a repair" returnTo={trigger}
          description="Shivaji Nagar · ₹0 visit fee. Approve the quote before work starts.">
          <TradeTabs initial={trigger.dataset.trade}/>
        </DialogContent>
      </Dialog.Root>
    )
  }

  disconnectedCallback() {
    const root = this.root
    queueMicrotask(() => root.unmount())
  }
}
customElements.define('lw-trade-picker', TradePicker)

export function openTrade(trigger) {
  const host = document.createElement('lw-trade-picker')
  trigger.closest('.services').append(host)
  host.show(trigger)
}
