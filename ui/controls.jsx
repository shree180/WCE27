import {useId, useState} from 'react'
import {Dialog as Primitive} from '@base-ui/react/dialog'
import {Tabs} from '@base-ui/react/tabs'
import {LayoutGroup, motion, useReducedMotion} from 'motion/react'
import {ArrowRight, ArrowUpRight, ChevronRight, Search, X} from 'lucide-react'
import {catalogue, trades} from '../public/catalogue.js'

export const names = Object.keys(trades)
export const request = item => '#request/'+item.trade+'/'+catalogue.indexOf(item)

export function RepairSearch({placeholder = 'Try “kitchen faucet”', compact = false}) {
  return <form role="search" id="find" className="repair-finder">
    <div className="finder-field">
      <Search size={22} aria-hidden />
      <input id="query" type="search" aria-label="Search repairs" autoComplete="off" maxLength={80}
        placeholder={placeholder} role="combobox" aria-expanded="false" aria-controls="matches"
        aria-autocomplete="list" enterKeyHint="search" />
      <button type="button" aria-label="Clear search" className="clear" hidden><X size={17}/></button>
      <button type="submit" aria-label="Search" className="submit-search">
        {!compact && <span>Search</span>} <ArrowRight size={21}/>
      </button>
    </div>
    <div id="results" hidden>
      <p id="no-match" hidden>Choose a trade to describe this repair.</p>
      <div id="matches" role="listbox" aria-label="Matching repairs"/>
    </div>
    <span className="visually-hidden" role="status"/>
  </form>
}

// shadcn/ui base-nova Dialog (adapted to the three themes). See shadcn-license.txt.
export function DialogContent({children, title, description, returnTo}) {
  return <Primitive.Portal>
    <Primitive.Backdrop data-slot="dialog-overlay" className="lw-dim"/>
    <Primitive.Popup data-slot="dialog-content" className="lw-sheet"
      finalFocus={returnTo ? () => returnTo.isConnected ? returnTo : false : undefined}>
      <div data-slot="dialog-header" className="lw-sheet-heading">
        <Primitive.Title data-slot="dialog-title">{title}</Primitive.Title>
        <Primitive.Close data-slot="dialog-close" aria-label="Close"><X size={21}/></Primitive.Close>
      </div>
      <Primitive.Description data-slot="dialog-description">{description}</Primitive.Description>
      {children}
    </Primitive.Popup>
  </Primitive.Portal>
}

// Adapted from Elia Kuratli's Arc UI Animated Tabs on 21st.dev (arc-license.txt).
// Base UI owns focus and selection. A scoped shared layout moves the selection on interruption.
export function TradeTabs({initial = names[0]}) {
  const [active, select] = useState(initial)
  const group = useId()
  const reduced = useReducedMotion()
  return <Tabs.Root value={active} onValueChange={select} className="trade-tabs">
    <LayoutGroup id={group}>
      <Tabs.List className="trade-tablist" aria-label="Trades" activateOnFocus>
        {names.map(name => <Tabs.Tab key={name} value={name}>
          {active === name && <motion.span layoutId="selection" layoutDependency={active}
            className="tab-highlight" aria-hidden transition={reduced ? {duration:0} :
              {type:'spring', bounce:0, duration:.33}}/>}
          <span>{name}</span>
        </Tabs.Tab>)}
      </Tabs.List>
    </LayoutGroup>
    {names.map(name => <Tabs.Panel key={name} value={name}>
      {catalogue.filter(item => item.trade === name).map(item =>
        <a href={request(item)} key={item.task}>{item.task}<ChevronRight size={18}/></a>)}
      <a className="all-trade" href={'#request/'+name+'/custom'}>Other {name.toLowerCase()} repair<ArrowUpRight size={18}/></a>
    </Tabs.Panel>)}
  </Tabs.Root>
}

export function Catalogue({initial, children, className, label}) {
  return <Primitive.Root>
    <Primitive.Trigger className={className} aria-label={label} data-slot="dialog-trigger">
      {children}
    </Primitive.Trigger>
    <DialogContent title="Choose a repair" description="Shivaji Nagar · ₹0 visit fee. Approve the quote before work starts.">
      <TradeTabs initial={initial}/>
    </DialogContent>
  </Primitive.Root>
}
