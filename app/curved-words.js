/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — English fallbacks for keys lang/en.json does not hold yet */
/**
 * curved-words.js — MW.1645: the English words for placed bars that curve or leave one plane. A key that lang/en.json holds is read
 * from there (tr); until the translation run adds these, the English below is shown. tw(key, vars) is used like t().
 * Translator notes: each line says where the words show.
 */
import { t as tr, fill } from './i18n.js';

export const CURVED_WORDS = {
  'rc.hand.f.points3': 'Points x, y, z, radius (mm)',   // label of a text box in Properties, one point per line
  'rc.hand.k.typed': 'Or type the points: x, y, z, radius on each line (mm). The radius is to the centre line and may be left out; @ counts from the point before.',   // label of a text box in the Place bar card
  'rc.hand.err.radius': 'The radius at point {n} must be at least {min} mm.',   // refusal
  'rc.hand.err.half': 'The bar turns through a half circle or more at point {n}. Give the bend two corners instead.',   // refusal
  'rc.hand.tight': 'A corner radius is tighter than the least bend for this size ({min} mm to the centre line).',   // note in Properties
  'rc.hand.vertex': 'Point {n} at {at}',   // status line while a corner of a bar is dragged
  'rc.set.laparc': 'Laps on curves from radius (bar diameters)',   // label of a number box in the concrete settings
  'rc.role.radius': 'radius {r} mm',   // added to the "used for" column of the bar schedule
  'rc.role.space': 'not in one plane',   // added to the "used for" column of the bar schedule
  'rc.sheet.arc': 'Curves of {d} bar diameters radius or more may take a lap; the lap length is that of a straight bar.',   // note on a drawing sheet of a curved bar
  'rc.sheet.space': 'Not in one plane',   // on a drawing sheet, beside a bar that is not flat
  'rc.sheet.view.first': 'Plane of the first legs, {scale}',   // heading of a view on a drawing sheet
  'rc.sheet.view.square': 'View square to it, {scale}',   // heading of a view on a drawing sheet
  // MW.1656: hooks, end fittings, cranks, Flip and Split a set
  'rc.sheet.hook.start': 'Start hook {a}°, tail {tail}',   // beside a bar on a drawing sheet; "?" = the tail is not typed
  'rc.sheet.hook.end': 'End hook {a}°, tail {tail}',   // same, the other end of the bar
  'rc.sheet.crank': 'Crank {offset} over {length} at {at}',   // beside a bar on a drawing sheet: sideways shift, length, distance from the start (mm)
  'rc.sheet.fit': 'Fitting',   // first column of a row in the bending schedule sheet
  'rc.fit.used': 'end fitting',   // "used for" column of the bar schedule
  'rc.fit.kind.threaded': 'Threaded end',   // kind of end fitting
  'rc.fit.kind.coupler': 'Coupler',   // kind of end fitting: a sleeve joining two bars
  'rc.fit.kind.headed': 'Headed end',   // kind of end fitting: a plate on the bar's end
  'rc.fit.size.threaded': '{length} mm thread',   // typed size
  'rc.fit.size.coupler': '{length} long, {dia} dia',   // typed sizes, mm
  'rc.fit.size.headed': '{side} square × {thick}',   // typed sizes of the plate, mm
  'rc.hand.end.title': 'Ends',   // heading in the bar's Properties
  'rc.hand.end.start': 'Start',   // label: the bar's first end
  'rc.hand.end.end': 'End',   // label: the bar's last end
  'rc.hand.end.kind.plain': 'Plain',   // choice: nothing at this end
  'rc.hand.end.kind.hook': 'Hook',   // choice
  'rc.hand.end.kind.threaded': 'Threaded',   // choice
  'rc.hand.end.kind.coupler': 'Coupler',   // choice
  'rc.hand.end.kind.headed': 'Headed',   // choice
  'rc.hand.end.angle': 'Hook angle',   // label
  'rc.hand.end.tail': 'Tail (mm)',   // label of a number box; blank = taken from the size table
  'rc.hand.end.length': 'Length (mm)',   // label: fitting length
  'rc.hand.end.dia': 'Outer diameter (mm)',   // label: coupler sleeve
  'rc.hand.end.side': 'Plate side (mm)',   // label: square plate of a headed end
  'rc.hand.end.thick': 'Plate thickness (mm)',   // label
  'rc.hand.end.allow': 'Cut length allowance (mm)',   // label: added to (or with a minus taken off) the cut length
  'rc.hand.end.fromtable': 'Tail from the size table: {tail} mm.',   // note
  'rc.hand.end.notable': 'The table has no tail for this code and angle: type it. Until then the bend is drawn without a tail and the cut length does not include one.',   // warning
  'rc.hand.end.adds': 'This end adds {mm} mm to the cut length.',   // note
  'rc.hand.end.nosize': 'Type its sizes: none are built in. Until then it is drawn from the bar diameter and the schedule shows "?".',   // note
  'rc.hand.crank.title': 'Cranks',   // heading: a crank is a sideways joggle of a bar
  'rc.hand.crank.n': 'Crank {n}',   // sub-heading
  'rc.hand.crank.add': 'Add a crank',   // button
  'rc.hand.crank.remove': 'Remove crank',   // button
  'rc.hand.crank.at': 'At, from the start (mm)',   // label
  'rc.hand.crank.offset': 'Offset (mm)',   // label: how far the bar shifts sideways
  'rc.hand.crank.length': 'Length (mm)',   // label: how far along the bar the shift takes
  'rc.hand.crank.way': 'Shifts',   // label of a choice
  'rc.hand.crank.way.a': 'To one side, in the bar’s plane',   // choice
  'rc.hand.crank.way.b': 'To the other side, in the bar’s plane',   // choice
  'rc.hand.crank.way.up': 'Square to the plane, one way',   // choice
  'rc.hand.crank.way.down': 'Square to the plane, the other way',   // choice
  'rc.hand.crank.steep': 'Allow steeper than 1 in 6',   // tick box
  'rc.hand.crank.lap': 'At a lap: only the piece before it joggles',   // tick box on a crank
  'rc.hand.err.crank': 'A crank needs a place, an offset and a length, in millimetres.',   // refusal
  'rc.hand.err.crank-many': 'A bar takes at most {max} cranks.',   // refusal
  'rc.hand.err.crank-steep': 'Crank {n} is steeper than 1 in 6: make it at least {least} mm long, or tick “Allow steeper than 1 in 6”.',   // refusal
  'rc.hand.err.crank-short': 'Crank {n} is too short for its two bends.',   // refusal
  'rc.hand.err.crank-room': 'Crank {n} does not fit: its bends must be clear of the other bends and of the bar’s ends.',   // refusal
  'rc.hand.err.crank-over': 'Crank {n} overlaps the one before it.',   // refusal
  'rc.hand.err.hook-angle': 'A hook is 90, 135 or 180 degrees.',   // refusal
  'rc.hand.err.tail': 'A hook tail is 0 to 5000 mm.',   // refusal
  'rc.hand.err.fit-size': 'A fitting size is 1 to 5000 mm.',   // refusal
  'rc.hand.err.allow': 'An allowance is -2000 to 2000 mm.',   // refusal
  'rc.hand.err.end-tie': 'A closed tie already has its hooks: it takes no end fitting and no crank.',   // refusal
  'rc.hand.err.split-single': 'Only a set can be split.',   // refusal
  'rc.hand.err.split-at': 'Choose a bar from 2 to {n} to start the second set.',   // refusal
  'rc.hand.flip': 'Flip',   // button: change the bar's start and end round
  'rc.hand.flipside': 'Flip side',   // button: turn a bent bar to the other side of its line
  'rc.hand.flip.note': 'Flip changes which end is the start, so the hooks and fittings change ends. The bar, its cranks and laps stay where they are.',   // note under the buttons
  'rc.hand.split.title': 'Split a set',   // heading
  'rc.hand.split.bar': 'Second set starts at bar',   // label of a number box
  'rc.hand.split.place': 'or at a place along the path (mm)',   // label of a number box
  'rc.hand.split.do': 'Split a set',   // button
  'rc.hand.split.done': 'Split into two sets of {a} and {b} bars.',   // status line
  'rc.hand.undo.flip': 'Flip bar',   // name of an undo step
  'rc.hand.undo.flipside': 'Flip side',   // name of an undo step
  'rc.hand.undo.split': 'Split a set',   // name of an undo step
  'rc.rule.at': 'Places kept from the split',   // choice in "set out by": each bar stays where the split left it
};

export function tw(key, vars = {}) {
  const s = tr(key, vars);
  return s === key && CURVED_WORDS[key] !== undefined ? fill(CURVED_WORDS[key], vars) : s;
}
