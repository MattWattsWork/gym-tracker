import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { db } from '../db/db'
import { bjjTotals, formatMinutes } from '../lib/bjj'
import { todayISO } from '../lib/dates'
import { btn, card, cx, fieldLabel, muted, plural } from '../ui'
import { BjjSheet } from './BjjSheet'

/** Home's jiu-jitsu summary: this week's mat time and a quick way to log a session. */
export function BjjCard() {
  const [open, setOpen] = useState(false)
  const sessions = useLiveQuery(() => db.bjjSessions.toArray(), [])
  if (!sessions) return null
  const totals = bjjTotals(sessions, todayISO())

  return (
    <section className={card} aria-labelledby="bjj-heading">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="bjj-heading" className={fieldLabel}>
            Jiu-jitsu
          </h2>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatMinutes(totals.weekMinutes)}</p>
          <p className={cx('text-sm', muted)}>
            this week · {plural(totals.weekSessions, 'session')}
            {totals.monthMinutes > 0 && ` · ${formatMinutes(totals.monthMinutes)} this month`}
          </p>
        </div>
        <Link to="/bjj" className={cx(btn('ghost', 'md'), '-mr-2 px-2')} aria-label="See all jiu-jitsu sessions">
          All
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>
      <button type="button" className={cx(btn('secondary', 'md'), 'mt-3 w-full')} onClick={() => setOpen(true)}>
        <Plus className="size-5" aria-hidden />
        Log jiu-jitsu
      </button>
      <BjjSheet open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
