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

// dnd-kit v6 compatibility: unstable_batchedUpdates was removed from React 19
export const unstable_batchedUpdates = ReactDOM.unstable_batchedUpdates ?? ((fn) => fn());
