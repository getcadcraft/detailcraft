/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xf-ui.js: detailcraft.js's 3 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountXf(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { moveXf, selectionCenter, rotateXf, rotateAxisXf, mirrorXf, transformRefs } from './transform.js';
import { pointAt } from './model.js';
import { copyClip, readClip, pasteInto, spotsLeftText } from './clipboard.js';
import { whoGoes } from './rc-move.js';
import { arrayXfs, arrayInto, ARRAY_MAX_PARTS } from './array.js';

export function mountXf(ctx) {
  const { print, edit, setTool, setSelection, field, numIn, selectIn, ROW_START, mm } = ctx;

  /** "Move, rotate, mirror" for what is selected (connections follow their members). */
  function xfBlock(refs) {
    const own = refs.filter((r) => r.kind !== 'conn' && r.kind !== 'picture');   // a picture moves by dragging or its own Properties (D8.15)
    if (!own.length) return [];
    const s = ctx.model.state;
    const box = el('div', { className: 'dc-block', dataset: { xf: '' } }, el('p', { className: 'dc-sub' }, tr('xf.title')));
    const keep = el('input', { type: 'checkbox', id: 'dc-xf-copy', dataset: { xfCopy: '' } });
    box.append(el('div', { className: 'dc-props' }, ...field(tr('xf.copy'), keep)));
    // move by an offset, or by picking two grid intersections
    const off = [0, 0, 0];
    const row = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(0, (v) => { off[k] = v; }, { id: 'dc-xfoff' + k }); i.setAttribute('aria-label', tr('xf.move.axis', { axis: 'xyz'[k] })); return i; }));
    const mv = el('form', { className: 'dc-props', dataset: { xfMove: '' } }, el('span', { className: 'k' }, tr('xf.move.sub')), row,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.move.go')),
        el('button', { type: 'button', className: 'btn-line btn-sm-dc', title: tr('xf.move.pick.title'), onclick: () => setTool('move') }, tr('xf.move.pick'))));
    mv.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of mv.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      let xf;
      try { xf = moveXf(...off); } catch { print(tr('xf.bad.offset')); return; }
      runXf(own, xf, keep.checked, { kind: 'move', d: off.slice() });
    });
    // rotate in plan about the selection's middle or a grid intersection
    const nodesO = [['', tr('xf.rotate.middle')]];
    for (const gy of s.grids.y) for (const gx of s.grids.x) nodesO.push([gy.label + '/' + gx.label, gy.label + '/' + gx.label]);
    let deg = 90, about = '';
    const ro = el('form', { className: 'dc-props', dataset: { xfRotate: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.rotate.sub')),
      ...field(tr('xf.rotate.angle'), numIn(deg, (v) => { deg = v; }, { id: 'dc-xfdeg' })),
      ...field(tr('xf.rotate.about'), selectIn(nodesO, about, (v) => { about = v; }, { id: 'dc-xfabout' })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.rotate.go'))));
    ro.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of ro.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      let c;
      if (about) { const [gy, gx] = about.split('/'); const p = pointAt(s, gy, gx, s.levels[0].name); c = p && [p[0], p[1]]; }
      else { const m = selectionCenter(s, own); c = m && [m[0], m[1]]; }
      if (!c) return;
      let xf;
      try { xf = rotateXf(c, deg); } catch { print(tr('xf.bad.angle')); return; }
      runXf(own, xf, keep.checked, { kind: 'rotate', deg, about: about || tr('xf.rotate.middle.short') });
    });
    // rotate about any line: one along x or y through the selection's middle (to tip a frame up or lay it down), or through two points
    let adeg = 90, axis = 'x';
    const p1 = [0, 0, 0], p2 = [0, 0, 1000];
    const xyz = (p, id, key) => el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(p[k], (v) => { p[k] = v; }, { id: id + k }); i.setAttribute('aria-label', tr(key, { axis: 'xyz'[k] })); return i; }));
    const ptEls = [el('span', { className: 'k' }, tr('xf.axis.from')), xyz(p1, 'dc-xfax1', 'xf.axis.from.axis'), el('span', { className: 'k' }, tr('xf.axis.to')), xyz(p2, 'dc-xfax2', 'xf.axis.to.axis')];
    for (const e of ptEls) e.style.display = 'none';
    const ax = el('form', { className: 'dc-props', dataset: { xfAxis: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.axis.sub')),
      ...field(tr('xf.axis.angle'), numIn(adeg, (v) => { adeg = v; }, { id: 'dc-xfaxdeg' })),
      ...field(tr('xf.axis.line'), selectIn([['x', tr('xf.axis.x')], ['y', tr('xf.axis.y')], ['pts', tr('xf.axis.pts')]], axis, (v) => { axis = v; for (const e of ptEls) e.style.display = v === 'pts' ? '' : 'none'; }, { id: 'dc-xfaxline' })),
      ...ptEls,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.axis.go'))));
    ax.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of ax.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      let a = p1, b = p2;
      if (axis !== 'pts') { const m = selectionCenter(s, own); if (!m) return; a = m; b = axis === 'x' ? [m[0] + 1000, m[1], m[2]] : [m[0], m[1] + 1000, m[2]]; }
      let xf;
      try { xf = rotateAxisXf(a, b, adeg); } catch (err) { print(tr(err.message === 'bad-axis' ? 'xf.bad.axis' : 'xf.bad.angle')); return; }
      runXf(own, xf, keep.checked, { kind: 'axis', deg: adeg, about: tr('xf.axis.' + axis + '.short') });
    });
    // mirror in a grid line
    const linesO = [...s.grids.y.map((g) => ['y:' + g.label, tr('xf.mirror.grid', { label: g.label })]), ...s.grids.x.map((g) => ['x:' + g.label, tr('xf.mirror.grid', { label: g.label })])];
    const parts = [ro, ax];
    if (linesO.length) {
      let line = linesO[0][0];
      const mi = el('form', { className: 'dc-props', dataset: { xfMirror: '' } },
        el('span', { className: 'span dc-sub2' }, tr('xf.mirror.sub')),
        ...field(tr('xf.mirror.line'), selectIn(linesO, line, (v) => { line = v; }, { id: 'dc-xfline' })),
        el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.mirror.go'))));
      mi.addEventListener('submit', (e) => {
        e.preventDefault();
        const [ax, label] = [line.slice(0, 1), line.slice(2)];
        const g = (ax === 'x' ? s.grids.x : s.grids.y).find((q) => q.label === label);
        if (!g) return;
        const xf = ax === 'x' ? mirrorXf([g.at, 0], [g.at, 1]) : mirrorXf([0, g.at], [1, g.at]);
        runXf(own, xf, keep.checked, { kind: 'mirror', line: label });
      });
      parts.push(mi);
    }
    parts.push(arrayForm(own, nodesO));
    box.append(mv, ...parts, el('p', { className: 'dc-note' }, tr('xf.note')));
    return [box];
  }

  /** Array: n copies at equal steps, in a line (x, y, z) or turning in plan about the middle or a grid intersection. */
  function arrayForm(own, nodesO) {
    const s = ctx.model.state;
    let n = 3, kind = 'line', deg = 30, about = '';
    const d = [6000, 0, 0];
    const xyz = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(d[k], (v) => { d[k] = v; }, { id: 'dc-xfarr' + k }); i.setAttribute('aria-label', tr('xf.array.axis', { axis: 'xyz'[k] })); return i; }));
    const lineEls = [el('span', { className: 'k' }, tr('xf.array.step')), xyz];
    const turnEls = [...field(tr('xf.array.angle'), numIn(deg, (v) => { deg = v; }, { id: 'dc-xfarrdeg' })),
      ...field(tr('xf.rotate.about'), selectIn(nodesO, about, (v) => { about = v; }, { id: 'dc-xfarrabout' }))];
    for (const e of turnEls) e.style.display = 'none';
    const kindSel = selectIn([['line', tr('xf.array.line')], ['turn', tr('xf.array.turn')]], kind, (v) => {
      kind = v;
      for (const e of lineEls) e.style.display = v === 'line' ? '' : 'none';
      for (const e of turnEls) e.style.display = v === 'turn' ? '' : 'none';
    }, { id: 'dc-xfarrkind' });
    const f = el('form', { className: 'dc-props', dataset: { xfArray: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.array.sub')),
      ...field(tr('xf.array.count'), numIn(n, (v) => { n = v; }, { id: 'dc-xfarrn' })),
      ...field(tr('xf.array.kind'), kindSel), ...lineEls, ...turnEls,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.array.go'))));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of f.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      let step;
      if (kind === 'turn') {
        let c;
        if (about) { const [gy, gx] = about.split('/'); const p = pointAt(s, gy, gx, s.levels[0].name); c = p && [p[0], p[1]]; }
        else { const m = selectionCenter(s, own); c = m && [m[0], m[1]]; }
        if (!c) return;
        step = { center: c, deg };
      } else step = { d: d.slice() };
      let xfs;
      try { xfs = arrayXfs(n, step); } catch (err) { print(tr('xf.array.bad.' + (err.message === 'bad-count' ? 'count' : kind === 'turn' ? 'angle' : 'step'))); return; }
      const c = copyClip(s, own, { connections: ctx.settings.conns });
      if (!c) { print(tr('xf.none')); return; }
      const clip = readClip(c.clip);
      const things = clip.members.length + clip.footings.length + (clip.stairs || []).length + (clip.rc || []).length + (clip.hand || []).length;
      if (things * xfs.length > ARRAY_MAX_PARTS) { print(tr('xf.array.bad.many', { n: ARRAY_MAX_PARTS })); return; }
      const r = edit(tr('xf.undo.array'), (tx) => arrayInto(tx, clip, xfs));
      if (!r) return;
      setSelection(r.refs);
      const what = whatText(r.members / xfs.length, r.footings / xfs.length, r.hand / xfs.length, r.rc / xfs.length);
      print(tr('xf.done.array.' + kind, { n: xfs.length, what, x: mm(d[0]), y: mm(d[1]), z: mm(d[2]), deg: String(deg), about: about || tr('xf.rotate.middle.short') }) + (c.counts.spotsLeft ? ' ' + spotsLeftText(c.counts) : '') + ' ' + tr('xf.undo.hint'));
    });
    return f;
  }

  /** One undo step: the refs (or a copy of them, with keep) through xf; the result selected and said. */
  function runXf(refs, xf, keep, how) {
    const s = ctx.model.state;
    let r = null, left = '', held = [];
    if (keep) {
      const { go, stay } = whoGoes(s, refs, xf), n = stay.filter((q) => q.kind === 'rc').length;   // a copy of what stays would lie on its original
      if (n) held = [{ key: 'xf.note.concrete', n }];
      if (n && !go.length) { print(tr(held[0].key, held[0])); return; }
      const c = copyClip(s, go, { connections: ctx.settings.conns });
      if (!c) { print(tr('xf.none')); return; }
      const clip = readClip(c.clip);
      left = spotsLeftText(c.counts);
      r = edit(tr('xf.undo.' + how.kind + '.copy'), (tx) => { const p = pasteInto(tx, clip, [0, 0, 0]); const x = transformRefs(tx, tx.s, p.refs, xf); return { ...x, refs: p.refs }; });
    } else {
      r = edit(tr('xf.undo.' + how.kind), (tx) => ({ ...transformRefs(tx, tx.s, refs, xf), refs }));
    }
    if (!r) return;
    setSelection(r.refs);
    const what = whatText(r.members, r.footings, r.hand, r.rc), notes = [...held, ...r.notes];
    if (!what && !r.stairs && notes.length) { print(notes.map((n) => tr(n.key, { n: n.n })).join(' ')); return; }   // nothing of it could go
    const fills = { what, x: mm(how.d?.[0] ?? 0), y: mm(how.d?.[1] ?? 0), z: mm(how.d?.[2] ?? 0), deg: String(how.deg ?? ''), about: how.about || '', line: how.line || '' };
    print(tr('xf.done.' + how.kind + (keep ? '.copy' : ''), fills) + (left ? ' ' + left : '') + notes.map((n) => ' ' + tr(n.key, { n: n.n })).join('') + ' ' + tr('xf.undo.hint'));
  }
  const whatText = (members, footings, hand, rc) => [rc ? tr('app.count.rc', { n: rc }) : '', hand ? tr('what.hand', { n: hand }) : '', members ? tr('what.members', { n: members }) : '', footings ? tr('what.footings', { n: footings }) : ''].filter(Boolean).join(tr('what.and'));

  return { xfBlock, runXf, whatText };
}
