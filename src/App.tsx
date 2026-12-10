// Two surfaces: the public page at / (browser only) and the app at /app. The installed app never shows the public page.
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppRoot from './app/AppRoot.tsx'
import { LangProvider } from './i18n/index.tsx'
import { isRunningInstalled } from './lib/installed.ts'

const PublicPage = lazy(() => import('./public/PublicPage.tsx'))

export default function App() {
  return (
    <LangProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              isRunningInstalled() ? (
                <Navigate to="/app" replace />
              ) : (
                <Suspense fallback={<div className="min-h-full bg-bg" />}>
                  <PublicPage />
                </Suspense>
              )
            }
          />
          <Route path="/app" element={<AppRoot />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </LangProvider>
  )
}
