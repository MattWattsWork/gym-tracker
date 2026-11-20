import { readAllData } from './db/backup'
import { backupToCsvRows, createBackupFile, parseBackup, type ParseResult } from './lib/backup'
import { toCsv } from './lib/csv'
import { todayISO } from './lib/dates'
import { saveFile, type SaveOutcome } from './files'
import { updateSettings } from './settings'

/** Exports everything as JSON and records the backup date (unless the user cancelled). */
export async function exportJsonBackup(): Promise<SaveOutcome> {
  const file = createBackupFile(await readAllData())
  const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' })
  const outcome = await saveFile(blob, `gym-tracker-backup-${todayISO()}.json`)
  if (outcome !== 'cancelled') updateSettings({ lastBackupAt: file.exportedAt })
  return outcome
}

/** Exports one row per set for spreadsheets. Not a restorable backup. */
export async function exportCsv(): Promise<SaveOutcome> {
  const { header, rows } = backupToCsvRows(await readAllData())
  const blob = new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' })
  return saveFile(blob, `gym-tracker-sets-${todayISO()}.csv`)
}

/** Reads and fully validates a chosen backup file. Nothing is changed yet. */
export async function readBackupFile(file: File): Promise<ParseResult> {
  if (file.size > 50 * 1024 * 1024) return { ok: false, errors: ['That file is too large to be a backup.'] }
  return parseBackup(await file.text())
}
