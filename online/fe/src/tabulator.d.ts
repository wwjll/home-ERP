declare module 'tabulator-tables' {
  interface Row {
    getElement(): HTMLElement
    getPosition(): number
  }
  interface Cell {
    getElement(): HTMLElement
    getRow(): Row
    getField(): string
    getValue(): unknown
  }
  export class TabulatorFull {
    constructor(element: HTMLElement, options: unknown)
    on(name: 'tableBuilt', callback: () => void): void
    on(name: 'rowResized', callback: (row: Row) => void): void
    on(name: 'cellClick', callback: (event: MouseEvent, cell: Cell) => void): void
    destroy(): void
  }
}
