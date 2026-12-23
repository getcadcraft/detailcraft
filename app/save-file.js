/* SPDX-License-Identifier: Apache-2.0 */
/**
 * save-file.js — the open model against its file. No DOM.
 *
 *   writeModel(host, model, { target, name, types }) → host.js save()'s result. The model is marked saved at the version that was sent: an edit
 *       made while the file was being written stays unsaved
 */
export async function writeModel(host, model, o) {
  const version = model.version;
  const r = await host.save({ ...o, data: model.toJSON() });
  if (r.ok) model.markSaved(version);
  return r;
}
