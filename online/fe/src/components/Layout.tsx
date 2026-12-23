import type { Actor, Person } from '../data/types'
import { Markup } from '../shared/Markup'
import { ic } from '../shared/icons.js'
import { avatar, label, pages, sections, visiblePage } from '../shared/fields.js'
import { T } from '../i18n/preferences'
import { actFloat, meMenu } from './auth.js'

export type Notice = { text: string; error?: boolean; acting?: boolean }
export type View = {
  title: string; body: string; top?: string; sub?: string; partnerId?: string; actHint?: string
  mount?: (element: HTMLElement) => unknown
}
export type Screen = { actor: Actor; active: string; view: View; notice?: Notice; partners?: Person[] }

export function Layout({ actor, active, view, notice, partners }: Screen) {
  const me = actor.operator ?? actor
  return <div className={actor.operator ? 'desk acting' : 'desk'}>
    <aside className="side">
      <a className="brand" href="#overview"><span className="brand-mark"><Markup html={ic('warehouse', 13, 2.2)} /></span>Home-ERP</a>
      <nav aria-label={T('工作区', 'Workspace')}>{sections.map(([group, name]) => {
        const shown = pages.filter(entry => entry[3] === group && visiblePage(actor, entry))
        if (!shown.length) return null
        return [<div key={group} className="side-sec">{name()}</div>, ...shown.map(([key, icon, title]) =>
          <a className="nav" href={'#' + key} key={key} aria-current={active === key ? 'page' : undefined}>
            <Markup html={ic(icon)} /><span className="ell">{title()}</span>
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
        <button className="icon-btn m-menu" type="button" data-action="menu" aria-label={T('菜单', 'Menu')}><Markup html={ic('menu', 18)} /></button>
        <h1 className="ell">{view.title}</h1><Markup html={view.top ?? ''} />
      </header>
      <main className="dbody"><div className="dinner">{view.sub && <p className="page-sub">{view.sub}</p>}<Markup html={view.body} /></div></main>
    </div>
    <Markup html={actFloat(actor, active, view, partners, notice)} />
    {notice && !(notice.acting && actor.operator) && <div className="toast-host">
      <div className={notice.error ? 'toast err' : 'toast'} role="status">{notice.text}</div>
    </div>}
  </div>
}
