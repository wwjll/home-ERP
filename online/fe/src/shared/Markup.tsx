import { createContext, createElement, useContext, useMemo, useRef, type FormEvent, type ReactNode } from 'react'
import { useForm } from '@tanstack/react-form'
import { type ColumnDef, getCoreRowModel, useReactTable } from '@tanstack/react-table'

type Submission = { element: HTMLFormElement; data: FormData; submitter: HTMLElement | null }
export type Submit = (submission: Submission) => Promise<void>
export const SubmissionContext = createContext<Submit | null>(null)

type Attributes = Record<string, string | boolean>
const propNames: Record<string, string> = {
  class: 'className', autocapitalize: 'autoCapitalize', for: 'htmlFor', tabindex: 'tabIndex', autocomplete: 'autoComplete', autofocus: 'autoFocus',
  inputmode: 'inputMode', readonly: 'readOnly', maxlength: 'maxLength', minlength: 'minLength', colspan: 'colSpan',
  rowspan: 'rowSpan', spellcheck: 'spellCheck', formnovalidate: 'formNoValidate', novalidate: 'noValidate',
  srcset: 'srcSet', 'stroke-width': 'strokeWidth', 'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule', 'aria-label': 'aria-label', 'clip-rule': 'clipRule', 'text-anchor': 'textAnchor',
}
const booleanAttrs = new Set(['required', 'readOnly', 'disabled', 'checked', 'hidden', 'open', 'multiple',
  'noValidate', 'formNoValidate', 'autoFocus', 'download'])

function attributes(el: Element) {
  const props: Attributes = {}
  for (const { name, value } of Array.from(el.attributes)) {
    if (name.startsWith('on') || name === 'style' || name === 'selected') continue
    let key = propNames[name] ?? name
    const val = booleanAttrs.has(key) && !value ? true : value
    if (el.localName === 'input' && name === 'value') key = 'defaultValue'
    if (name === 'checked') key = 'defaultChecked'
    props[key] = val
  }
  if (el.localName === 'textarea') props.defaultValue = el.textContent || ''
  if (el.localName === 'select') {
    const selected = el.querySelector('option[selected]')
    if (selected) props.defaultValue = selected.getAttribute('value') ?? selected.textContent ?? ''
  }
  return props
}

// The reference forms contain repeated names, files, dynamically added rows
// and controls outside the form. Keep their order and native validity checks.
function BusinessForm({ element }: { element: HTMLFormElement }) {
  const submit = useContext(SubmissionContext)
  const target = useRef<HTMLFormElement>(null)
  const button = useRef<HTMLElement | null>(null)
  const form = useForm({
    defaultValues: { fields: [] as [string, FormDataEntryValue][] },
    onSubmit: async ({ value }) => {
      if (!target.current || !submit) return
      const data = new FormData()
      for (const [name, field] of value.fields) data.append(name, field)
      await submit({ element: target.current, data, submitter: button.current })
    },
  })
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    button.current = (event.nativeEvent as SubmitEvent).submitter
    form.setFieldValue('fields', Array.from(new FormData(event.currentTarget).entries()))
    void form.handleSubmit()
  }
  return <form ref={target} {...attributes(element)} onSubmit={onSubmit}>{children(element)}</form>
}

function BusinessTable({ element }: { element: HTMLTableElement }) {
  const body = element.tBodies[0]
  const data = useMemo(() => Array.from(body.rows), [body])
  const columns = useMemo<ColumnDef<HTMLTableRowElement, HTMLTableCellElement>[]>(() =>
    Array.from(element.tHead!.rows[0].cells, (_, i) => ({
      id: String(i), accessorFn: row => row.cells[i],
    })), [element])
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() })
  return <table {...attributes(element)}>
    {node(element.tHead!, 'head')}
    <tbody {...attributes(body)}>{table.getRowModel().rows.map(row =>
      <tr {...attributes(row.original)} key={row.id}>{row.getVisibleCells().map(cell => {
        const el = cell.getValue<HTMLTableCellElement>()
        return el ? node(el, cell.id) : null
      })}</tr>)}</tbody>
    {element.tFoot && node(element.tFoot, 'foot')}
  </table>
}

function children(parent: ParentNode) {
  return Array.from(parent.childNodes, (child, i) => node(child, i))
}
const voidTags = new Set(['br', 'hr', 'img', 'input', 'source', 'wbr', 'col'])
const tableTags = new Set(['table', 'thead', 'tbody', 'tr', 'tfoot', 'colgroup'])
function node(child: Node, key: number | string): ReactNode {
  if (child.nodeType === Node.TEXT_NODE) {
    if (tableTags.has(child.parentElement?.localName ?? '') && !child.textContent?.trim()) return null
    return child.textContent
  }
  if (child.nodeType !== Node.ELEMENT_NODE) return null
  const el = child as Element
  const tag = el.localName
  if (['script', 'style', 'object', 'iframe'].includes(tag)) return null
  if (tag === 'form' && el.hasAttribute('data-form')) return <BusinessForm key={key} element={el as HTMLFormElement} />
  if (tag === 'table' && el.matches('.tbl') && el.querySelector('thead') && el.querySelector('tbody')) {
    return <BusinessTable key={key} element={el as HTMLTableElement} />
  }
  const props = { ...attributes(el), key }
  // Dynamic row controls clone the inert template. SVGs include paths and
  // text labels with case-sensitive attributes, generated by the icon/box helpers.
  if (tag === 'template' || tag === 'svg') {
    return createElement(tag, { ...props, dangerouslySetInnerHTML: { __html: el.innerHTML } })
  }
  if (voidTags.has(tag) || tag === 'textarea') return createElement(tag, props)
  return createElement(tag, props, children(el))
}

// Only application-owned view fragments enter here. Values from the API
// are escaped by the shared field helpers before parsing.
export function Markup({ html }: { html: string }) {
  return useMemo(() => {
    const template = document.createElement('template')
    template.innerHTML = html
    return children(template.content)
  }, [html])
}
