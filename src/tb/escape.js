/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

"use strict";

// eslint-disable-next-line no-var
var Vimbird = typeof Vimbird === "object" && Vimbird ? Vimbird : {};

/**
 * Which keys take focus out of a text field so that the next `f` opens hints,
 * the way Escape leaves insert mode in Vimium.
 *
 * Ctrl+Escape always does. A plain Escape only does where Thunderbird has no
 * use for it, because almost everywhere else it already means something:
 * clearing a search bar (search-bar.mjs), discarding the contact being edited
 * (aboutAddressBook.js), closing the find bar, an autocomplete popup or the
 * standalone message window (messageWindow.xhtml). The compose window is the
 * exception, as long as its handleEsc() (MsgComposeCommands.js) has nothing to
 * close.
 *
 * Verified against Thunderbird 157 (see docs/verification.md §10).
 */
Vimbird.escape = (() => {
  const COMPOSE_WINDOW_TYPE = "msgcompose";
  // A field inside one of these leaves Escape to it: an address pill being
  // edited reverts the edit, the find bar and a notification close.
  const ESCAPE_OWNERS = new Set(["mail-address-pill", "findbar", "notification-message"]);
  const MAX_DEPTH = 12;

  /**
   * Whether this keydown should take focus out of the text field it was typed
   * into. The caller has already established that it was typed into one.
   *
   * @param {any} event
   * @param {any} win  the chrome window Vimbird is attached to
   * @returns {boolean}
   */
  function leavesField(event, win) {
    // While composing, Escape belongs to the input method.
    if (event.key !== "Escape" || event.isComposing) {
      return false;
    }
    if (event.altKey || event.metaKey || event.shiftKey) {
      return false;
    }
    if (event.ctrlKey) {
      return true;
    }
    return escapeIsFree(event.originalTarget || event.target, win);
  }

  /** Whether Thunderbird would do nothing with a plain Escape here. */
  function escapeIsFree(target, win) {
    if (windowType(win) !== COMPOSE_WINDOW_TYPE) {
      return false;
    }
    // An open autocomplete popup (recipients) closes first.
    if (target.popupOpen === true) {
      return false;
    }
    if (insideEscapeOwner(target)) {
      return false;
    }
    if (target.ownerDocument?.designMode === "on") {
      // The message body: handleEsc() closes the find bar if it is showing,
      // and the newest notification otherwise.
      const findBar = win.document.querySelector("findbar");
      return (!findBar || findBar.hidden) && !win.gComposeNotification?.currentNotification;
    }
    return true;
  }

  function insideEscapeOwner(target) {
    let node = target;
    for (let depth = 0; node && depth < MAX_DEPTH; depth++) {
      if (ESCAPE_OWNERS.has(String(node.localName || "").toLowerCase())) {
        return true;
      }
      node = node.parentNode || node.host || null;
    }
    return false;
  }

  function windowType(win) {
    return win?.document?.documentElement?.getAttribute?.("windowtype") ?? null;
  }

  return { leavesField };
})();

if (typeof module === "object" && module.exports) {
  module.exports = Vimbird;
}
