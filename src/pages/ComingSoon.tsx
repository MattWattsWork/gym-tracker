import { PageHeader } from '../components/PageHeader'
import { card, cx, muted } from '../ui'

/** Placeholder for pages built in a later stage. */
function ComingSoon({ title, stage, what }: { title: string; stage: string; what: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className={card}>
        <p className="font-semibold">Coming in stage ({stage})</p>
        <p className={cx('mt-1 text-sm', muted)}>{what}</p>
      </div>
    </>
  )
}

export const HistoryPage = () => (
  <ComingSoon title="History" stage="b" what="Past workouts, newest first, with search by exercise." />
)

export const ProgressPage = () => (
  <ComingSoon
    title="Progress"
    stage="c"
    what="Charts for top set, estimated 1RM and volume, plus personal records."
  />
)

export const SettingsPage = () => (
  <ComingSoon title="Settings" stage="d" what="kg/lb, theme, backup export and import." />
)
