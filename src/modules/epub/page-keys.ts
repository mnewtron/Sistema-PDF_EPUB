// MR-011: teclas de página no shell e no documento de cada capítulo EPUB.
export type PageDirection = 'next' | 'prev';
const editingControls = 'button, a[href], input, select, textarea, [role="textbox"], [role="combobox"], [role="listbox"], [role="slider"], [role="spinbutton"], [role="menu"], [role="menuitem"], dialog';
function isEditing(e: KeyboardEvent): boolean {
  // Não usar instanceof HTMLElement: elementos do iframe têm outro realm.
  return e.composedPath().some(target => {
    const el = target as HTMLElement;
    return el.isContentEditable === true || (typeof el.matches === 'function' && el.matches(editingControls));
  });
}
export function createPageKeys(turn: (direction: PageDirection) => void, hasBook: () => boolean, isBusy: () => boolean, scope?: HTMLElement) {
  const bound = new WeakSet<EventTarget>();
  const handle = (raw: Event) => {
    const e = raw as KeyboardEvent;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.isComposing || !hasBook() || isEditing(e)) return;
    if(scope&&!e.composedPath().includes(scope)&&e.target!==scope.ownerDocument.defaultView&&e.target!==scope.ownerDocument&&e.target!==scope.ownerDocument.body)return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    // Um acionamento por pressão, sem acumular viradas enquanto ocupado.
    if (!e.repeat && !isBusy()) turn(e.key === 'ArrowDown' ? 'next' : 'prev');
  };
  return {
    bind(target: EventTarget) { if (!bound.has(target)) { target.addEventListener('keydown', handle, {capture:true}); bound.add(target); } },
    unbind(target: EventTarget) { if (bound.has(target)) { target.removeEventListener('keydown', handle, {capture:true}); bound.delete(target); } }
  };
}
