/**
 * Shim react-dom pour les extensions MyAMS.
 */
const ReactDOM = window.__myams_shared__.ReactDOM;
export default ReactDOM;
export const {
  createPortal,
  flushSync,
  unmountComponentAtNode,
  version,
} = ReactDOM;

// Compatibilité dnd-kit v6 : unstable_batchedUpdates a été retiré de React 19
export const unstable_batchedUpdates = ReactDOM.unstable_batchedUpdates ?? ((fn) => fn());
