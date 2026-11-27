// MR-018C: React possui o canvas e a árvore DOM; PDF.js apenas desenha.
// Cada combinação documento/página/zoom recebe um canvas distinto.
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

export function startPageRender(
  doc: PDFDocumentProxy,
  page: number,
  zoom: number,
  canvas: HTMLCanvasElement,
  onRendered: (resolutionLimited: boolean) => void,
  onError: () => void,
): () => void {
  let cancelled = false;
  let task: RenderTask | undefined;
  void (async () => {
    try {
      const pdfPage = await doc.getPage(page);
      if (cancelled) return;
      const original = pdfPage.getViewport({ scale: zoom / 100 });
      const scale = Math.min(
        1, Math.sqrt(8000000 / (original.width * original.height)),
        8192 / original.width, 8192 / original.height,
      );
      const viewport = pdfPage.getViewport({ scale: zoom / 100 * scale });
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      task = pdfPage.render({ canvas, viewport });
      await task.promise;
      if (!cancelled) onRendered(scale < 1);
    } catch {
      if (!cancelled) onError();
    }
  })();

  return () => {
    if (cancelled) return;
    cancelled = true;
    task?.cancel();
    // Não remover elementos, nem limpar o contêiner: React fará isso.
    // Cancelamento do render antigo não interfere no canvas novo.
  };
}
