import { useLiveQuery } from 'dexie-react-hooks'
import { Download, FileSpreadsheet, HardDrive, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { exportCsv, exportJsonBackup, readBackupFile } from '../backupActions'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { InstallHint } from '../components/InstallHint'
import { PageHeader } from '../components/PageHeader'
import { SampleDataControls } from '../components/SampleDataControls'
import { Segmented } from '../components/Segmented'
import { useToast } from '../components/Toast'
import { replaceAllData } from '../db/backup'
import { db } from '../db/db'
import type { BackupData } from '../lib/backup'
import { formatDate, relativeDays, todayISO } from '../lib/dates'
import type { WeightUnit } from '../lib/units'
import { updateSettings, useSettings, type ThemeChoice } from '../settings'
import { getPlanOverview } from '../db/plan'
import { btn, card, cx, fieldLabel, muted, plural } from '../ui'

const UNIT_OPTIONS: ReadonlyArray<{ value: WeightUnit; label: string }> = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'lb', label: 'Pounds (lb)' },
]

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeChoice; label: string }> = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** Where you are in the strength plan. */
function PlanStatus({ unit }: { unit: WeightUnit }) {
  const overview = useLiveQuery(() => getPlanOverview(unit), [unit])
  if (!overview) return null
  const { state, title } = overview
  const notStarted = state.block === 1 && state.doneCount === 0
  return (
    <p className={cx('text-sm', muted)}>
      {notStarted
        ? 'Not started. Start it from Home: the first session is a strength test.'
        : state.blockComplete
          ? `Block ${state.block} complete (${state.totalCount} of ${state.totalCount}). Start block ${state.block + 1} from Home.`
          : `Block ${state.block} · next: ${title} · ${state.doneCount} of ${state.totalCount} done`}
    </p>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card} aria-label={title}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Storage usage and whether the browser has promised not to clear it. */
function useStorageStatus() {
  const [status, setStatus] = useState<{ persisted?: boolean; usage?: number }>({})
  useEffect(() => {
    void (async () => {
      const persisted = await navigator.storage?.persisted?.().catch(() => undefined)
      const estimate = await navigator.storage?.estimate?.().catch(() => undefined)
      setStatus({ persisted, usage: estimate?.usage })
    })()
  }, [])
  return status
}

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

export default function SettingsPage() {
  const toast = useToast()
  const settings = useSettings()
  const storage = useStorageStatus()
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [importErrors, setImportErrors] = useState<string[] | null>(null)
  const [pendingImport, setPendingImport] = useState<{ data: BackupData; exportedAt?: string } | null>(null)
  const counts = useLiveQuery(async () => ({ workouts: await db.workouts.count(), sets: await db.sets.count() }), [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } catch {
      toast('Something went wrong. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const exportJson = () =>
    run(async () => {
      const outcome = await exportJsonBackup()
      if (outcome !== 'cancelled') toast('Backup saved', 'success')
    })

  const exportSpreadsheet = () =>
    run(async () => {
      const outcome = await exportCsv()
      if (outcome !== 'cancelled') toast('CSV saved', 'success')
    })

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // allow choosing the same file again
    if (!file) return
    setImportErrors(null)
    const result = await readBackupFile(file)
    if (result.ok) setPendingImport({ data: result.data, exportedAt: result.exportedAt })
    else setImportErrors(result.errors)
  }

  const confirmImport = () =>
    run(async () => {
      if (!pendingImport) return
      const { data } = pendingImport
      setPendingImport(null)
      await replaceAllData(data)
      toast(`Restored ${plural(data.workouts.length, 'workout')}`, 'success')
    })

  const lastBackupDate = settings.lastBackupAt ? todayISO(new Date(settings.lastBackupAt)) : undefined

  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-4">
        <InstallHint />

        <Section title="Strength plan">
          <PlanStatus unit={settings.unit} />
        </Section>

        <Section title="Weight unit">
          <Segmented
            label="Weight unit"
            options={UNIT_OPTIONS}
            value={settings.unit}
            onChange={(unit) => updateSettings({ unit })}
          />
          <p className={cx('mt-2 text-sm', muted)}>
            Changes what you see and type. Weights are always saved in kg, so switching back and
            forth loses nothing.
          </p>
        </Section>

        <Section title="Appearance">
          <Segmented
            label="Theme"
            options={THEME_OPTIONS}
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
          />
          <p className={cx('mt-2 text-sm', muted)}>“Phone” follows your phone’s light or dark setting.</p>
        </Section>

        <Section title="Backup">
          <p className="text-sm">
            Your workouts are stored only on this device. Export a backup now and then and keep it
            somewhere safe, such as Files or iCloud Drive.
          </p>
          <p
            className={cx(
              'mt-2 text-sm font-medium',
              lastBackupDate ? muted : 'text-amber-700 dark:text-amber-400',
            )}
          >
            {lastBackupDate
              ? `Last backup: ${formatDate(lastBackupDate)} (${relativeDays(lastBackupDate)})`
              : 'No backup yet'}
          </p>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              className={cx(btn('primary'), 'w-full')}
              disabled={busy}
              onClick={() => void exportJson()}
            >
              <Download className="size-5" aria-hidden />
              Export backup (JSON)
            </button>
            <button
              type="button"
              className={cx(btn('secondary'), 'w-full')}
              disabled={busy}
              onClick={() => void exportSpreadsheet()}
            >
              <FileSpreadsheet className="size-5" aria-hidden />
              Export sets for a spreadsheet (CSV)
            </button>
            <button
              type="button"
              className={cx(btn('secondary'), 'w-full')}
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <Upload className="size-5" aria-hidden />
              Restore from a backup…
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void onFileChosen(e)}
            />
          </div>
          <p className={cx('mt-2 text-xs', muted)}>
            The CSV is for viewing in Excel or Numbers; only a JSON backup can be restored.
          </p>

          {importErrors && (
            <div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              <p className="font-semibold">That file can’t be restored. Nothing was changed.</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {importErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section title="Storage">
          <p className="flex items-start gap-2 text-sm">
            <HardDrive className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {counts ? `${plural(counts.workouts, 'workout')} and ${plural(counts.sets, 'set')}` : '…'}
              {storage.usage !== undefined && ` · about ${formatBytes(storage.usage)}`}
            </span>
          </p>
          <p className={cx('mt-2 text-sm', muted)}>
            {storage.persisted
              ? 'Your browser has agreed not to clear this data automatically.'
              : 'Your browser may clear this data if the device runs very low on space, so keep a backup.'}
          </p>
        </Section>

        <Section title="Sample data">
          <p className={cx('text-sm', muted)}>
            Ten weeks of example workouts, so you can see the charts and records working. They are
            marked “Sample workout”, and clearing them never touches workouts you logged yourself.
          </p>
          <SampleDataControls className="mt-4" />
        </Section>

        <section className="px-1 pb-2">
          <p className={fieldLabel}>About</p>
          <p className={cx('mt-1 text-sm', muted)}>
            Gym Tracker works offline. No account, no server, no ads and no tracking: everything stays
            on this device.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={pendingImport !== null}
        title="Replace all data?"
        message={
          pendingImport && (
            <>
              <p>
                The backup
                {pendingImport.exportedAt
                  ? ` from ${formatDate(todayISO(new Date(pendingImport.exportedAt)))}`
                  : ''}{' '}
                has {plural(pendingImport.data.workouts.length, 'workout')} and{' '}
                {plural(pendingImport.data.sets.length, 'set')}
                {pendingImport.data.bjjSessions?.length
                  ? ` and ${plural(pendingImport.data.bjjSessions.length, 'jiu-jitsu session')}`
                  : ''}
                .
              </p>
              <p className="mt-2">
                It will replace everything on this device
                {counts ? ` (${plural(counts.workouts, 'workout')})` : ''}. This can’t be undone, so
                export a backup first if you might want the current data.
              </p>
            </>
          )
        }
        confirmLabel="Replace"
        destructive
        onConfirm={() => void confirmImport()}
        onCancel={() => setPendingImport(null)}
      />
    </>
  )
}
