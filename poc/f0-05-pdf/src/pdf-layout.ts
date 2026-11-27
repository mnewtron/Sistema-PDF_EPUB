// MR-019: preferências independentes da área de leitura PDF.
export type PdfLayout = { showSidebar: boolean; showTools: boolean; compactTools: boolean };
export type LayoutAction = 'sidebar' | 'tools' | 'compact';
export const PDF_LAYOUT_KEY = 'marcial-pdf-layout-v1';

export function defaultPdfLayout(): PdfLayout {
  // Barra compacta por padrão; o leitor pode restaurar o tamanho normal.
  return {showSidebar:true, showTools:true, compactTools:true};
}

type LayoutStorage = Pick<Storage,'getItem'|'setItem'>;
export function readPdfLayout(storage?: LayoutStorage): PdfLayout {
  const defaults = defaultPdfLayout();
  try {
    const value = JSON.parse((storage ?? localStorage).getItem(PDF_LAYOUT_KEY) ?? 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults;
    return {
      showSidebar: typeof value.showSidebar === 'boolean' ? value.showSidebar : defaults.showSidebar,
      showTools: typeof value.showTools === 'boolean' ? value.showTools : defaults.showTools,
      compactTools: typeof value.compactTools === 'boolean' ? value.compactTools : defaults.compactTools,
    };
  } catch { return defaults; }
}
export function savePdfLayout(layout: PdfLayout, storage?: LayoutStorage): void {
  try { (storage ?? localStorage).setItem(PDF_LAYOUT_KEY, JSON.stringify(layout)); } catch {}
}

export function updatePdfLayout(layout: PdfLayout, action: LayoutAction): PdfLayout {
  if (action === 'sidebar') return {...layout, showSidebar: !layout.showSidebar};
  if (action === 'tools') return {...layout, showTools: !layout.showTools};
  return {...layout, compactTools: !layout.compactTools};
}

type ShortcutEvent = Pick<KeyboardEvent,'key'|'ctrlKey'|'altKey'|'shiftKey'|'metaKey'|'isComposing'|'repeat'|'preventDefault'|'defaultPrevented'>;
export function handleLayoutShortcut(event: ShortcutEvent, dispatch: (action:LayoutAction)=>void): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || event.isComposing) return false;
  const action = event.key === 'F7' ? 'sidebar' : event.key === 'F8' ? 'tools' : null;
  if (!action) return false;
  event.preventDefault();
  if (!event.repeat) dispatch(action);
  return true;
}
