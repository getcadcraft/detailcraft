/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live-session.js — the open model against its live session. No DOM.
 *
 *   leaveSession(client) → boolean   this window's part in a live session is over: the host ends it for everyone, anyone else leaves. False when none runs
 */
export function leaveSession(client) {
  if (!client || client.final) return false;
  if (client.role === 'host') { try { client.end(); } catch { /* not connected */ } }
  client.leave();
  return true;
}
