import { Fragment, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Layout } from '../components/Layout'
import { Markup, SubmissionContext, type Submit } from '../shared/Markup'
import { createWorkspace, type Page } from './workspace'

export function App() {
  const [screen, setScreen] = useState<{ page: Page; revision: number }>()
  const submit = useRef<Submit | null>(null)
  useEffect(() => {
    const root = document.getElementById('app')!
    let revision = 0
    const workspace = createWorkspace(root, page => {
      // Tabulator, Mapbox and the card previews mount after the new DOM commits.
      flushSync(() => setScreen({ page, revision: ++revision }))
    })
    submit.current = workspace.submit
    void workspace.start()
    return workspace.stop
  }, [])
  if (!screen) return <p className="loading">Home-ERP…</p>
  const { page, revision } = screen
  return <SubmissionContext.Provider value={submit.current}>
    <Fragment key={revision}>{'html' in page ? <Markup html={page.html} /> : <Layout {...page} />}</Fragment>
  </SubmissionContext.Provider>
}
