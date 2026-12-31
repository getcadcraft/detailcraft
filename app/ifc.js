/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc.js — IFC4 export, written by hand as ISO 10303-21 (STEP) text. No DOM, no library.
 *
 *   writeIfc(state, built, marks, schedule, { name, now }) → string
 *
 * Spatial structure: IfcProject → IfcSite → IfcBuilding → one IfcBuildingStorey per level. Each element
 * is contained in the highest storey at or below its lowest point. Length unit millimeter.
 * Steel parts: IfcBeam / IfcColumn / IfcMember (.BRACE.) / IfcPlate (.SHEET.), each an IfcExtrudedAreaSolid
 * of a parameterized profile (IfcIShapeProfileDef, IfcUShapeProfileDef, IfcLShapeProfileDef,
 * IfcRectangleHollowProfileDef, IfcCircleHollowProfileDef, IfcRectangleProfileDef) placed with
 * Axis = the part's x, RefDirection = its u (so profile X = u, profile Y = v). Holes and copes are
 * IfcOpeningElement + IfcRelVoidsElement. Tag = part mark. Plates welded to a member are grouped with
 * it in an IfcElementAssembly (.FACTORY.), Tag = assembly mark. Bolts and anchor rods:
 * IfcMechanicalFastener (.BOLT. / .ANCHORBOLT.) with NominalDiameter, NominalLength and a cylinder.
 * Footings: IfcFooting (.PAD_FOOTING.); each placed bar an IfcReinforcingBar (.MAIN.) with NominalDiameter,
 * CrossSectionArea, BarLength and an IfcSweptDiskSolid along an IfcIndexedPolyCurve (lines + true arcs).
 * Reinforced concrete (0.9 RC.1): IfcBeam / IfcColumn / IfcSlab (.FLOOR.) / IfcWall with openings, the "DetailCraft" property set
 * holding the element's definition (Definition, JSON), and their IfcReinforcingBar (.MAIN. / .LIGATURE. / .EDGE.) aggregated to them; loose bars in their storey.
 * A plate with an outline (FX.852): an IfcArbitraryClosedProfileDef (…WithVoids for cutouts), straight edges as
 * IfcPolyline, arcs as IfcIndexedPolyCurve, extruded through the thickness. Welded-on members (a built-up beam) are in an
 * IfcElementAssembly like connection plates; their weld size and the tapered beam's sizes go in the "DetailCraft" set.
 * Grids: IfcGrid with IfcGridAxis polylines. Materials: IfcMaterial per grade. Properties: a "DetailCraft"
 * property set (part mark, assembly mark, profile, weight).
 * GlobalIds are derived from the model name + part ids, so exporting the same model twice gives the same ids.
 * A plane-cut end (a mitre, 0.7.1 71.20): the extrusion runs the overall length and each cut is an IfcBooleanClippingResult
 * (.DIFFERENCE.) with an IfcHalfSpaceSolid on an IfcPlane (normal out of the part, AgreementFlag .F.: the half space taken away
 * is on the side the normal points to); the body representation is then 'Clipping'.
 */
import { copeDepthAt, copeSloped } from './cope.js';
import { add, mul, sub, cross, norm, dot, toWorld } from './geom.js';
import { centerline2d, BARS } from './rebar.js';
import { barOf as rcBarOf } from './rc-detail.js';   // 0.9 RC.1
import { segments as rcSegments } from './rc/bars.js';
import { t } from './i18n.js';
import { arcOf } from './plate.js';
import { edgeWeldPath } from './edge-weld.js';   // FX.1358
import { cutLength } from './curve.js';
import { formed as formedAt, turnAt as foldAt, sideLoop } from './bend.js';   // a plate bent on a press brake
import { holeSpot } from './drawings.js';
import { stepString as S } from './ifc/step.js';   // 0.11 PERF.73: one copy of the string token
import { slotDir, slotLoop, wallOf } from './slot.js';
import { localStamp } from './local-date.js';

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';

/** 128 bits from a string (cyrb128) → a 22-character IFC GlobalId. */
export function guidFor(seed) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  let n = 0n;
  for (const h of [h1, h2, h3, h4]) n = (n << 32n) | BigInt(h >>> 0);
  let s = '';
  for (let i = 0; i < 22; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; }
  return s;
}

/** A STEP real: always with a decimal point. */
export function R(v) {
  if (!Number.isFinite(v)) return '0.';
  let s = Number((Math.abs(v) < 1e-9 ? 0 : v).toFixed(6)).toString();
  if (s.includes('e')) { const [m, e] = s.split('e'); s = (m.includes('.') ? m : m + '.') + 'E' + e; }
  else if (!s.includes('.')) s += '.';
  return s;
}
export { S };
const E = (v) => '.' + v + '.';

class Step {
  constructor() { this.lines = []; this.n = 0; this.cache = new Map(); }
  add(s) { this.n++; this.lines.push('#' + this.n + '=' + s + ';'); return '#' + this.n; }
  /** Shared entities (points, directions) written once. */
  once(s) { if (!this.cache.has(s)) this.cache.set(s, this.add(s)); return this.cache.get(s); }
  pt(p) { return this.once('IFCCARTESIANPOINT((' + p.map(R).join(',') + '))'); }
  dir(d) { return this.once('IFCDIRECTION((' + d.map(R).join(',') + '))'); }
}

const anyPerp = (a) => norm(Math.abs(a[2]) < 0.9 ? cross([0, 0, 1], a) : cross([1, 0, 0], a));

export function writeIfc(state, built, marks, schedule, { name = state.name || 'DetailCraft model', now = new Date() } = {}) {
  const w = new Step();
  const seed = (k) => guidFor(state.name + '|' + k);
  const O = w.pt([0, 0, 0]), DZ = w.dir([0, 0, 1]), DX = w.dir([1, 0, 0]);
  const WCS = w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)');
  const ctx = w.add("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05," + WCS + ',$)');
  const body = w.add("IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*," + ctx + ',$,.MODEL_VIEW.,$)');
  const units = [
    w.add('IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)'), w.add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'),
    w.add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), w.add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)'),
    w.add('IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.)'),
  ];
  const ua = w.add('IFCUNITASSIGNMENT((' + units.join(',') + '))');
  const project = w.add('IFCPROJECT(' + S(seed('project')) + ',$,' + S(name) + ',$,$,$,$,(' + ctx + '),' + ua + ')');
  const siteLP = w.add('IFCLOCALPLACEMENT($,' + WCS + ')');
  const site = w.add('IFCSITE(' + S(seed('site')) + ",$,'Site',$,$," + siteLP + ',$,$,.ELEMENT.,$,$,$,$,$)');
  const bldLP = w.add('IFCLOCALPLACEMENT(' + siteLP + ',' + WCS + ')');
  const bld = w.add('IFCBUILDING(' + S(seed('building')) + ",$,'Building',$,$," + bldLP + ',$,$,.ELEMENT.,$,$,$)');
  w.add('IFCRELAGGREGATES(' + S(seed('rel-site')) + ',$,$,$,' + project + ',(' + site + '))');
  w.add('IFCRELAGGREGATES(' + S(seed('rel-bld')) + ',$,$,$,' + site + ',(' + bld + '))');
  const levels = [...state.levels].sort((a, b) => a.z - b.z);
  const storeys = levels.map((lv, i) => {
    const lp = w.add('IFCLOCALPLACEMENT(' + bldLP + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, lv.z]) + ',$,$)') + ')');
    const id = w.add('IFCBUILDINGSTOREY(' + S(seed('storey' + i + lv.name)) + ',$,' + S(lv.name) + ',$,$,' + lp + ',$,$,.ELEMENT.,' + R(lv.z) + ')');
    return { lv, lp, id, contents: [] };
  });
  w.add('IFCRELAGGREGATES(' + S(seed('rel-storeys')) + ',$,$,$,' + bld + ',(' + storeys.map((s) => s.id).join(',') + '))');
  const storeyFor = (z) => { let s = storeys[0]; for (const t of storeys) if (t.lv.z <= z + 0.5) s = t; return s; };

  /** Local placement relative to a storey: origin p (world), axis z, ref x. */
  const place = (st, p, axis, ref) => {
    const loc = w.pt([p[0], p[1], p[2] - st.lv.z]);
    return w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + loc + ',' + w.dir(axis) + ',' + w.dir(ref) + ')') + ')');
  };
  const shape = (items, type = 'SweptSolid', c = body, id = 'Body') => {
    const rep = w.add('IFCSHAPEREPRESENTATION(' + c + ',' + S(id) + ',' + S(type) + ',(' + items.join(',') + '))');
    return w.add('IFCPRODUCTDEFINITIONSHAPE($,$,(' + rep + '))');
  };
  const pos2 = (x, y) => w.add('IFCAXIS2PLACEMENT2D(' + w.pt([x, y]) + ',$)');
  const extrude = (profile, depth, posZ = 0) => w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, posZ]) + ',$,$)') + ',' + DZ + ',' + R(depth) + ')');

  const profileDef = (p, voff) => {
    const pos = pos2(0, voff), nm = S(p.name);
    switch (p.kind) {
      case 'I': return w.add('IFCISHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.bf, p.d, p.tw, p.tf].map(R).join(',') + ',' + (p.r > 0 ? R(p.r) : '$') + ',$,$)');
      case 'C': return w.add('IFCUSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.d, p.bf, p.tw, p.tf].map(R).join(',') + ',$,$,$)');
      case 'L': return w.add('IFCLSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.h ?? p.b, p.b, p.t].map(R).join(',') + ',$,$,$)');
      case 'RHS': return w.add('IFCRECTANGLEHOLLOWPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.b, p.h, p.t, p.ri, p.ro].map(R).join(',') + ')');
      case 'CHS': return w.add('IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + R(p.D / 2) + ',' + R(p.t) + ')');
      case 'PL': return w.add('IFCRECTANGLEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + R(p.b) + ',' + R(p.t) + ')');
      default: throw new Error(t('ifcout.err.profile', { kind: p.kind }));
    }
  };

  /** One closed loop of a plate's outline as a bounded curve. */
  const loopCurve = (loop) => {
    if (!loop.some((q) => q[2])) { const pts = loop.map((q) => w.pt([q[0], q[1]])); return w.add('IFCPOLYLINE((' + [...pts, pts[0]].join(',') + '))'); }
    const pts = [], idx = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0);
      const i0 = pts.push([a[0], a[1]]);
      if (!g) { idx.push(['IFCLINEINDEX', i0, 1]); continue; }
      const m = g.a0 + g.sweep / 2;
      pts.push([g.c[0] + g.r * Math.cos(m), g.c[1] + g.r * Math.sin(m)]);
      idx.push(['IFCARCINDEX', i0, 2]);
    }
    const n = pts.length;
    const segs = idx.map(([k, i0, len]) => k + '((' + Array.from({ length: len + 1 }, (_, j) => ((i0 - 1 + j) % n) + 1).join(',') + '))');
    const list = w.add('IFCCARTESIANPOINTLIST2D((' + pts.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))');
    return w.add('IFCINDEXEDPOLYCURVE(' + list + ',(' + segs.join(',') + '),.F.)');
  };
  /** A shaped plate's solid in the part's placement (X = u, Y = v, Z = x): profile (x, u) extruded along v. */
  const outlineSolid = (part) => {
    const o = part.outline, nm = S(part.profileName), t2 = part.profile.t;
    const profile = o.inner?.length
      ? w.add('IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,' + nm + ',' + loopCurve(o.pts) + ',(' + o.inner.map(loopCurve).join(',') + '))')
      : w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,' + nm + ',' + loopCurve(o.pts) + ')');
    const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, part.voff - t2 / 2, 0]) + ',' + w.dir([0, 1, 0]) + ',' + w.dir([0, 0, 1]) + ')');
    return w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + pos + ',' + DZ + ',' + R(t2) + ')');
  };
  /** A bent plate's solid (bend.js): its side, seen along the bend lines (part x, v), extruded across its width (X = u). */
  const bentSolid = (part) => {
    const loop = sideLoop(part.bends, part.profile.t, part.length).map(([x, v]) => [x, -v]);   // the profile's y is −v (axis u × reference x)
    const profile = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,' + S(part.profileName) + ',' + loopCurve(loop) + ')');
    const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([-part.profile.b / 2, part.voff, 0]) + ',' + DX + ',' + DZ + ')');
    return w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + pos + ',' + DZ + ',' + R(part.profile.b) + ')');
  };
  const memberRec = new Map((state.members || []).map((m) => [m.id, m]));

  const voids = [], voidsRc = [];
  const materials = new Map();
  const psets = [], asmPsets = [];
  const elementOf = new Map();
  const PRED = { IfcBeam: '.BEAM.', IfcColumn: '.COLUMN.', IfcMember: '.BRACE.', IfcPlate: '.SHEET.' };
  for (const part of built.parts) {
    const st = storeyFor(Math.min(part.start[2], part.end[2]));   // lowest point of the part's reference line
    const f = part.frame;
    const lp = place(st, f.o, f.x, f.u);
    let solid = part.outline ? outlineSolid(part) : part.bends ? bentSolid(part) : extrude(profileDef(part.profile, part.voff), part.length);
    // mitre ends: clip the extrusion by each cut plane (local X = u, Y = v + voff, Z = x; the face is x = x0 + ku·u + kv·v)
    for (const end of ['start', 'end']) {
      const c = part.endCuts && part.endCuts[end];
      if (!c || c.saddle) continue;   // a saddle cut is no plane: the file has the tube to its long point
      const sg = end === 'start' ? -1 : 1, nrm = norm([-sg * c.ku, -sg * c.kv, sg]);
      const pl = w.add('IFCPLANE(' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, part.voff, c.x0]) + ',' + w.dir(nrm) + ',' + w.dir(anyPerp(nrm)) + ')') + ')');
      solid = w.add('IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,' + solid + ',' + w.add('IFCHALFSPACESOLID(' + pl + ',.F.)') + ')');
    }
    const mark = marks.partMark.get(part.id) || '';
    const nm = part.name ? part.name : part.role;
    const id = w.add(part.ifc.toUpperCase() + '(' + S(seed('part' + part.id)) + ',$,' + S(nm) + ',$,' + S(part.profileName) + ',' + lp + ',' + shape([solid], ['start', 'end'].some((e) => part.endCuts?.[e] && !part.endCuts[e].saddle) ? 'Clipping' : 'SweptSolid') + ',' + S(mark) + ',' + PRED[part.ifc] + ')');
    elementOf.set(part.id, { id, st, lp });
    if (!materials.has(part.material)) materials.set(part.material, []);
    materials.get(part.material).push(id);
    psets.push([id, [['PartMark', 'IFCLABEL', mark], ['AssemblyMark', 'IFCLABEL', marks.asmMark.get(marks.asmOf.get(part.id)) || ''], ['Profile', 'IFCLABEL', part.profileName], ['Length', 'IFCLENGTHMEASURE', cutLength(part)], ['Weight', 'IFCMASSMEASURE', part.weight], ['Phase', 'IFCINTEGER', part.phase || 1]]]);
    const rec = part.member && memberRec.get(part.member);   // FX.852
    if (rec?.weld > 0 && part.attachTo) {
      const props = psets[psets.length - 1][1], wd = built.welds.find((x) => x.member === rec.attach && x.between?.[1] === part.id);
      props.push(['WeldSize', 'IFCLENGTHMEASURE', rec.weld]);
      props.push(['WeldKind', 'IFCLABEL', wd?.kind || 'fillet'], ['WeldedTo', 'IFCLABEL', marks.partMark.get(rec.attach) || '']);   // FX.1152: readable for other software; the import reads WeldSize
      if (wd?.length > 0) props.push(['WeldLength', 'IFCLENGTHMEASURE', wd.length]);
    }
    if (rec?.role) psets[psets.length - 1][1].push(['BuiltUp', 'IFCTEXT', JSON.stringify({ role: rec.role, ...(rec.builtup || {}) })]);
    if (rec?.role) psets[psets.length - 1][1].push(['BuiltUpRole', 'IFCLABEL', rec.role]);
    // holes
    const p = part.profile;
    part.holes.forEach((h, i) => {
      const at = holeSpot(p, h), depth = at.t + 2;   // 1 mm past the steel on each side
      let c = [at.u, at.v + part.voff, h.x], axis = at.axis === 'u' ? [1, 0, 0] : [0, 1, 0];
      if (part.bends) { const [v, x] = formedAt(part.bends, 0, h.x), a = foldAt(part.bends, h.x); c = [h.y, part.voff + v, x]; axis = [0, Math.cos(a), -Math.sin(a)]; }   // a bent plate: where the bends put the hole
      const start = sub(c, mul(axis, depth / 2));
      const along = h.slot ? (([c1, s1]) => (h.face === 'web' ? [0, s1, c1] : [s1, 0, c1]))(slotDir(h)) : anyPerp(axis);   // a slot's profile runs along its own x
      const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt(start) + ',' + w.dir(axis) + ',' + w.dir(along) + ')') + ')');
      const circ = h.slot ? w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(slotLoop({ x: 0, y: 0, d: h.d, slot: { run: h.slot.run, a: 0 } })) + ')') : w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(h.d / 2) + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('hole' + part.id + ':' + i)) + ",$,'Hole',$,$," + olp + ',' + shape([extrude(circ, depth)]) + ',$,.OPENING.)');
      voids.push([id, op, 'hole' + part.id + ':' + i]);
    });
    part.cuts.forEach((c, i) => {
      if (c.kind !== 'cope') return;
      const sg = c.side === 'top' ? 1 : -1;
      if (copeSloped(c)) {   // a cut at an angle: the notch seen from the side (part x, v), extruded across the width
        const h = p.depth / 2, x0 = c.end === 'start' ? -1 : part.length - c.length, x1 = c.end === 'start' ? c.length : part.length + 1;
        const cutV = (x) => sg * (h - copeDepthAt(c, c.end === 'start' ? x : part.length - x)), out = sg * (h + 1);
        const loop = [[x0, out], [x1, out], [x1, cutV(x1)], [x0, cutV(x0)]].map(([x, v]) => [x, -v]);   // the profile's y is -v (axis u x reference x)
        const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(loop) + ')');
        const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([-(p.width + 2) / 2, part.voff, 0]) + ',' + DX + ',' + DZ + ')') + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('cope' + part.id + ':' + i)) + ",$,'Cope',$,$," + olp + ',' + shape([extrude(prof, p.width + 2)]) + ',$,.OPENING.)');
        voids.push([id, op, 'cope' + part.id + ':' + i]);
        return;
      }
      const vC = part.voff + sg * (p.depth / 2 - c.depth / 2 + 0.5);
      const x0 = c.end === 'start' ? -1 : part.length - c.length;
      const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, vC, x0]) + ',$,$)') + ')');
      const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(p.width + 2) + ',' + R(c.depth + 1) + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('cope' + part.id + ':' + i)) + ",$,'Cope',$,$," + olp + ',' + shape([extrude(rect, c.length + 1)]) + ',$,.OPENING.)');
      voids.push([id, op, 'cope' + part.id + ':' + i]);
    });
  }
  for (const [el, op, k] of voids) w.add('IFCRELVOIDSELEMENT(' + S(seed('void' + k)) + ',$,$,$,' + el + ',' + op + ')');

  // assemblies: a member with plates welded to it
  for (const a of marks.assemblies) {
    for (const mainId of a.ids) {
      const subs = built.parts.filter((p) => marks.asmOf.get(p.id) === mainId && p.id !== mainId);
      const main = elementOf.get(mainId);
      if (!subs.length) { main.st.contents.push(main.id); continue; }
      const asm = w.add('IFCELEMENTASSEMBLY(' + S(seed('asm' + mainId)) + ',$,' + S(a.mark) + ",$,'Assembly'," + w.add('IFCLOCALPLACEMENT(' + main.st.lp + ',' + WCS + ')') + ',$,' + S(a.mark) + ',.FACTORY.,.NOTDEFINED.)');
      w.add('IFCRELAGGREGATES(' + S(seed('rel-asm' + mainId)) + ',$,$,$,' + asm + ',(' + [main.id, ...subs.map((s) => elementOf.get(s.id).id)].join(',') + '))');
      main.st.contents.push(asm);
      // FX.1152: a built-up beam says so on its assembly, with the depths at both ends (the import reads the plates' own sets)
      const mrec = memberRec.get(built.byId.get(mainId)?.member);
      if (mrec?.builtup) {
        const bu = mrec.builtup, bot = (state.members || []).find((q) => q.attach === mrec.id && q.role === 'bottom');
        asmPsets.push([asm, 'asm' + mainId, [['AssemblyMark', 'IFCLABEL', a.mark], ['BuiltUpBeam', 'IFCLABEL', 'tapered welded I-beam'],   // i18n-ignore (an IFC property value, a data format)
          ['WebDepthStart', 'IFCLENGTHMEASURE', bu.d0], ['WebDepthEnd', 'IFCLENGTHMEASURE', bu.d1],
          ['FlangeWidth', 'IFCLENGTHMEASURE', bu.bf], ['FlangeThickness', 'IFCLENGTHMEASURE', bu.tf], ['WebThickness', 'IFCLENGTHMEASURE', bu.tw], ...(bot?.weld > 0 ? [['WeldKind', 'IFCLABEL', 'fillet'], ['WeldSize', 'IFCLENGTHMEASURE', bot.weld]] : [])]]);   // i18n-ignore (IFC property values, a data format)
      }
    }
  }

  // fasteners
  const nthBolt = new Map();   // a connection's bolts are numbered within it, so its ids stay when another connection goes
  built.bolts.forEach((b) => {
    const from = b.conn || b.loose, i = nthBolt.get(from) || 0;
    nthBolt.set(from, i + 1);
    const st = storeyFor(Math.min(b.head[2], b.head[2] + b.axis[2] * b.length));
    const lp = place(st, b.head, b.axis, anyPerp(b.axis));
    const circ = w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(b.d / 2) + ')');
    const label = (b.kind === 'ANCHORBOLT' ? 'Anchor rod ' : 'Bolt ') + b.d + ' x ' + b.length + ' ' + b.grade;   // i18n-ignore (IFC element name, a data format)
    const id = w.add('IFCMECHANICALFASTENER(' + S(seed('bolt' + from + ':' + i)) + ',$,' + S(label) + ',$,' + S(b.grade) + ',' + lp + ',' + shape([extrude(circ, b.length)]) + ',$,' + R(b.d) + ',' + R(b.length) + ',' + E(b.kind) + ')');
    st.contents.push(id);
  });

  // FX.1358: fillet welds along plate edges: IfcFastener (.WELD.), a swept disk along the edge
  for (const ew of state.edgeWelds || []) {
    const part = built.byId.get(ew.on), path = part && edgeWeldPath(part, ew);
    if (!path) continue;
    const st = storeyFor(Math.min(...path.pts.map((p) => p[2])));
    const list = w.add('IFCCARTESIANPOINTLIST3D((' + path.pts.map((p) => '(' + [p[0], p[1], p[2] - st.lv.z].map(R).join(',') + ')').join(',') + '))');
    const disk = w.add('IFCSWEPTDISKSOLID(' + w.add('IFCINDEXEDPOLYCURVE(' + list + ',$,.F.)') + ',' + R(ew.size / 2) + ',$,$,$)');
    const lp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
    const id = w.add('IFCFASTENER(' + S(seed('edgeweld' + ew.id)) + ',$,' + S('Fillet weld ' + ew.size + ' mm') + ",$,'fillet'," + lp + ',' + shape([disk], 'AdvancedSweptSolid') + ',$,.WELD.)');   // i18n-ignore (IFC element name, a data format)
    st.contents.push(id);
    psets.push([id, [['WeldKind', 'IFCLABEL', 'fillet'], ['WeldSize', 'IFCLENGTHMEASURE', ew.size], ['WeldLength', 'IFCLENGTHMEASURE', path.length], ['WeldSide', 'IFCLABEL', ew.side], ['WeldedTo', 'IFCLABEL', marks.partMark.get(ew.on) || '']]]);   // i18n-ignore (IFC property values, a data format)
  }

  // footings and their bars
  for (const ft of built.footings) {
    const f = ft.f, rot = (f.rotation || 0) * Math.PI / 180;
    const st = storeyFor(f.top - f.H);
    const lp = place(st, [f.x, f.y, f.top - f.H], [0, 0, 1], [Math.cos(rot), Math.sin(rot), 0]);
    const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(f.L) + ',' + R(f.B) + ')');
    const fmark = marks.footingMark?.get(f.id) || f.id;
    const fid = w.add('IFCFOOTING(' + S(seed('footing' + f.id)) + ',$,' + S('Footing ' + fmark) + ',$,' + S(f.concrete) + ',' + lp + ',' + shape([extrude(rect, f.H)]) + ',' + S(fmark) + ',.PAD_FOOTING.)');
    st.contents.push(fid);
    if (!materials.has('Concrete ' + f.concrete)) materials.set('Concrete ' + f.concrete, []);
    materials.get('Concrete ' + f.concrete).push(fid);
    const markList = schedule?.byFooting.get(f.id) || [];          // same order as footingBars
    ft.bars.forEach((g, gi) => {
      const b = BARS.get(g.bar);
      const segs = centerline2d(g.shape, g.dims, b);
      g.sets.forEach((set, si) => {
        const Wp = ([s, t]) => add(add(set.origin, mul(set.sDir, s)), mul(set.tDir, t));
        const pts = [Wp(segs[0].a)];
        const idx = [];
        for (const sg of segs) {
          const i0 = pts.length;
          if (sg.k === 'L') { pts.push(Wp(sg.b)); idx.push('IFCLINEINDEX((' + i0 + ',' + (i0 + 1) + '))'); }
          else { pts.push(Wp(sg.m), Wp(sg.b)); idx.push('IFCARCINDEX((' + i0 + ',' + (i0 + 1) + ',' + (i0 + 2) + '))'); }
        }
        const rel = pts.map((p) => [p[0], p[1], p[2] - st.lv.z]);
        const list = w.add('IFCCARTESIANPOINTLIST3D((' + rel.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))');
        const curve = w.add('IFCINDEXEDPOLYCURVE(' + list + ',(' + idx.join(',') + '),.F.)');
        const disk = w.add('IFCSWEPTDISKSOLID(' + curve + ',' + R(b.db / 2) + ',$,$,$)');
        const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
        const mk = markList[gi]?.mark || '';
        const id = w.add('IFCREINFORCINGBAR(' + S(seed('bar' + f.id + ':' + gi + ':' + si)) + ',$,' + S(mk + ' ' + g.bar) + ',' + S(g.role) + ',' + S(g.shape) + ',' + blp + ',' + shape([disk], 'AdvancedSweptSolid') + ',' + S(mk) + ",$," + R(b.db) + ',' + R(b.area) + ',' + R(g.length) + ',.MAIN.,.TEXTURED.)');
        st.contents.push(id);
      });
    });
  }

  // reinforced concrete (0.9 RC.1, rc-detail.js): beams, columns, slabs, walls (openings as IfcOpeningElement) with their bars aggregated to
  // them (IfcRelAggregates), each IfcReinforcingBar an IfcSweptDiskSolid along an IfcIndexedPolyCurve (lines + true arcs at the bends); the
  // element's DetailCraft definition in the "DetailCraft" property set (property Definition), so DetailCraft reads its own export back as the same element.
  // Bars read from another file (loose bars) go out as they came in, in their storey.
  const rcb = built.rc;
  if (rcb) {
    const barCurve = (pts, rc, st) => {
      const rel = (p) => [p[0], p[1], p[2] - st.lv.z];
      if (!Array.isArray(rc) && !(rc > 0.01)) return w.add('IFCINDEXEDPOLYCURVE(' + w.add('IFCCARTESIANPOINTLIST3D((' + pts.map((p) => '(' + rel(p).map(R).join(',') + ')').join(',') + '))') + ',$,.F.)');
      const segs = rcSegments(pts, rc), list = [segs[0].a], idx = [];
      for (const g of segs) {
        const i0 = list.length;
        // MW.1645: a sharp corner has no arc and a piece that ends on an arc no straight after it
        if (g.k === 'L' ? segs.length > 1 && Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1], g.b[2] - g.a[2]) < 0.001 : g.r < 0.01) continue;
        if (g.k === 'L') { list.push(g.b); idx.push('IFCLINEINDEX((' + i0 + ',' + (i0 + 1) + '))'); }
        else { list.push(g.m, g.b); idx.push('IFCARCINDEX((' + i0 + ',' + (i0 + 1) + ',' + (i0 + 2) + '))'); }
      }
      return w.add('IFCINDEXEDPOLYCURVE(' + w.add('IFCCARTESIANPOINTLIST3D((' + list.map((p) => '(' + rel(p).map(R).join(',') + ')').join(',') + '))') + ',(' + idx.join(',') + '),.F.)');
    };
    const PRED_BAR = { stir: '.LIGATURE.', tie: '.LIGATURE.', xtie: '.LIGATURE.', edge: '.EDGE.' };
    const writeBar = (g, pts, st, key, mark, desc) => {
      const b = rcBarOf(g.bar);
      const disk = w.add('IFCSWEPTDISKSOLID(' + barCurve(pts, g.rc, st) + ',' + R(b.db / 2) + ',$,$,$)');
      const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
      const len = g.length;
      return w.add('IFCREINFORCINGBAR(' + S(seed(key)) + ',$,' + S((mark ? mark + ' ' : '') + g.bar) + ',' + S(desc) + ',' + S(g.shape) + ',' + blp + ',' + shape([disk], 'AdvancedSweptSolid') + ',' + S(mark) + ',$,' + R(b.db) + ',' + R(b.area) + ',' + R(len) + ',' + (PRED_BAR[g.role.replace(/:.*$/, '')] || '.MAIN.') + ',.TEXTURED.)');
    };
    // MW.1656: an end fitting is an element of its own (IfcDiscreteAccessory) tied to its bar by IfcRelConnectsElements, with the typed
    // sizes as properties. Its body: a sleeve, a marked thread or a square plate, from the bar diameter where a size is not typed.
    const FIT_NAME = { threaded: 'THREADED_END', coupler: 'COUPLER', headed: 'HEADED_END' };
    const writeFit = (g, f, pts, st, barId, key) => {
      const db = rcBarOf(g.bar).db, n = pts.length, p = f.end ? pts[n - 1] : pts[0], q = f.end ? pts[n - 2] : pts[1];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l, (p[2] - q[2]) / l];
      const long = f.kind === 'headed' ? f.thick || db : f.length || 2 * db, back = f.kind === 'threaded' ? long : f.kind === 'coupler' ? long / 2 : 0;
      const o = [p[0] - d[0] * back, p[1] - d[1] * back, p[2] - d[2] * back - st.lv.z];
      const u = Math.abs(d[2]) < 0.9 ? [-d[1], d[0], 0] : [1, 0, 0], ul = Math.hypot(...u), pt = (v) => w.add('IFCCARTESIANPOINT((' + v.map(R).join(',') + '))'), dir = (v) => w.add('IFCDIRECTION((' + v.map(R).join(',') + '))');
      const place = w.add('IFCAXIS2PLACEMENT3D(' + pt(o) + ',' + dir(d) + ',' + dir(u.map((v) => v / ul)) + ')');
      const at2 = w.add('IFCAXIS2PLACEMENT2D(' + w.add('IFCCARTESIANPOINT((0.,0.))') + ',$)');
      const side = f.side || 3 * db;
      const prof = f.kind === 'headed' ? w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + at2 + ',' + R(side) + ',' + R(side) + ')')
        : w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + at2 + ',' + R(f.kind === 'coupler' ? (f.dia || 1.6 * db) / 2 : db * 0.62) + ')');
      const solid = w.add('IFCEXTRUDEDAREASOLID(' + prof + ',' + place + ',' + dir([0, 0, 1]) + ',' + R(long) + ')');
      const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
      const id = w.add('IFCDISCRETEACCESSORY(' + S(seed(key)) + ',$,' + S(FIT_NAME[f.kind] + ' ' + g.bar) + ',$,' + S(FIT_NAME[f.kind]) + ',' + blp + ',' + shape([solid], 'SweptSolid') + ',$,.USERDEFINED.)');
      st.contents.push(id);
      w.add('IFCRELCONNECTSELEMENTS(' + S(seed(key + 'rel')) + ',$,$,$,$,' + barId + ',' + id + ')');
      const props = [['Fitting', 'IFCLABEL', f.kind], ['BarSize', 'IFCLABEL', g.bar], ...[['Length', f.length], ['OuterDiameter', f.dia], ['PlateSide', f.side], ['PlateThickness', f.thick], ['CutLengthAllowance', f.allow]].filter(([, v]) => v !== undefined).map(([k, v]) => [k, 'IFCREAL', v])];
      psets.push([id, props]);
    };
    const CLS = { beam: ['IFCBEAM', '.BEAM.'], column: ['IFCCOLUMN', '.COLUMN.'], slab: ['IFCSLAB', '.FLOOR.'], wall: ['IFCWALL', '.STANDARD.'] };
    for (const it of rcb.items) {
      const el = it.el, B = it.res.body, [a, bsz, c] = B.size;
      const zs = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => B.o[2] + B.ex[2] * a * i + B.ey[2] * bsz * j + B.ez[2] * c * k)));
      const st = storeyFor(Math.min(...zs));
      let lp, solid;
      if (el.kind === 'beam' && B.profile) {   // MW.1506: a dapped beam: the notched side profile extruded across the width
        lp = place(st, el.a, B.ex, B.ey);
        // in the beam's placement: X across, Y up, Z along. The solid's own axes: x along the beam, y up, extruded toward -X from the +w/2 face.
        const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([el.w / 2, 0, 0]) + ',' + w.add('IFCDIRECTION((-1.,0.,0.))') + ',' + w.add('IFCDIRECTION((0.,0.,1.))') + ')');
        const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.add('IFCPOLYLINE((' + [...B.profile, B.profile[0]].map(([x, z]) => w.add('IFCCARTESIANPOINT((' + R(x) + ',' + R(z) + '))')).join(',') + '))') + ')');
        solid = w.add('IFCEXTRUDEDAREASOLID(' + prof + ',' + pos + ',' + DZ + ',' + R(el.w) + ')');
      } else if (el.kind === 'beam') {   // extruded along the beam (profile X across, Y up), as a beam is
        lp = place(st, el.a, B.ex, B.ey);
        solid = extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, -el.h / 2) + ',' + R(el.w) + ',' + R(el.h) + ')'), a);
      } else if (el.kind === 'column') {
        lp = place(st, [el.x, el.y, el.z0], [0, 0, 1], B.ex);
        solid = extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(el.w) + ',' + R(el.d) + ')'), c);
      } else {   // a slab or a wall: the panel through its thickness
        lp = place(st, B.o, B.ez, B.ex);
        solid = extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(a / 2, bsz / 2) + ',' + R(a) + ',' + R(bsz) + ')'), c);
      }
      const label = rcb.labels.get(el.id) || el.kind;
      const mat = 'Concrete ' + rcb.settings.fc + ' MPa';
      const [cls, pred] = CLS[el.kind];
      const hid = w.add(cls + '(' + S(seed('rc' + el.id)) + ',$,' + S(label) + ',$,' + S(mat) + ',' + lp + ',' + shape([solid]) + ',' + S(label) + ',' + pred + ')');
      st.contents.push(hid);
      if (!materials.has(mat)) materials.set(mat, []);
      materials.get(mat).push(hid);
      const { id: _id, ...def } = el;
      // MW.1506: the dapped ends and corbels placed on this member travel in its definition, so DetailCraft rebuilds them
      const hostedRecs = { dap: (state.dappedEnds || []).filter((r) => r.host?.el === el.id), corbel: (state.corbels || []).filter((r) => r.host?.el === el.id) };
      const withPlaced = hostedRecs.dap.length || hostedRecs.corbel.length ? { placed: hostedRecs } : {};
      psets.push([hid, [['Definition', 'IFCTEXT', JSON.stringify({ format: 'detailcraft-rc', version: 1, element: def, settings: rcb.settings, ...withPlaced })], ['Phase', 'IFCINTEGER', el.phase || 1]]]);
      (B.openings || []).forEach(([u0, v0, u1, v1], i) => {
        const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([(u0 + u1) / 2, (v0 + v1) / 2, -1]) + ',$,$)') + ')');
        const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(u1 - u0) + ',' + R(v1 - v0) + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('rcopen' + el.id + ':' + i)) + ",$,'Opening',$,$," + olp + ',' + shape([extrude(rect, c + 2)]) + ',$,.OPENING.)');
        voidsRc.push([hid, op, 'rcopen' + el.id + ':' + i]);
      });
      const markOf = new Map((schedule?.byElement?.get(el.id) || []).map((m) => [m.group, m.mark]));
      const barIds = [];
      it.res.groups.forEach((g, gi) => g.polys.forEach((pts, pi) => barIds.push(writeBar(g, pts, st, 'rcbar' + el.id + ':' + gi + ':' + pi, markOf.get(g) || '', g.role))));
      // MW.1506: a corbel is its own element (IfcBuildingElementProxy, object type CORBEL) aggregated with its column, its pad a second solid
      const corbels = new Map();
      for (const q of el.kind === 'column' ? B.solids || [] : []) { if (!corbels.has(q.id)) corbels.set(q.id, []); corbels.get(q.id).push(q); }
      for (const [cid, parts] of corbels) {
        const n = parts[0].u, side = parts[0].w;
        const clp = place(st, [parts[0].o[0], parts[0].o[1], 0], [-side[0], -side[1], 0], n);
        const solids = parts.map((q) => {
          const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.add('IFCPOLYLINE((' + [...q.pts, q.pts[0]].map(([x, z]) => w.add('IFCCARTESIANPOINT((' + R(x) + ',' + R(z - st.lv.z) + '))')).join(',') + '))') + ')');
          return extrude(prof, q.width, -q.width / 2);
        });
        const name = (state.corbels || []).find((r) => r.id === cid)?.name || 'Corbel';
        const pid = w.add('IFCBUILDINGELEMENTPROXY(' + S(seed('rccorbel' + el.id + ':' + cid)) + ',$,' + S(name) + ',$,' + S('CORBEL') + ',' + clp + ',' + shape(solids) + ',$,.USERDEFINED.)');
        if (!materials.has(mat)) materials.set(mat, []);
        materials.get(mat).push(pid);
        barIds.push(pid);
      }
      if (barIds.length) w.add('IFCRELAGGREGATES(' + S(seed('rel-rc' + el.id)) + ',$,$,$,' + hid + ',(' + barIds.join(',') + '))');
    }
    const looseMarks = new Map((schedule?.byElement?.get('loose') || []).map((m) => [m.group, m.mark]));
    for (const g of rcb.loose) g.polys.forEach((pts, i) => {
      const st = storeyFor(Math.min(...pts.map((p) => p[2])));
      st.contents.push(writeBar(g, pts, st, 'loose' + g.ids[i], looseMarks.get(g) || g.mark || '', g.hostName || 'loose'));
    });
    // MW.1513: bars placed by hand. Each carries the DetailCraft property set (the first one the whole record, so our own export reads back
    // as placed bars); a set's bars are one IfcGroup.
    const handMarks = new Map((schedule?.byElement?.get('placed') || []).map((m) => [m.group, m.mark]));
    const handSets = new Map(), handSeen = new Map();   // MW.1514: a lapped record is several groups (its pieces): one record, one IfcGroup
    for (const g of rcb.hand || []) {
      const rec = state.rc.placed.find((x) => x.id === g.recId), barIds = handSets.get(g.recId)?.barIds || [];
      g.polys.forEach((pts) => {
        const i = handSeen.get(g.recId) || 0;
        handSeen.set(g.recId, i + 1);
        const st = storeyFor(Math.min(...pts.map((p) => p[2])));
        const id = writeBar(g, pts, st, 'hand' + g.recId + ':' + i, handMarks.get(g) || g.mark || '', 'placed');
        st.contents.push(id);
        barIds.push(id);
        for (const f of g.fits || []) writeFit(g, f, pts, st, id, 'fit' + g.recId + ':' + i + ':' + f.end);   // MW.1656
        const { id: _i, ...def } = rec;
        psets.push([id, [['Definition', 'IFCTEXT', JSON.stringify(i ? { format: 'detailcraft-hand', version: 1, of: g.recId } : { format: 'detailcraft-hand', version: 1, of: g.recId, record: def })]]]);
      });
      if (g.set && barIds.length) handSets.set(g.recId, { barIds, mark: (handMarks.get(g) || g.recId).replace(g.part ? /[a-z]+$/ : /$^/, '') });
    }
    for (const [recId, h] of handSets) {
      const gid = w.add('IFCGROUP(' + S(seed('handset' + recId)) + ',$,' + S(h.mark + ' set') + ',$,$)');
      w.add('IFCRELASSIGNSTOGROUP(' + S(seed('handsetrel' + recId)) + ',$,$,$,(' + h.barIds.join(',') + '),$,' + gid + ')');
    }
    for (const [el, op, k] of voidsRc) w.add('IFCRELVOIDSELEMENT(' + S(seed('void' + k)) + ',$,$,$,' + el + ',' + op + ')');
  }

  // grids
  if (state.grids.x.length && state.grids.y.length) {
    const xs = state.grids.x.map((g) => g.at), ys = state.grids.y.map((g) => g.at);
    const pad = 1500, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    const axis = (tag, a, b) => w.add('IFCGRIDAXIS(' + S(tag) + ',' + w.add('IFCPOLYLINE((' + w.pt(a) + ',' + w.pt(b) + '))') + ',.T.)');
    const U = state.grids.x.map((g) => axis(g.label, [g.at, y0], [g.at, y1]));
    const V = state.grids.y.map((g) => axis(g.label, [x0, g.at], [x1, g.at]));
    const st = storeys[0];
    const glp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
    const gid = w.add('IFCGRID(' + S(seed('grid')) + ",$,'Grid',$,$," + glp + ',$,(' + U.join(',') + '),(' + V.join(',') + '),$,.RECTANGULAR.)');
    st.contents.push(gid);
  }

  for (const s of storeys) if (s.contents.length) w.add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + S(seed('contain' + s.lv.name)) + ',$,$,$,(' + s.contents.join(',') + '),' + s.id + ')');
  for (const [mat, els] of materials) {
    const m = w.add('IFCMATERIAL(' + S(mat) + ',$,$)');
    w.add('IFCRELASSOCIATESMATERIAL(' + S(seed('mat' + mat)) + ',$,$,$,(' + els.join(',') + '),' + m + ')');
  }
  psets.forEach(([el, props], i) => {
    const ps = props.map(([n, t, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + t + '(' + (t === 'IFCINTEGER' ? String(Math.round(v)) : typeof v === 'number' ? R(v) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed('pset' + i)) + ",$,'DetailCraft',$,(" + ps.join(',') + '))');
    w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed('rdp' + i)) + ',$,$,$,(' + el + '),' + set + ')');
  });
  for (const [el, key, props] of asmPsets) {   // FX.1152: after the others, so no existing id moves
    const ps = props.map(([n, t, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + t + '(' + (typeof v === 'number' ? R(v) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed('apset' + key)) + ",$,'DetailCraft',$,(" + ps.join(',') + '))');
    w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed('ardp' + key)) + ',$,$,$,(' + el + '),' + set + ')');
  }

  const stamp = localStamp(now);
  const header = [
    'ISO-10303-21;', 'HEADER;',
    "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
    'FILE_NAME(' + S(name + '.ifc') + ',' + S(stamp) + ",(''),(''),'DetailCraft','DetailCraft lab build','');",
    "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  ];
  return [...header, ...w.lines, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
}
