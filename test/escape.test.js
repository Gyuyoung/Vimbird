/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { escape } = require("../src/tb/escape.js");
const { leavesField } = escape;

function element(localName, extra = {}) {
  return { localName, ...extra };
}

function chromeWindow(windowType, { findBarHidden = true, notification = null } = {}) {
  return {
    document: {
      documentElement: { getAttribute: name => (name === "windowtype" ? windowType : null) },
      querySelector: selector => (selector === "findbar" ? { hidden: findBarHidden } : null),
    },
    gComposeNotification: { currentNotification: notification },
  };
}

function escapeKey(target, init = {}) {
  return { key: "Escape", target, originalTarget: target, ...init };
}

const MAIN = chromeWindow("mail:3pane");
const COMPOSE = chromeWindow("msgcompose");
const body = element("body", { ownerDocument: { designMode: "on" } });

test("Ctrl+Escape leaves a text field in any window", () => {
  const searchInput = element("input");
  assert.ok(leavesField(escapeKey(searchInput, { ctrlKey: true }), MAIN));
  assert.ok(leavesField(escapeKey(searchInput, { ctrlKey: true }), chromeWindow("mail:messageWindow")));
  assert.ok(leavesField(escapeKey(body, { ctrlKey: true }), chromeWindow("msgcompose", { findBarHidden: false })));
});

test("a plain Escape stays with Thunderbird outside the compose window", () => {
  // It clears search bars, resets the contact form, closes the message window.
  assert.ok(!leavesField(escapeKey(element("input")), MAIN));
  assert.ok(!leavesField(escapeKey(element("input")), chromeWindow("mail:messageWindow")));
  assert.ok(!leavesField(escapeKey(element("input")), null));
});

test("a plain Escape leaves the compose window's subject and recipient fields", () => {
  assert.ok(leavesField(escapeKey(element("input", { id: "msgSubject" })), COMPOSE));
  assert.ok(leavesField(escapeKey(element("input", { popupOpen: false })), COMPOSE));
});

test("an open autocomplete popup takes a plain Escape first", () => {
  const recipient = element("input", { popupOpen: true });
  assert.ok(!leavesField(escapeKey(recipient), COMPOSE));
  assert.ok(leavesField(escapeKey(recipient, { ctrlKey: true }), COMPOSE));
});

test("a field inside an address pill, the find bar or a notification keeps Escape", () => {
  for (const owner of ["mail-address-pill", "findbar", "notification-message"]) {
    const wrapper = element("hbox", { parentNode: element(owner) });
    const input = element("input", { parentNode: wrapper });
    assert.ok(!leavesField(escapeKey(input), COMPOSE), owner);
  }
});

test("the compose body leaves only when nothing is left for Escape to close", () => {
  assert.ok(leavesField(escapeKey(body), COMPOSE));
  assert.ok(!leavesField(escapeKey(body), chromeWindow("msgcompose", { findBarHidden: false })));
  assert.ok(!leavesField(escapeKey(body), chromeWindow("msgcompose", { notification: {} })));
});

test("other keys, other modifiers and IME composition are left alone", () => {
  const subject = element("input");
  assert.ok(!leavesField({ key: "f", originalTarget: subject }, COMPOSE));
  assert.ok(!leavesField(escapeKey(subject, { isComposing: true }), COMPOSE));
  assert.ok(!leavesField(escapeKey(subject, { ctrlKey: true, isComposing: true }), MAIN));
  for (const modifier of ["shiftKey", "altKey", "metaKey"]) {
    assert.ok(!leavesField(escapeKey(subject, { [modifier]: true }), COMPOSE), modifier);
    assert.ok(!leavesField(escapeKey(subject, { [modifier]: true, ctrlKey: true }), MAIN), modifier);
  }
});
