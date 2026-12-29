import { useState } from 'react'
import { addBjjSession, deleteBjjSession, updateBjjSession } from '../db/bjj'
import type { BjjSession } from '../db/db'
import { BJJ_KINDS, formatMinutes, parseMinutes, type BjjKind } from '../lib/bjj'
import { todayISO } from '../lib/dates'
import { btn, chip, cx, fieldLabel, textInput } from '../ui'
import { ConfirmDialog } from './ConfirmDialog'
import { NumberField } from './NumberField'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

const QUICK_MINUTES = [60, 75, 90, 120]

interface BjjSheetProps {
  open: boolean
  onClose: () => void
  /** Editing an existing session; logging a new one when missing. */
  session?: BjjSession
}

/** Log or edit time on the mats. */
export function BjjSheet({ open, onClose, session }: BjjSheetProps) {
  return (
    <Sheet open={open} title={session ? 'Edit jiu-jitsu session' : 'Log jiu-jitsu'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh each time. */}
      <BjjForm key={session?.id ?? 'new'} session={session} onDone={onClose} />
    </Sheet>
  )
}

function BjjForm({ session, onDone }: { session?: BjjSession; onDone: () => void }) {
  const toast = useToast()
  const [date, setDate] = useState(session?.date ?? todayISO())
  const [minutes, setMinutes] = useState(String(session?.minutes ?? 90))
  const [kind, setKind] = useState<BjjKind>(session?.kind ?? 'class')
  const [notes, setNotes] = useState(session?.notes ?? '')
  const [invalid, setInvalid] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const parsed = parseMinutes(minutes)

  async function save() {
    if (parsed === null || !date) {
      setInvalid(true)
      return
    }
    try {
      const input = { date, minutes: parsed, kind, notes }
      if (session) await updateBjjSession(session.id, input)
      else await addBjjSession(input)
      toast(session ? 'Session updated' : `Logged ${formatMinutes(parsed)} of jiu-jitsu`, 'success')
      onDone()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save the session.', 'error')
    }
  }

  async function remove() {
    if (!session) return
    try {
      await deleteBjjSession(session.id)
      toast('Session deleted', 'success')
      onDone()
    } catch {
      toast('Could not delete the session.', 'error')
    }
  }

  return (
    <form
      className="space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <label className="block">
        <span className={fieldLabel}>Date</span>
        <input
          type="date"
          required
          value={date}
          max={todayISO()}
          onChange={(e) => setDate(e.target.value)}
          className={cx(textInput, 'mt-1')}
        />
      </label>

      <div>
        <NumberField
          id="bjj-minutes"
          label="Time"
          hint={parsed !== null ? formatMinutes(parsed) : 'minutes'}
          value={minutes}
          onChange={(v) => {
            setMinutes(v)
            setInvalid(false)
          }}
          mode="numeric"
          step={15}
          min={1}
          invalid={invalid}
        />
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick times">
          {QUICK_MINUTES.map((m) => (
            <button key={m} type="button" className={chip(parsed === m)} onClick={() => setMinutes(String(m))}>
              {formatMinutes(m)}
            </button>
          ))}
        </div>
        {invalid && (
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">Enter a time from 1 to 600 minutes.</p>
        )}
      </div>

      <div>
        <span className={fieldLabel}>Type</span>
        <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label="Type">
          {BJJ_KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={kind === k.value}
              className={chip(kind === k.value)}
              onClick={() => setKind(k.value)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className={fieldLabel}>Notes (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="What you worked on"
          className={cx(textInput, 'mt-1 h-auto py-2')}
        />
      </label>

      <button type="submit" className={cx(btn('primary'), 'w-full')}>
        {session ? 'Save changes' : 'Log session'}
      </button>
      {session && (
        <button type="button" className={cx(btn('ghostDanger', 'md'), 'w-full')} onClick={() => setConfirmDelete(true)}>
          Delete session
        </button>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this session?"
        message="This can't be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          setConfirmDelete(false)
          void remove()
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  )
}
