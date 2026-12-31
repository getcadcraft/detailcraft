#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-sheet-notes.mjs — notes written on general-arrangement, assembly and shop drawings: printed and downloaded,
 * kept in the model file, and following their part when the model changes. Invented examples only. No browser, light.
 *   node bin/test-detailcraft-sheet-notes.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings, asmLike } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), Is = await load('issues.js');
const Sn = await load('sheet-notes.js').catch(() => null);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = (name, fn) => { try { fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };

const made = (model) => { const state = model.state, built = build(state), marks = markParts(built, { kept: state.keptMarks }); marks.footingMark = markFootings(state.footings, {}); return { state, built, marks }; };
const setOf = (model, o = {}) => { const m = made(model); return Dw.drawingSet(m.state, m.built, m.marks, { date: '2026-12-30', ...o }); };
const shopOf = (model, o = {}) => { const m = made(model); return Sh.shopSet(m.built, m.marks, { model: m.state.name, date: '2026-12-30', notes: m.state.sheetNotes, edits: m.state.dimEdits, ...o }); };
const by = (set, id) => set.sheets.find((s) => s.id === id);
const words = (sheet) => sheet.items.filter((i) => i.k === 'text').map((i) => i.s);
const says = (sheet, s) => words(sheet).includes(s);
const holding = (set, s) => set.sheets.filter((sh) => says(sh, s)).map((sh) => sh.id);
const write = (model, note) => { let id = null; model.change('note', (tx) => { id = tx.setSheetNote(note); }); return id; };
const noteOn = (model, sheet, text, more = {}) => write(model, { sheet: sheet.id, of: sheet.of, text, at: [0.1, 0.5], ...more });

// ---- written on a sheet: printed there and nowhere else; the other sheets are as before
part('a note is printed on its sheet', () => {
  const m = sampleModel(), was = setOf(m), shopWas = shopOf(m).sheets;
  const asm = was.sheets.find((s) => s.kind === 'assembly'), plan = was.sheets.find((s) => s.kind === 'plan'), shop = shopWas[0];
  const a = noteOn(m, asm, 'GALVANIZE AFTER FABRICATION'), p = noteOn(m, plan, 'FIELD VERIFY ALL DIMENSIONS'), q = noteOn(m, shop, 'GRIND EDGES SMOOTH');
  ok([a, p, q].every((id) => /^n\d+$/.test(id)) && new Set([a, p, q]).size === 3, 'each note has an id of its own', [a, p, q].join(' '));
  const now = setOf(m), shopNow = shopOf(m).sheets;
  ok(holding(now, 'GALVANIZE AFTER FABRICATION').join() === asm.id, 'the assembly drawing says it, alone', holding(now, 'GALVANIZE AFTER FABRICATION').join());
  ok(holding(now, 'FIELD VERIFY ALL DIMENSIONS').join() === plan.id, 'the plan says it, alone');
  ok(holding({ sheets: shopNow }, 'GRIND EDGES SMOOTH').join() === shop.id, 'the part drawing says it, alone');
  ok(now.sheets.every((s, i) => [asm.id, plan.id].includes(s.id) ? s.hash !== was.sheets[i].hash : s.hash === was.sheets[i].hash), 'only the sheets with a note show as changed');
  ok(shopNow.every((s, i) => (s.id === shop.id ? s.hash !== shopWas[i].hash : s.hash === shopWas[i].hash)), 'and only the part drawing with one');
  ok(by(now, asm.id).dims.length === asm.dims.length, 'no dimension is added or lost');
});

// ---- the model file: one undo step, saved, read back, cleaned
part('the model keeps them', () => {
  const m = sampleModel(), asm = setOf(m).sheets.find((s) => s.kind === 'assembly');
  const id = noteOn(m, asm, 'WELD ALL ROUND');
  const file = m.toJSON(), back = new Md.Model(); back.load(file);
  ok(JSON.stringify(back.state.sheetNotes) === JSON.stringify(m.state.sheetNotes) && says(by(setOf(back), asm.id), 'WELD ALL ROUND'), 'saved in the file and back with it');
  write(m, { ...m.state.sheetNotes[0], text: 'WELD BOTH SIDES' });
  ok(m.state.sheetNotes.length === 1 && m.state.sheetNotes[0].id === id && m.state.sheetNotes[0].text === 'WELD BOTH SIDES', 'its words change, its id stays');
  m.undo();
  ok(m.state.sheetNotes[0].text === 'WELD ALL ROUND', 'one undo step');
  write(m, { id, text: '' });
  ok(!m.state.sheetNotes && !says(by(setOf(m), asm.id), 'WELD ALL ROUND'), 'no words takes it off, and the list with it');
  const bad = Md.readModel(JSON.stringify({ ...m.state, sheetNotes: [null, 7, { sheet: 'a', at: [0, 0] }, { id: 'n5', sheet: 'a', text: 'x', at: ['1', 0] },
    { id: 'n6', sheet: 'plan:L', text: '  two\u202e\n lines  ', at: [-3, 9], of: [1, 'm1', 'm1'], to: { view: 'front', m: [1, null] } }, { id: 'n6', sheet: 'plan:L', text: 'y'.repeat(999), at: [0.5, 0.5] }] }));
  const notes = (bad.model || bad).state.sheetNotes || [];
  ok(notes.length === 2 && notes[0].text === 'two lines' && notes[0].at.join() === '0,1' && notes[0].of.join() === 'm1' && !notes[0].to && notes[1].text.length === Sn.MAX_TEXT && notes[0].id !== notes[1].id, 'a tampered list is cleaned on reading', JSON.stringify(notes).slice(0, 200));
});

// ---- the model changes: a note goes with its parts, not with their old mark
/** Three beams of three lengths, each with its own mark: by length B1, B2, B3 whichever order they are in. */
const beams = (lengths) => {
  const m = new Md.Model(Md.starterState('beams'));
  const ids = [];
  m.change('beams', (tx) => { lengths.forEach((L, i) => ids.push(tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, i * 2000, 4000], end: [L, i * 2000, 4000] }))); });
  return { m, ids };
};
const sheetOfPart = (set, id) => set.sheets.find((s) => s.of?.includes(id));
part('a mark numbered again', () => {
  for (const [kind, make] of [['assembly', setOf], ['shop', shopOf]]) {
    const { m, ids } = beams([5000, 6000, 7000]);
    const target = sheetOfPart(make(m), ids[1]);
    ok(!!target, kind + ': the middle beam has a drawing');
    noteOn(m, target, 'CAMBER 12');
    // a longer profile run in front: the marks are numbered again
    m.change('more', (tx) => { tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -2000, 4000], end: [5500, -2000, 4000] }); tx.removeMembers([ids[0]]); });
    const after = make(m), mine = sheetOfPart(after, ids[1]);
    const now = holding(after, 'CAMBER 12');
    ok(now.join() === mine.id, kind + ': the note is on the drawing of its own beam', now.join() + ' want ' + mine.id + ' (was ' + target.id + ')');
  }
});
part('the drawing now called by the old mark does not take it', () => {
  const { m, ids } = beams([5000, 6000]);
  const one = ids.find((id) => sheetOfPart(setOf(m), id).id === 'assembly:B1'), first = sheetOfPart(setOf(m), one);
  noteOn(m, first, 'PAINT RED');
  m.change('swap', (tx) => { tx.removeMembers([one]); });
  const after = setOf(m);
  ok(!!by(after, first.id), 'another beam has the mark now', first.id);
  ok(!holding(after, 'PAINT RED').length, 'the note is not printed on it');
  ok(after.orphanNotes.length === 1 && after.orphanNotes[0].text === 'PAINT RED', 'it is listed as having no drawing');
  m.undo();
  ok(!setOf(m).orphanNotes.length && holding(setOf(m), 'PAINT RED').join() === first.id, 'undo brings the beam and its note back');
});
part('a mark that splits', () => {
  for (const [kind, make] of [['assembly', setOf], ['shop', shopOf]]) {
    const { m, ids } = beams([6000, 6000]);
    const both = sheetOfPart(make(m), ids[0]);
    ok(both.of.includes(ids[1]), kind + ': two like beams share a drawing');
    noteOn(m, both, 'SHIP LOOSE');
    m.change('hole', (tx) => { tx.addHole(ids[1], { face: 'web', x: 1000, y: 0, d: 22 }); });
    const after = make(m);
    ok(sheetOfPart(after, ids[0]).id !== sheetOfPart(after, ids[1]).id && holding(after, 'SHIP LOOSE').length === 2, kind + ': both drawings carry the note', holding(after, 'SHIP LOOSE').join());
  }
});
part('a piece the same, modelled later', () => {
  for (const [kind, make] of [['assembly', setOf], ['shop', shopOf]]) {
    const { m, ids } = beams([6000]);
    noteOn(m, sheetOfPart(make(m), ids[0]), 'GALVANIZE', { like: sheetOfPart(make(m), ids[0]).like });
    let copy;
    m.change('copy', (tx) => { copy = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 4000, 4000], end: [6000, 4000, 4000] }); });
    m.change('the first changed', (tx) => { tx.addHole(ids[0], { face: 'web', x: 1000, y: 0, d: 22 }); });
    const after = make(m);
    ok(sheetOfPart(after, ids[0]).id !== sheetOfPart(after, copy).id && holding(after, 'GALVANIZE').length === 2, kind + ': the unchanged copy keeps the note', holding(after, 'GALVANIZE').join());
    m.change('first gone', (tx) => { tx.removeMembers([ids[0]]); });
    const left = make(m);
    ok(holding(left, 'GALVANIZE').join() === sheetOfPart(left, copy).id && !left.orphanNotes.length, kind + ': and keeps it when the first is deleted');
  }
});
part('what an assembly is like does not hang on its mark', () => {
  const m = sampleModel(), asm = setOf(m).sheets.find((s) => s.kind === 'assembly' && s.title.includes('B1'));
  const like = asm.like;
  ok(/^[0-9A-F]{16}$/.test(like) && new Set(setOf(m).sheets.filter((s) => s.kind === 'assembly').map((s) => s.like)).size === setOf(m).sheets.filter((s) => s.kind === 'assembly').length, 'one fingerprint for each assembly drawing');
  noteOn(m, asm, 'MATCH MARK BOTH ENDS', { like });
  // a plate on a longer beam takes the first plate mark: the sample's plates are named again
  m.change('beam', (tx) => { const id = tx.addMember({ type: 'beam', profile: 'W10x12', start: [0, -3000, 4000], end: [9000, -3000, 4000] }); tx.addMember({ type: 'plate', profile: 'PL10x100', start: [100, -3000, 4200], end: [400, -3000, 4200] }); void id; });
  const after = setOf(m), mine = after.sheets.find((s) => s.of?.includes(asm.of[0]));
  ok(mine.like === like && holding(after, 'MATCH MARK BOTH ENDS').join() === mine.id, 'the same after marks move', mine.like + ' was ' + like);
});
part('welds: a fingerprint goes by the ones the mark goes by', () => {
  const { m, ids } = beams([6000, 6000]), plates = [];
  m.change('a plate on each', (tx) => { ids.forEach((id, i) => { const y = i * 2000, p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [1000, y - 100, 4260], end: [1000, y + 100, 4260], rotation: 90 }); tx.setAttach([p], id, 6); plates.push(p); }); });
  // a weld that leaves the assembly (a brace on a gusset), on one of the two only
  const b = build(m.state), out = { ...b, welds: [...b.welds, { ...b.welds[0], between: [ids[1], plates[0]], size: 12 }] }, k = markParts(out);
  ok(k.assemblies.length === 1 && asmLike(out, k, ids[0]) === asmLike(out, k, ids[1]), 'it is not on the piece: one mark, one fingerprint');
  noteOn(m, sheetOfPart(setOf(m), ids[0]), 'WELD BEFORE COATING');
  m.change('one weld bigger', (tx) => tx.setAttach([plates[1]], ids[1], 12));
  const after = made(m), set = setOf(m);
  ok(asmLike(after.built, after.marks, ids[0]) !== asmLike(after.built, after.marks, ids[1]) && holding(set, 'WELD BEFORE COATING').length === 2, 'another size: two marks, and both drawings carry the note', holding(set, 'WELD BEFORE COATING').join());
});
part('clear of the title block and of each other', () => {
  const m = sampleModel(), asm = setOf(m).sheets.find((s) => s.kind === 'assembly'), shop = shopOf(m).sheets[0];
  for (const s of [asm, shop]) { noteOn(m, s, 'HOLD FOR RFI 12', { at: [0.66, 0.1] }); noteOn(m, s, 'FIELD VERIFY LENGTH', { at: [0.66, 0.1] }); }
  const out = [];
  for (const paper of Pa.PAPER_KEYS) {
    for (const [s, top] of [[by(setOf(m, { paper }), asm.id), 52], [shopOf(m, { paper }).sheets[0], 64]]) {
      const [a, b] = s.adjust.notes, w = Pa.paperOf(paper).w;
      if (a.box.x0 < b.box.x1 && a.box.x1 > b.box.x0 && a.box.y0 < b.box.y1 && a.box.y1 > b.box.y0) out.push(paper + ' ' + s.id + ' one on the other');
      for (const n of [a, b]) if (n.box.x1 > w - (top === 52 ? 170 : 190) && n.box.y0 < top) out.push(paper + ' ' + s.id + ' on the title block ' + JSON.stringify(n.box));
    }
  }
  ok(!out.length, 'moved clear on every size', out.slice(0, 3).join(' | '));
});
part('a note on a plan stays with its level', () => {
  const m = sampleModel(), plan = setOf(m).sheets.find((s) => s.kind === 'plan');
  noteOn(m, plan, 'BRACE UNTIL DECK IS FIXED');
  m.change('beam', (tx) => { tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 3000, 4000], end: [6000, 3000, 4000] }); });
  ok(holding(setOf(m), 'BRACE UNTIL DECK IS FIXED').join() === plan.id, 'still on that plan');
  m.change('level', (tx) => { tx.s.levels = tx.s.levels.map((l) => (plan.id === 'plan:' + l.name ? { ...l, name: 'Roof' } : l)); });
  const after = setOf(m);
  ok(!holding(after, 'BRACE UNTIL DECK IS FIXED').length && after.orphanNotes.length === 1, 'the level renamed: listed, not printed elsewhere');
});

// ---- the arrow: to a point of the steel, and never to another one
part('the arrow', () => {
  const { m, ids } = beams([6000]);
  m.change('hole', (tx) => { tx.addHole(ids[0], { face: 'web', x: 1500, y: 0, d: 22 }); });
  const sheet = sheetOfPart(shopOf(m), ids[0]), snap = sheet.adjust.snaps.find((s) => s.kind === 'hole');
  ok(!!snap, 'the hole is a point an arrow can go to');
  noteOn(m, sheet, 'REAM IN THE FIELD', { to: { view: snap.view, m: snap.m } });
  const drawn = sheetOfPart(shopOf(m), ids[0]), note = drawn.adjust.notes[0];
  const mine = drawn.items.filter((i) => i.note === note.id && i.k === 'path');
  ok(!note.adrift && mine.length === 2 && mine.every((i) => i.pts.some((p) => Math.hypot(p[0] - snap.p[0], p[1] - snap.p[1]) < 0.01)), 'two strokes to the hole: the line and the head', JSON.stringify(mine).slice(0, 160));
  m.change('move the hole', (tx) => { const h = tx.s.members[0].holes[0]; h.x = 2200; });
  const moved = sheetOfPart(shopOf(m), ids[0]), now = moved.adjust.notes[0];
  ok(says(moved, 'REAM IN THE FIELD') && now.adrift && !moved.items.some((i) => i.note === now.id && i.k === 'path'), 'the hole moved: the words stay, the arrow is left out');
  m.undo();
  ok(sheetOfPart(shopOf(m), ids[0]).hash === drawn.hash, 'the hole back: the sheet is as it was');
});

// ---- pieces modelled end for end share a mark: the same place on the other one is another hole
part('an arrow and a piece turned end for end', () => {
  const pair = (turned) => {
    const m = new Md.Model();
    let a, b;
    m.change('two beams', (tx) => {
      a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] });
      b = tx.addMember({ type: 'beam', profile: 'W16x26', start: turned ? [6000, 4000, 4000] : [0, 4000, 4000], end: turned ? [0, 4000, 4000] : [6000, 4000, 4000] });
      for (const [id, flip] of [[a, false], [b, turned]]) for (const x of [100, 400, 5900]) tx.addHole(id, { face: 'web', x: flip ? 6000 - x : x, y: 0, d: 22 });
    });
    const sheet = sheetOfPart(shopOf(m), a), holes = sheet.adjust.snaps.filter((s) => s.kind === 'hole');
    const snap = holes.reduce((low, s) => (s.m[0] < low.m[0] ? s : low));
    noteOn(m, sheet, 'REAM THIS HOLE', { to: { view: snap.view, m: snap.m, on: sheet.of[0], v: Sn.viewPrint(sheet.adjust.snaps, snap.view) } });
    const one = sheet.of.length === 2 && !sheetOfPart(shopOf(m), a).adjust.notes[0].adrift;
    m.change('first gone', (tx) => { tx.removeMembers([sheet.of[0]]); });
    return { one, note: shopOf(m).sheets.find((s) => says(s, 'REAM THIS HOLE'))?.adjust.notes[0] };
  };
  const turned = pair(true), alike = pair(false);
  ok(turned.one && turned.note?.adrift && !turned.note.arrow, 'drawn from the piece the other way round: the words stay, the arrow is left out', JSON.stringify(turned.note));
  ok(alike.one && alike.note && !alike.note.adrift && !!alike.note.arrow, 'drawn from a piece the same way round: the arrow stays', JSON.stringify(alike.note));
});

part('three notes in one place, near the top', () => {
  const m = sampleModel(), sheet = setOf(m).sheets.find((s) => s.kind === 'assembly');
  for (const text of ['FIRST', 'SECOND', 'THIRD']) noteOn(m, sheet, text, { at: [0.3, 278 / 297] });
  const boxes = by(setOf(m), sheet.id).adjust.notes.map((n) => n.box);
  ok(boxes.length === 3 && !boxes.some((a, i) => boxes.some((b, j) => j > i && a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0)), 'none printed over another', JSON.stringify(boxes));
});

part('numbering per phase switched on or off', () => {
  const note = (like) => [{ id: 'n1', sheet: 'shop:B1', of: ['m1'], like, text: 'x', at: [0, 0] }], sheet = (like) => ({ id: 'shop:1-B1', of: ['m9'], like });
  const F = '0123456789ABCDEF';
  ok(Sn.sheetNotes(note(F), sheet('1:' + F)).length === 1 && Sn.sheetNotes(note('1:' + F), sheet(F)).length === 1, 'the same piece keeps its note');
  ok(Sn.sheetNotes(note('1:' + F), sheet('2:' + F)).length === 0, 'but not a piece of another phase');
});

// ---- on every sheet size and either title block, inside the drawing area
part('stays on the sheet', () => {
  const m = sampleModel(), first = setOf(m).sheets.find((s) => s.kind === 'assembly');
  const long = 'PROVIDE TEMPORARY BRACING UNTIL THE DECK IS WELDED AND THE CONCRETE HAS REACHED ITS STRENGTH; DO NOT REMOVE BEFORE THE ENGINEER HAS SEEN IT';
  noteOn(m, first, long, { at: [1, 0] });
  noteOn(m, sheetOfPart(shopOf(m), shopOf(m).sheets[0].of[0]), long, { at: [1, 1] });
  const out = []; let n = 0;
  for (const block of ['corner', 'side']) for (const paper of Pa.PAPER_KEYS) {
    const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
    for (const s of [by(setOf(m, { paper, block }), first.id), shopOf(m, { paper, block }).sheets[0]]) {
      const note = s.adjust.notes[0], lines = s.items.filter((i) => i.note === note.id && i.k === 'text');
      n++;
      if (note.box.x0 < 10 || note.box.x1 > p.w - strip - 10 || note.box.y0 < 10 || note.box.y1 > p.h - 10 || lines.length < 2 || lines.map((l) => l.s).join(' ') !== long) out.push(block + ' ' + paper + ' ' + s.id + ' ' + JSON.stringify(note.box));
    }
  }
  ok(n > 20 && !out.length, 'wrapped, whole and inside the frame', n + ' sheets; ' + out.slice(0, 3).join(' | '));
});

// ---- placed without a click: where it covers nothing
part('an empty spot', () => {
  const m = sampleModel(), over = [];
  for (const s of [...setOf(m).sheets.filter((x) => x.kind !== 'field'), ...shopOf(m).sheets]) {
    const pos = Sn.freeSpot(s.items, s.adjust.area, 'GALVANIZE AFTER FABRICATION'), [w, h] = s.adjust.area;
    noteOn(m, s, 'GALVANIZE AFTER FABRICATION', { at: [pos[0] / w, pos[1] / h] });
    const now = (s.kind ? setOf(m).sheets : shopOf(m).sheets).find((x) => x.id === s.id), note = now.adjust.notes.at(-1), b = note.box;
    const hit = now.items.filter((i) => !i.note && i.k === 'text' && i.x > b.x0 - 0.5 && i.x < b.x1 + 0.5 && i.y > b.y0 - 0.5 && i.y < b.y1 + 0.5);
    if (hit.length) over.push(s.id + ': ' + hit[0].s);
    write(m, { id: note.id, text: '' });
  }
  ok(!over.length, 'on no words of the sheet', over.slice(0, 3).join(' | '));
});

// ---- the same words written again are the same drawing
part('the hash of a part drawing', () => {
  const m = sampleModel(), at = [0.1, 0.8], first = noteOn(m, shopOf(m).sheets[0], 'DEBURR', { at });
  const hash = shopOf(m).sheets[0].hash;
  write(m, { id: first, text: '' });
  noteOn(m, shopOf(m).sheets[0], 'DEBURR', { at });
  ok(m.state.sheetNotes[0].id !== first && shopOf(m).sheets[0].hash === hash, 'a note taken off and written again: not a change to the sheet');
});

// ---- issued sheets and downloads
part('issues and downloads', () => {
  const m = sampleModel(), sheet = setOf(m).sheets.find((s) => s.kind === 'assembly');
  m.change('issue', (tx) => { tx.addIssues(Is.planIssue([sheet], [], [sheet.id], { date: '2026-12-30' })); });
  ok(!Is.sheetStatus([sheet], m.state.issues).get(sheet.id).changed, 'issued');
  noteOn(m, sheet, 'HOLD: AWAITING RFI');
  const noted = by(setOf(m), sheet.id), st = Is.sheetStatus([noted], m.state.issues).get(sheet.id);
  ok(st.changed, 'a note added to an issued sheet: it needs re-issue');
  ok(says(noted, 'HOLD: AWAITING RFI'), 'and the note is on it');
  // a note put where the revision table goes: the first issue draws the table, and must leave the sheet as issued
  const n = sampleModel(), bare = setOf(n).sheets.find((s) => s.kind === 'assembly'), [w, h] = bare.adjust.area;
  noteOn(n, bare, 'SHIP LOOSE', { at: [(w - 230) / w, 25 / h] });
  const before = by(setOf(n), bare.id);
  n.change('issue', (tx) => { tx.addIssues(Is.planIssue([before], [], [before.id], { date: '2026-12-30' })); });
  const after = by(setOf(n), bare.id);
  ok(!Is.sheetStatus([after], n.state.issues).get(after.id).changed && after.adjust.notes[0].box.y0 > 52, 'a note by the revision table: issued, not changed', JSON.stringify(after.adjust.notes[0].box));
});
const Out = await load('dwgout.js');
part('DXF and DWG', () => {
  const m = sampleModel(), sheet = setOf(m).sheets.find((s) => s.kind === 'assembly'), snap = sheet.adjust.snaps[0];
  noteOn(m, sheet, 'E70XX ELECTRODES', { to: { view: snap.view, m: snap.m } });
  const noted = by(setOf(m), sheet.id);
  ok(Out.sheetDxf(noted, {}).text.includes('E70XX ELECTRODES'), 'the DXF carries the words');
  ok(Out.sheetModel(noted, {}).blocks[0].entities.some((e) => e.type === 'TEXT' && e.value === 'E70XX ELECTRODES'), 'and the DWG');
});

// ---- a live session: two people's first notes are both kept, and a note whose beam is gone can still be changed
const { createLive } = await load('live.js');
part('a live session', () => {
  const wire = (L, c) => { const sent = []; L.bind({ c, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); return sent; };
  const a = sampleModel(), A = createLive(() => a), b = sampleModel(), B = createLive(() => b); B.load(A.snapshot());
  const toB = wire(A, 1), toA = wire(B, 2), sheet = setOf(a).sheets.find((s) => s.kind === 'assembly');
  noteOn(a, sheet, 'FROM ONE'); noteOn(b, sheet, 'FROM THE OTHER');
  for (const s of toB.splice(0)) B.apply(s.ops, 'remote');
  for (const s of toA.splice(0)) A.apply(s.ops, 'remote');
  const texts = (m) => (m.state.sheetNotes || []).map((n) => n.text).sort().join(' / ');
  ok(texts(a) === 'FROM ONE / FROM THE OTHER' && texts(b) === texts(a), 'both first notes are kept', texts(a) + ' | ' + texts(b));
  // the parts a note names need not be there: it outlives them
  a.change('gone', (tx) => { tx.setSheetNote({ sheet: sheet.id, of: ['m99999'], text: 'FOR A BEAM THAT IS GONE', at: [0.5, 0.5] }); });
  const last = toB.splice(0);
  ok(last.length > 0 && last.every((s) => !B.validate(s.ops)), 'and is let in all the same');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
