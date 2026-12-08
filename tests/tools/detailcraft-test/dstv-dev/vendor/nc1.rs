// Copyright (c) 2026 DraftCraft Engineering Ventures {D.E.V.} and contributors.
// SPDX-License-Identifier: MIT OR Apache-2.0

//! DSTV NC files (`.nc`, `.nc1`): the steel detailing exchange format that carries one plate or one
//! rolled profile (beam, channel, angle, tube, flat) with its holes, contours and markings. Written
//! from the published format description, not from another reader.
//!
//! The reader is tolerant. A file is cut into blocks (`ST`, `BO`, `AK`, `IK`, `SI`, `EN`, and the
//! others the standard names); the blocks SolidCraft models become typed values and every other
//! block is kept as its text, so nothing in a file is lost and nothing unknown stops the read. A
//! number may carry letters after it (the standard uses them for references and flags); the
//! letters stay in [`Nc1Num::suffix`] and the value is read from the digits in front of them.
//!
//! [`write_nc1`] writes a part back in the same layout, so a read part writes and reads again as
//! the same part. The reader and writer only turn text into values and back: no solid is made
//! here.
//!
//! Input is hostile: the size of the text, its line count and every list are capped, and no value
//! read from a file indexes or allocates anything unchecked.

/// A refusal: the reason, as text for the loss report.
pub type Result<T> = std::result::Result<T, String>;

/// The most text one NC1 file may hold.
pub const MAX_NC1_BYTES: usize = 64 * 1024 * 1024;
/// The most lines one NC1 file may hold.
pub const MAX_NC1_LINES: usize = 2_000_000;
/// The most holes, contour points or markings one part may hold, each.
pub const MAX_NC1_ITEMS: usize = 500_000;

/// A number as written in the file: its value and the letters after it, if any.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Nc1Num {
    pub value: f64,
    /// The letters that followed the digits (a reference or a flag), exactly as written.
    pub suffix: String,
}

/// The face of a profile a hole, contour or marking is on: `v` front (web, seen from the front),
/// `u` under (bottom flange), `o` over (top flange), `h` behind (web, seen from behind). Plates use
/// `v` and `h`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Nc1Face {
    Front,
    Under,
    Over,
    Behind,
}

impl Nc1Face {
    fn letter(self) -> char {
        match self {
            Nc1Face::Front => 'v',
            Nc1Face::Under => 'u',
            Nc1Face::Over => 'o',
            Nc1Face::Behind => 'h',
        }
    }
}

/// The header block: what the part is and its section.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Nc1Header {
    pub order: String,
    pub drawing: String,
    pub phase: String,
    pub piece: String,
    pub steel_grade: String,
    pub quantity: Option<Nc1Num>,
    pub profile: String,
    /// The profile code (`I`, `U`, `L`, `B` plate, `RU` round tube, `RO` rectangular tube, `M`,
    /// `SO`, `T`, `C`, ...).
    pub code: String,
    pub length: Option<Nc1Num>,
    pub height: Option<Nc1Num>,
    pub flange_width: Option<Nc1Num>,
    pub flange_thickness: Option<Nc1Num>,
    pub web_thickness: Option<Nc1Num>,
    pub radius: Option<Nc1Num>,
    /// Every field after the radius, in order, as written (weights, painting surface, end cuts).
    pub rest: Vec<String>,
}

/// A hole: where, how big, and the flags the file gave it.
#[derive(Debug, Clone, PartialEq)]
pub struct Nc1Hole {
    pub face: Option<Nc1Face>,
    pub x: Nc1Num,
    pub y: Nc1Num,
    pub diameter: Nc1Num,
    /// Every field after the diameter (depth, slot width and angle, ...), as written.
    pub rest: Vec<Nc1Num>,
}

/// One point of a contour: a corner, with the radius of the arc that leaves it when it has one.
#[derive(Debug, Clone, PartialEq)]
pub struct Nc1Point {
    pub face: Option<Nc1Face>,
    pub x: Nc1Num,
    pub y: Nc1Num,
    /// The arc radius to the next point (0 or absent for a straight segment).
    pub radius: Option<Nc1Num>,
    pub rest: Vec<Nc1Num>,
}

/// A contour: the outline (`AK`) or a cut-out (`IK`), as its points in order.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Nc1Contour {
    pub points: Vec<Nc1Point>,
}

/// A block kept as text (`SI` markings, `PU`/`KO`/`KA`, `SC`, `TO`, `UE`, `PR`, `KL`, `EX` and
/// others).
#[derive(Debug, Clone, PartialEq)]
pub struct Nc1Block {
    pub code: String,
    pub lines: Vec<String>,
}

/// One part, as the file describes it.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Nc1Part {
    pub header: Nc1Header,
    pub holes: Vec<Nc1Hole>,
    /// Outlines (`AK`), each its own block.
    pub outlines: Vec<Nc1Contour>,
    /// Cut-outs (`IK`), each its own block.
    pub cutouts: Vec<Nc1Contour>,
    /// Every other block, in file order.
    pub other: Vec<Nc1Block>,
    /// Things the reader noticed and did not stop for (a line it could not place, a list that hit
    /// its cap).
    pub notes: Vec<String>,
}

// ---------------- reading ----------------

/// Reads a file from bytes: UTF-8 when it is, otherwise one byte per character (the files are
/// old 8-bit text).
pub fn read_nc1_bytes(bytes: &[u8]) -> Result<Nc1Part> {
    if bytes.len() > MAX_NC1_BYTES {
        return Err(format!("NC1: the file is larger than {MAX_NC1_BYTES} bytes"));
    }
    match std::str::from_utf8(bytes) {
        Ok(s) => read_nc1(s),
        Err(_) => read_nc1(&bytes.iter().map(|&b| b as char).collect::<String>()),
    }
}

/// Reads a file from text.
pub fn read_nc1(text: &str) -> Result<Nc1Part> {
    if text.len() > MAX_NC1_BYTES {
        return Err(format!("NC1: the file is larger than {MAX_NC1_BYTES} bytes"));
    }
    let mut part = Nc1Part::default();
    let mut seen_start = false;
    // The block being read: its code and its lines.
    let mut block: Option<(String, Vec<String>)> = None;
    for (n, raw) in text.lines().enumerate() {
        if n >= MAX_NC1_LINES {
            return Err(format!("NC1: the file has more than {MAX_NC1_LINES} lines"));
        }
        let line = raw.trim_end();
        // `**` starts a comment line.
        if line.trim_start().starts_with("**") {
            continue;
        }
        // A blank line is an empty field in the ST block (real files leave the drawing, phase and
        // text fields blank this way); elsewhere it means nothing.
        if line.trim().is_empty() {
            if let Some((code, lines)) = block.as_mut()
                && code == "ST"
            {
                lines.push(String::new());
            }
            continue;
        }
        // A block begins on a line whose first two characters are letters at column 1 (data lines
        // are indented or start with a face letter followed by spaces).
        if let Some(code) = block_code(line) {
            if let Some((c, lines)) = block.take() {
                seen_start |= finish(&mut part, &c, lines);
            }
            if code == "EN" {
                break;
            }
            block = Some((code, Vec::new()));
        } else if let Some((_, lines)) = block.as_mut() {
            lines.push(line.to_string());
        } else {
            part.notes.push(format!("line {} is outside any block and was skipped", n + 1));
        }
    }
    if let Some((c, lines)) = block.take() {
        seen_start |= finish(&mut part, &c, lines);
    }
    if !seen_start {
        return Err("NC1: the file has no ST block, so it is not a DSTV NC file".to_string());
    }
    Ok(part)
}

/// The block code a line opens, if it opens one: two upper-case letters at column 1 followed by the end of the
/// line or a space.
fn block_code(line: &str) -> Option<String> {
    let mut chars = line.chars();
    let a = chars.next()?;
    let b = chars.next()?;
    let rest = chars.next();
    if a.is_ascii_uppercase() && b.is_ascii_uppercase() && rest.is_none_or(|c| c == ' ' || c == '\t') { Some(format!("{a}{b}")) } else { None }
}

/// Files a finished block into the part. True when it was the ST block.
fn finish(part: &mut Nc1Part, code: &str, lines: Vec<String>) -> bool {
    match code {
        "ST" => {
            part.header = header(&lines);
            true
        }
        "BO" => {
            for l in &lines {
                if part.holes.len() >= MAX_NC1_ITEMS {
                    part.notes.push("holes past the limit were skipped".into());
                    break;
                }
                match hole(l) {
                    Some(h) => part.holes.push(h),
                    None => part.notes.push(format!("a BO line could not be read: {l}")),
                }
            }
            false
        }
        "AK" | "IK" => {
            let mut c = Nc1Contour::default();
            for l in &lines {
                if c.points.len() >= MAX_NC1_ITEMS {
                    part.notes.push("contour points past the limit were skipped".into());
                    break;
                }
                match point(l) {
                    Some(p) => c.points.push(p),
                    None => part.notes.push(format!("an {code} line could not be read: {l}")),
                }
            }
            if code == "AK" {
                part.outlines.push(c);
            } else {
                part.cutouts.push(c);
            }
            false
        }
        _ => {
            part.other.push(Nc1Block { code: code.to_string(), lines });
            false
        }
    }
}

/// The ST block: one field per line in the standard's order. A field is the whole line, spaces
/// included (`PL1 1/2`, `10 GA`, a job name), and a blank line is an empty field: every real file
/// we have seen (over 14,000, from several detailing programs) writes it this way. A header of
/// fewer lines than the eight text fields, with several fields to a line, is read the old way,
/// split on white space (a field in single quotes may then hold spaces).
fn header(lines: &[String]) -> Nc1Header {
    let compact = lines.iter().filter(|l| !l.trim().is_empty()).count() < 8 && lines.iter().any(|l| fields(l).len() > 1);
    let fields: Vec<String> =
        if compact { lines.iter().flat_map(|l| fields(l)).collect() } else { lines.iter().map(|l| unquote(l.trim()).to_string()).collect() };
    let s = |i: usize| fields.get(i).cloned().unwrap_or_default();
    let n = |i: usize| fields.get(i).and_then(|f| num(f));
    Nc1Header {
        order: s(0),
        drawing: s(1),
        phase: s(2),
        piece: s(3),
        steel_grade: s(4),
        quantity: n(5),
        profile: s(6),
        code: s(7),
        length: n(8),
        height: n(9),
        flange_width: n(10),
        flange_thickness: n(11),
        web_thickness: n(12),
        radius: n(13),
        rest: fields.iter().skip(14).cloned().collect(),
    }
}

/// A field the whole of which is in single quotes, without them (some programs' output).
fn unquote(s: &str) -> &str {
    s.strip_prefix('\'').and_then(|t| t.strip_suffix('\'')).unwrap_or(s)
}

/// Splits a line on white space; a field in single quotes keeps its spaces and loses the quotes.
fn fields(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut quoted = false;
    let mut any = false;
    for c in line.chars() {
        match c {
            '\'' => {
                quoted = !quoted;
                any = true;
            }
            c if c.is_whitespace() && !quoted => {
                if any {
                    out.push(std::mem::take(&mut cur));
                    any = false;
                }
            }
            c => {
                cur.push(c);
                any = true;
            }
        }
    }
    if any {
        out.push(cur);
    }
    out
}

/// A number with its trailing letters, or None when the field starts with no digits.
fn num(field: &str) -> Option<Nc1Num> {
    let end =
        field.char_indices().find(|&(i, c)| !(c.is_ascii_digit() || c == '.' || (i == 0 && (c == '-' || c == '+')))).map_or(field.len(), |(i, _)| i);
    let (digits, suffix) = field.split_at(end);
    let value: f64 = digits.parse().ok()?;
    value.is_finite().then(|| Nc1Num { value, suffix: suffix.to_string() })
}

fn face(f: &str) -> Option<Nc1Face> {
    match f {
        "v" => Some(Nc1Face::Front),
        "u" => Some(Nc1Face::Under),
        "o" => Some(Nc1Face::Over),
        "h" => Some(Nc1Face::Behind),
        _ => None,
    }
}

/// The face letter in front of a data line, then its numbers. A line may start with the face letter
/// as its own field or stuck to the first number (`v100.0`); the face is None when the line has none.
fn face_and_numbers(line: &str) -> (Option<Nc1Face>, Vec<Nc1Num>) {
    let mut f = fields(line);
    let mut fc = None;
    if let Some(first) = f.first().cloned() {
        if let Some(fa) = face(&first) {
            fc = Some(fa);
            f.remove(0);
        } else if let Some((head, tail)) = first.split_at_checked(1)
            && let Some(fa) = face(head)
            && num(tail).is_some()
        {
            fc = Some(fa);
            f[0] = tail.to_string();
        }
    }
    (fc, f.iter().filter_map(|x| num(x)).collect())
}

fn hole(line: &str) -> Option<Nc1Hole> {
    let (face, mut nums) = face_and_numbers(line);
    if nums.len() < 3 {
        return None;
    }
    let rest = nums.split_off(3);
    let mut it = nums.into_iter();
    Some(Nc1Hole { face, x: it.next()?, y: it.next()?, diameter: it.next()?, rest })
}

fn point(line: &str) -> Option<Nc1Point> {
    let (face, mut nums) = face_and_numbers(line);
    if nums.len() < 2 {
        return None;
    }
    let mut rest = nums.split_off(2);
    let radius = if rest.is_empty() { None } else { Some(rest.remove(0)) };
    let mut it = nums.into_iter();
    Some(Nc1Point { face, x: it.next()?, y: it.next()?, radius, rest })
}

// ---------------- writing ----------------

/// Writes a part as DSTV NC text: the `ST` block with one field to a line, then the holes (`BO`),
/// outlines (`AK`), cut-outs (`IK`) and the blocks the reader kept as text, then `EN`. Reading the
/// result gives the same part (the notes aside).
pub fn write_nc1(part: &Nc1Part) -> String {
    let h = &part.header;
    let mut out = String::from("ST\n");
    let text = |s: &str| format!("  {}\n", clean(s));
    let number = |n: &Option<Nc1Num>| format!("  {}\n", n.as_ref().map_or_else(|| "0.0".to_string(), num_text));
    for s in [&h.order, &h.drawing, &h.phase, &h.piece, &h.steel_grade] {
        out.push_str(&text(s));
    }
    // A count is written as a whole number, as programs write it ("2", not "2.0").
    match &h.quantity {
        Some(q) if q.suffix.is_empty() && q.value.fract() == 0.0 && q.value.abs() < 1e15 => {
            out.push_str(&format!("  {:.0}\n", q.value));
        }
        q => out.push_str(&number(q)),
    }
    out.push_str(&text(&h.profile));
    out.push_str(&text(&h.code));
    for n in [&h.length, &h.height, &h.flange_width, &h.flange_thickness, &h.web_thickness, &h.radius] {
        out.push_str(&number(n));
    }
    for s in &h.rest {
        out.push_str(&text(s));
    }
    if !part.holes.is_empty() {
        out.push_str("BO\n");
        for hole in &part.holes {
            let mut v = vec![hole.x.clone(), hole.y.clone(), hole.diameter.clone()];
            v.extend(hole.rest.iter().cloned());
            out.push_str(&data_line(hole.face, &v));
        }
    }
    for (code, contours) in [("AK", &part.outlines), ("IK", &part.cutouts)] {
        for c in contours {
            out.push_str(code);
            out.push('\n');
            for p in &c.points {
                let mut v = vec![p.x.clone(), p.y.clone()];
                // Fields after the radius only stay in place when the radius is written.
                if p.radius.is_some() || !p.rest.is_empty() {
                    v.push(p.radius.clone().unwrap_or_default());
                    v.extend(p.rest.iter().cloned());
                }
                out.push_str(&data_line(p.face, &v));
            }
        }
    }
    for b in &part.other {
        out.push_str(&b.code);
        out.push('\n');
        for l in &b.lines {
            out.push_str(l);
            out.push('\n');
        }
    }
    out.push_str("EN\n");
    out
}

/// One data line: the face letter (when there is one) and the numbers.
fn data_line(face: Option<Nc1Face>, nums: &[Nc1Num]) -> String {
    let mut s = String::from("  ");
    if let Some(f) = face {
        s.push(f.letter());
        s.push_str("  ");
    }
    s.push_str(&nums.iter().map(num_text).collect::<Vec<_>>().join("  "));
    s.push('\n');
    s
}

/// A number as the file writes it: always with a decimal point, then its suffix.
fn num_text(n: &Nc1Num) -> String {
    let mut s = format!("{}", n.value);
    if !s.contains('.') {
        s.push_str(".0");
    }
    s.push_str(&n.suffix);
    s
}

/// A text field as its own line, as detailing programs write it: spaces kept, an empty field a blank
/// line. Line breaks (which would end the field) become spaces, and the edges are trimmed, since
/// the reader trims them.
fn clean(s: &str) -> String {
    s.chars().map(|c| if c == '\n' || c == '\r' { ' ' } else { c }).collect::<String>().trim().to_string()
}

#[cfg(test)]
#[path = "nc1_tests.rs"]
mod tests;
