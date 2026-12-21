// Generate the additional inline SVG paths. No icon library is loaded at runtime.
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Play, Pause, Plus, Star, Printer, PhoneCall, Camera, ContactRound, MessageSquareQuote, HandCoins, IndianRupee, Send, AlarmClockCheck, BriefcaseBusiness, Hammer, Wrench, Zap, Sparkles, CalendarRange, UserRoundSearch, UsersRound} from 'lucide-react'
import {writeFileSync,copyFileSync} from 'node:fs'
const glyphs={Play, Pause, Plus, Star, Printer, PhoneCall, Camera, ContactRound, MessageSquareQuote, HandCoins, IndianRupee, Send, AlarmClockCheck, BriefcaseBusiness, Hammer, Wrench, Zap, Sparkles, CalendarRange, UserRoundSearch, UsersRound}
const paths=Object.fromEntries(Object.entries(glyphs).map(([key,glyph])=>[
  key.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase(),
  renderToStaticMarkup(createElement(glyph)).replace(/^<svg[^>]*>|<\/svg>$/g,'')
]))
writeFileSync(new URL('../public/glyphs.js',import.meta.url),'// Lucide · ISC licence in assets/lucide-current.txt\nexport default '+JSON.stringify(paths,null,2)+';\n')
copyFileSync(new URL('./node_modules/lucide-react/LICENSE',import.meta.url),new URL('../public/assets/lucide-current.txt',import.meta.url))
