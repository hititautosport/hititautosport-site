// The blog list from assets/data.js, so there's still only one list to edit.
import "./window-on.js";
import "../assets/data.js";
export const BLOG = (globalThis.window.HIA && globalThis.window.HIA.blog) || [];
delete globalThis.window;
