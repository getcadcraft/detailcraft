/* SPDX-License-Identifier: Apache-2.0 */
/**
 * save-file.js — the open model against its file and its session. No DOM.
 *
 *   writeModel(host, model, { target, name, types }) → host.js save()'s result. The model is marked saved at the version that was sent: an edit
 *       made while the file was being written stays unsaved
 *   leaveSession(client) → boolean   this window's part in a live session is over: the host ends it for everyone, anyone else leaves. False when none runs
 */
export async function writeModel(host, model, o) {
  const version = model.version;
  const r = await host.save({ ...o, data: model.toJSON() });
  if (r.ok) model.markSaved(version);
  return r;
}

export function leaveSession(client) {
  if (!client || client.final) return false;
  if (client.role === 'host') { try { client.end(); } catch { /* not connected */ } }
  client.leave();
  return true;
}
