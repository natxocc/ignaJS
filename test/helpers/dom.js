// Single happy-dom environment shared by every test file.
// Import this BEFORE importing sigpro: the core captures `document` at module
// evaluation time (const DOC), so globals must exist first.
import { Window } from 'happy-dom';

export const win = new Window({ url: 'https://example.com/' });

function setGlobal(key, value) {
  try { globalThis[key] = value; }
  catch { Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); }
}

setGlobal('window', win);
setGlobal('document', win.document);
setGlobal('Node', win.Node);
setGlobal('localStorage', win.localStorage);
setGlobal('location', win.location);
setGlobal('history', win.history);
setGlobal('addEventListener', win.addEventListener.bind(win));
setGlobal('removeEventListener', win.removeEventListener.bind(win));
setGlobal('dispatchEvent', win.dispatchEvent.bind(win));

export default win;
