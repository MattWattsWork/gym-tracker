import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router'
import { BottomNav } from './components/BottomNav'
import { ToastProvider } from './components/Toast'
import ExercisesPage from './pages/ExercisesPage'
import HistoryPage from './pages/HistoryPage'
import HomePage from './pages/HomePage'
import SettingsPage from './pages/SettingsPage'

// The chart library is large, so the progress pages load only when first opened.
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const ExerciseProgressPage = lazy(() => import('./pages/ExerciseProgressPage'))
const BjjPage = lazy(() => import('./pages/BjjPage'))
import WorkoutPage from './pages/WorkoutPage'
import { btn } from './ui'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-lg p-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-300">{this.state.error.message}</p>
        <p className="mt-2 text-sm text-zinc-500">
          Your saved workouts are stored on this device and are not affected.
        </p>
        <button type="button" className={`${btn('primary')} mt-6 w-full`} onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    )
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ToastProvider>
          <ScrollToTop />
          <main className="mx-auto min-h-dvh max-w-lg px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/workout/:id" element={<WorkoutPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/progress" element={<ProgressPage />} />
                <Route path="/progress/:id" element={<ExerciseProgressPage />} />
                <Route path="/exercises" element={<ExercisesPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/bjj" element={<BjjPage />} />
                <Route path="*" element={<HomePage />} />
              </Routes>
            </Suspense>
          </main>
          <BottomNav />
        </ToastProvider>
      </HashRouter>
    </ErrorBoundary>
  )
}
