import { api, patch, post, setIdentity, type ApiError } from '../data/api-client'
import type { Actor } from '../data/types'
import type { Notice, Screen } from '../components/Layout'
import { login, confirmEmail } from '../components/auth.js'
import type { Submit } from '../shared/Markup'
import { esc } from '../shared/fields.js'
import { applyPreferences, T, preferences } from '../i18n/preferences'
import { loadScreen, disposePage } from './pages'
import { sectionRoute } from './navigation'
import { linkGone } from '../actions/inputs.js'
import { accountsForms } from '../actions/accounts.js'
import { openAccount, registerPayment } from '../modules/transactions/actions'
import { saveSettlement } from '../modules/settlements/actions'
import { saveProduct } from '../modules/catalog/form'
import { inventoryForms } from '../actions/inventory.js'
import { recordForms } from '../actions/records.js'
import { createButtons } from '../actions/buttons.js'
import { inlineActions } from '../actions/inline.js'
import { createCalendar } from '../actions/calendar.js'
import { clickHandler } from '../actions/click.js'
import { bindEvents, confirmFinanceChange } from '../actions/events.js'
import { feedback } from '../actions/feedback.js'

type PublicPage = { html: string }
export type Page = PublicPage | Screen
type Handler = (form: HTMLFormElement, data: FormData, button: HTMLElement | null) => Promise<string | null | void>
type Login = { mode: string; identifier: string; notice: string; cooldownUntil: number }
type Session = {
  actor?: Actor; busy: boolean; flash?: Notice; signInState: Login
  toastTimer?: number; picker?: unknown; confirmedLink?: { token: string; email: string }
}

export function createWorkspace(root: HTMLElement, display: (page: Page) => void) {
  const lifetime = new AbortController()
  const { signal } = lifetime
  let revision = 0
  let menuRoute: ReturnType<typeof sectionRoute> | undefined
  const signInState = { mode: 'password', identifier: '', notice: '', cooldownUntil: 0 }
  const state: Session = { busy: false, signInState }
  const codeWait = () => Math.max(0, Math.ceil((signInState.cooldownUntil - Date.now()) / 1000))
  const ctx = Object.assign(state, { root, render, approveNavigation, signIn, signInState, showLogin, codeWait, signedOut })
  const tools = feedback(ctx)
  Object.assign(ctx, tools)

  // Check link and filter changes before the browser adds a history entry.
  // Back, Forward and manually edited hashes still need the hashchange guard.
  let approvedHash: string | undefined
  function sameScope(route: ReturnType<typeof sectionRoute>) {
    return menuRoute && route.base === menuRoute.base && route.opening === menuRoute.opening
  }
  function canLeave(hash: string) {
    if (!menuRoute?.base.startsWith('#settlements')) return true
    const finance = root.querySelector('.finance')
    return !finance || confirmFinanceChange(finance, { keepTrial: sameScope(sectionRoute(hash)) })
  }
  function approveNavigation(hash: string) {
    if (hash === location.hash || !menuRoute?.base.startsWith('#settlements')) return true
    if (!canLeave(hash)) return false
    approvedHash = hash
    return true
  }

  function paint(page: Page) {
    if (signal.aborted) return
    disposePage()
    state.picker = undefined
    clearTimeout(state.toastTimer)
    root.querySelector(':scope > .toast-host')?.remove()
    menuRoute = 'view' in page && page.view.menu ? sectionRoute(location.hash) : undefined
    const keepDrawer = menuRoute && root.querySelector('.desk.side-open')
    display(page)
    if (keepDrawer) tools.toggleDrawer(true)
    for (const bar of root.querySelectorAll<HTMLElement>('[data-bar]')) bar.style.width = bar.dataset.bar + '%'
    const toast = root.querySelector('.toast-host')
    if (toast) state.toastTimer = window.setTimeout(() => toast.remove(), 3600)
  }

  async function signIn() {
    const actor = await api<Actor>('/auth/me')
    if (signal.aborted) return
    setIdentity(actor)
    state.actor = actor
    applyPreferences(actor)
    if (!actor.language) await patch('/auth/preferences', { language: preferences().language }).catch(() => {})
  }

  async function showLogin(message = '') {
    const rev = ++revision
    const methods = await api<{ emailCode: boolean }>('/auth/methods').catch(() => undefined)
    if (rev !== revision) return
    paint({ html: login(message, { ...signInState, emailCode: Boolean(methods?.emailCode), wait: codeWait() }) })
  }

  function signedOut(error: ApiError) {
    if (error.status !== 401) return false
    state.actor = undefined
    setIdentity()
    void showLogin(T('登录已过期，请重新登录。', 'Your session ended. Sign in to continue.'))
    return true
  }

  async function render() {
    menuRoute = undefined
    const rev = ++revision
    const { actor, flash } = state
    if (location.hash.startsWith('#confirm-email/')) {
      const token = location.hash.slice('#confirm-email/'.length)
      const checked = state.confirmedLink?.token === token
        ? { email: state.confirmedLink.email, done: true }
        : await post<{ email: string }>('/auth/email/check', { token }).catch((error: ApiError) =>
          ({ error: [400, 404].includes(error.status ?? 0) ? linkGone() : error.message }))
      if (rev === revision) paint({ html: confirmEmail({ token, signedIn: Boolean(actor), ...checked }) })
      return
    }
    if (!actor) {
      state.flash = undefined
      return showLogin(flash?.error ? flash.text : '')
    }
    if (location.hash === '#account') return location.replace('#settings/account')
    if (location.hash === '#acting') return location.replace('#people/acting')
    const [selected, id, batch] = location.hash.slice(1).split('/')
    if (selected === 'transactions') {
      const params = new URLSearchParams(id)
      params.set('section', 'history')
      return location.replace('#settlements/' + params)
    }
    const active = selected === 'outbound' ? 'orders' : selected === 'dbview' ? 'database' : selected || 'overview'
    try {
      const page: Screen = await loadScreen(actor, active, id, batch)
      if (rev !== revision || signal.aborted) return
      state.flash = undefined
      paint({ ...page, notice: flash })
      await page.view.mount?.(root)
    } catch (caught) {
      const error = caught as ApiError
      if (signal.aborted || rev !== revision || signedOut(error)) return
      paint({ actor, active, view: { title: T('无法打开此页面', 'Unable to open this page'),
        body: `<div class="card empty"><span>${esc(error.message)}</span><a class="btn sm" href="#overview">${T('返回总览', 'Go to overview')}</a></div>` } })
    }
  }

  const forms: Record<string, Handler> = {
    'open-account': openAccount, payment: registerPayment,
    settlement: saveSettlement, product: saveProduct, 'edit-product': saveProduct,
    ...recordForms(ctx), ...accountsForms(ctx), ...inventoryForms(ctx),
  }
  const submit: Submit = async ({ element, data, submitter }) => {
    const name = element.dataset.form ?? ''
    const handler = forms[name]
    if (!handler || state.busy) return
    if (name === 'payment' && !confirmFinanceChange(element.closest('.finance'), { keepPayment: true })) return
    state.busy = true
    const box = element.querySelector<HTMLElement>('.form-error')
    const button = submitter instanceof HTMLButtonElement ? submitter : null
    if (button) button.disabled = true
    if (box) box.hidden = true
    try {
      const message = await handler(element, data, submitter)
      if (message) state.flash = { text: message }
      if (name === 'settlement' && message && element.isConnected) {
        history.replaceState(null, '', sectionRoute(location.hash).href('history'))
      }
      if (message !== null) await render()
    } catch (caught) {
      const error = caught as ApiError
      if (box && (['login', 'login-code', 'confirm-email'].includes(name) || !signedOut(error))) {
        box.textContent = error.message
        box.hidden = false
      }
    } finally {
      state.busy = false
      if (button) button.disabled = false
    }
  }

  const calendar = createCalendar(ctx)
  bindEvents(ctx, clickHandler(ctx, createButtons(ctx), calendar), calendar, inlineActions(ctx), signal)
  const timer = window.setInterval(tools.updateCodeButton, 1000)
  async function start() {
    try { await signIn() } catch (caught) {
      const error = caught as ApiError
      if (error.status !== 401) state.flash = { text: error.message, error: true }
    }
    if (signal.aborted) return
    function navigate(event?: HashChangeEvent) {
      const route = sectionRoute(location.hash)
      if (location.hash.startsWith('#settlements/') && route.section === 'products') {
        return location.replace(location.hash.replace('#settlements/', '#statistics/'))
      }
      const approved = approvedHash === location.hash
      approvedHash = undefined
      if (event && !approved && !canLeave(location.hash)) {
        history.replaceState(null, '', event.oldURL)
        event.stopImmediatePropagation()
        return
      }
      if (sameScope(route)) return
      return render()
    }
    window.addEventListener('hashchange', navigate, { signal })
    await navigate()
  }
  function stop() {
    lifetime.abort()
    ++revision
    clearInterval(timer)
    clearTimeout(state.toastTimer)
    disposePage()
  }
  return { start, stop, submit }
}
