import { PageHeader } from '../components/PageHeader'
import { SampleDataControls } from '../components/SampleDataControls'
import { card, cx, muted } from '../ui'

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-4">
        <section className={card} aria-labelledby="sample-heading">
          <h2 id="sample-heading" className="font-semibold">
            Sample data
          </h2>
          <p className={cx('mt-1 text-sm', muted)}>
            Ten weeks of example workouts, so you can see the charts and records working. They are
            marked “Sample workout” and clearing them never touches workouts you logged yourself.
          </p>
          <SampleDataControls className="mt-4" />
        </section>

        <p className={cx('px-1 text-sm', muted)}>
          Units (kg/lb), theme, and backup export/import arrive in stage (d).
        </p>
      </div>
    </>
  )
}
