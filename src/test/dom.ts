// Fills in the browser features the app uses that jsdom lacks. Import it before anything that renders the app.
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true }
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false }
window.scrollTo = () => {}
Element.prototype.scrollIntoView = () => {}
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export {}
