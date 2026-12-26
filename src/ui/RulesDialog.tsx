import type { Signs } from '../match/types'
import type { Rules } from '../setup'
import { Dialog } from './Dialog'

const SIGNS: Record<Signs, string> = { same: 'same in both', reversed: 'reversed', ignore: 'ignored' }

export function RulesDialog({ rules, signs, names, close, apply }: { rules: Rules; signs: Signs; names: [string, string]; close: () => void; apply: (r: Rules) => void }) {
  return (
    <Dialog title="Matching rules" close={close}>
      <form class="rules" onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        const number = (name: string, most: number) => Math.min(most, Number(String(form.get(name)).replace(',', '.')) || 0)
        close()
        apply({ days: Math.round(number('days', 90)), tolerance: number('tolerance', 1e6), percent: number('percent', 50), sums: form.has('sums'), signs: (form.get('signs') || null) as Signs | null })
      }}>
        <Field name="days" value={rules.days} title="Days apart at most" text="How long a payment may take from one file to the other" />
        <Field name="tolerance" value={rules.tolerance} title="Accepted difference" text="Such as 0.05 for rounding. Differences stay visible in the sum at the top" />
        <Field name="percent" value={rules.percent} title="Or in percent of the amount" text="Such as 3 when a card company keeps a fee" />
        <label><span>Plus and minus</span>
          <select name="signs" defaultValue={rules.signs ?? ''}>
            <option value="">Automatic{rules.signs ? '' : `: ${SIGNS[signs]}`}</option>
            <option value="same">Same in both files</option><option value="reversed">Reversed in {names[1]}</option><option value="ignore">Ignore signs</option>
          </select></label>
        <label class="check"><input type="checkbox" name="sums" defaultChecked={rules.sums} />
          <span>Look for rows that add up to one amount<small>Such sums are only proposed, never matched on their own</small></span></label>
        <p class="do"><button class="main">Compare again</button></p>
      </form>
    </Dialog>
  )
}

/** A plain text field, because number fields refuse a decimal comma in most of the world. */
const Field = ({ name, value, title, text }: { name: string; value: number; title: string; text: string }) => (
  <label><span>{title}<small>{text}</small></span><input name={name} inputMode="decimal" autocomplete="off" pattern="\s*\d*[.,]?\d*\s*" title="A number such as 2 or 0.05" defaultValue={String(value)} /></label>
)
