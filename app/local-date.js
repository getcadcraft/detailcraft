/* SPDX-License-Identifier: Apache-2.0 */
/**
 * local-date.js — today's date and the time as this computer's clock shows them, for what a person reads: a title block, an issue, a report, the
 * header of a file. new Date().toISOString() gives the UTC day: from the afternoon on that is tomorrow in America, and in the morning yesterday in
 * Asia and Australia. A moment kept to compare or sort with (a record's `at`, the assistants' log) stays in UTC.
 *
 *   clockAsUtc(d)   a Date whose UTC fields are this computer's clock, for a writer that reads those (dwg/write.js: TDCREATE is local time)
 *   localDay(d)     'YYYY-MM-DD'
 *   localStamp(d)   'YYYY-MM-DDTHH:MM:SS', without a zone (ISO 8601: local time)
 */
export const clockAsUtc = (d = new Date()) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()));
export const localStamp = (d) => clockAsUtc(d).toISOString().slice(0, 19);
export const localDay = (d) => localStamp(d).slice(0, 10);
