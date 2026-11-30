'use strict';
const ORIGIN = 'marcialreader://app/index.html';
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const MIME = Object.freeze({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.png':'image/png'});
function assetKey(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'marcialreader:' || u.hostname !== 'app' || u.port || u.username || u.password || u.search || u.hash) return null;
    if (u.pathname === '/brand/marcialreader.png') return 'brand/marcialreader.png';
    if (u.pathname === '/index.html') return 'index.html';
    if (/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|mjs|css)$/.test(u.pathname)) return u.pathname.slice(1);
    if (/^\/pdf-assets\/(?:cmaps|standard_fonts|wasm|iccs)\/[A-Za-z0-9_.-]+\.(?:bcmap|ttf|pfb|wasm|icc|js)$/.test(u.pathname)) return u.pathname.slice(1);
    return null;
  } catch { return null; }
}
const shouldPermit = raw => assetKey(raw) !== null;
const webPreferences = Object.freeze({
  contextIsolation:true, sandbox:true, nodeIntegration:false, webSecurity:true,
  webviewTag:false, spellcheck:false, devTools:false
});
module.exports = { ORIGIN, CSP, MIME, assetKey, shouldPermit, webPreferences };
