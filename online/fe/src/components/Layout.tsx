import { createContext, useContext, useLayoutEffect, useState, type MouseEvent, type ReactElement } from 'react'
import { reveal, sectionRoute, type PageMenu } from '../app/navigation'
import type { Actor, Person } from '../data/types'
import { Markup } from '../shared/Markup'
import { ic } from '../shared/icons.js'
import { avatar, label, pages, sections, visiblePage } from '../shared/fields.js'
import { T } from '../i18n/preferences'
import { actFloat, meMenu } from './auth.js'

export type Notice = { text: string; error?: boolean; acting?: boolean }
export type View = {
  title: string; body: string | ReactElement; top?: string; sub?: string; partnerId?: string; actHint?: string
  menu?: PageMenu
  mount?: (element: HTMLElement) => unknown
}
export type Screen = { actor: Actor; active: string; view: View; notice?: Notice; partners?: Person[] }

const Section = createContext<string | null>(null)
export const useSection = () => useContext(Section)

// A page within the same scope can change without replacing the warehouse's local draft.
function useMenuRoute(menu?: PageMenu) {
  const [route, setRoute] = useState(() => sectionRoute(location.hash))
  useLayoutEffect(() => {
    if (!menu) return
    const navigate = () => {
      const next = sectionRoute(location.hash)
      if (next.base === route.base && next.opening === route.opening) setRoute(next)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [menu, route.base, route.opening])
  return route
}

function ActivePage({ icon, title, menu }: { icon: string; title: string; menu: PageMenu }) {
  const { base, href } = sectionRoute(location.hash)
  const [expanded, setExpanded] = useState(true)
  const current = useSection()
  const item = menu.sections.find(entry => entry.id === current)

  function follow(repeat = false) {
    const heading = item && document.getElementById(item.id)
    if (heading) reveal(heading, repeat)
    else document.querySelector('[data-nav-target]')?.removeAttribute('data-nav-target')
    if (item?.page || !heading) document.querySelector('.dbody')?.scrollTo(0, 0)
  }

  useLayoutEffect(() => { follow() }, [current, menu])

  function activate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const hash = event.currentTarget.hash
    if (hash === base) {
      event.preventDefault()
      setExpanded(open => !open)
    } else if (hash === location.hash) {
      // A second click on the same section does not fire hashchange.
      event.preventDefault()
      item?.onRepeat?.()
      follow(true)
    }
  }

  return <>
    <a className="nav" href={base} aria-current="page" aria-expanded={expanded} aria-controls="page-menu"
      onClick={activate} onKeyDown={event => {
        if (event.key === ' ') {
          event.preventDefault()
          if (!event.repeat) event.currentTarget.click()
        }
      }}>
      <Markup html={ic(icon)} /><span className="ell">{title}</span>
      <Markup html={ic(expanded ? 'chevD' : 'chevR', 14)} />
    </a>
    <div className="subnav" id="page-menu" role="group" aria-label={title} hidden={!expanded}>
      {menu.sections.map(({ id, label }) => <a className="nav" key={id} href={href(id)} onClick={activate}
        aria-current={current === id ? 'location' : undefined}>{label()}</a>)}
    </div>
  </>
}

export function Layout({ actor, active, view, notice, partners }: Screen) {
  const route = useMenuRoute(view.menu)
  const destination = view.menu?.sections.find(item => item.page && item.id === route.section)
  const me = actor.operator ?? actor
  const financeScope = active === 'settlements' || active === 'statistics'
    ? sectionRoute(location.hash).filters : ''
  return <Section.Provider value={route.section}><div className={actor.operator ? 'desk acting' : 'desk'}>
    <aside className="side" id="sidebar">
      <a className="brand" href="#overview"><span className="brand-mark"><Markup html={ic('warehouse', 13, 2.2)} /></span>Home-ERP</a>
      <nav aria-label={T('工作区', 'Workspace')}>{sections.map(([group, name]) => {
        const shown = pages.filter(entry => entry[3] === group && visiblePage(actor, entry))
        if (!shown.length) return null
        return [<div key={group} className="side-sec">{name()}</div>, ...shown.map(([key, icon, title]) =>
          active === key && view.menu ? <ActivePage key={key} icon={icon} title={title()} menu={view.menu} /> :
          <a className="nav" href={'#' + key + (group === 'finance' ? financeScope : '')} key={key} aria-current={active === key ? 'page' : undefined}
            aria-expanded={group === 'finance' && key !== active ? false : undefined}>
            <Markup html={ic(icon)} /><span className="ell">{title()}</span>
            {group === 'finance' && key !== active && <Markup html={ic('chevR', 14)} />}
          </a>)]
      })}</nav>
      <div className="side-foot">
        <Markup html={meMenu(actor)} />
        <button className={active === 'settings' ? 'me on' : 'me'} type="button" data-action="me-menu" aria-haspopup="menu" aria-expanded="false">
          <Markup html={avatar(me.alias)} />
          <span className="grow"><span className="bold t-sm ell">{me.alias}</span><span className="t-xs c3 ell">{label(me.role)}</span></span>
        </button>
      </div>
    </aside>
    <button className="side-scrim" type="button" data-action="menu" aria-label={T('关闭菜单', 'Close menu')} />
    <div className="dmain">
      <header className="dtop">
        <button className="icon-btn m-menu" type="button" data-action="menu" aria-controls="sidebar" aria-expanded="false" aria-label={T('菜单', 'Menu')}><Markup html={ic('menu', 18)} /></button>
        <h1 className="ell">{destination
          ? <><a className="c3" href={route.base}>{view.title}</a> / {destination.label()}</>
          : view.title}</h1><Markup html={view.top ?? ''} />
      </header>
      <main className="dbody"><div className="dinner">{view.sub && <p className="page-sub">{view.sub}</p>}{typeof view.body === 'string' ? <Markup html={view.body} /> : view.body}</div></main>
    </div>
    <Markup html={actFloat(actor, active, view, partners, notice)} />
    {notice && !(notice.acting && actor.operator) && <div className="toast-host">
      <div className={notice.error ? 'toast err' : 'toast'} role="status">{notice.text}</div>
    </div>}
  </div></Section.Provider>
}
