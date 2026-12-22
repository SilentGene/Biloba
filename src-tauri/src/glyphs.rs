// Glyph outlines from the fonts installed on this computer, for characters that a PDF's own fonts
// lack (Chinese, Japanese, Korean …): the PDF export draws them as vector shapes, so Biloba need
// not ship large fonts. The page only names characters; it cannot choose files.
use ttf_parser::{Face, OutlineBuilder, Tag};
use fontdb::{Database, Family, Query, Style, Weight, ID};
use serde::Serialize;
use std::collections::BTreeSet;
use std::fmt::Write;

// Fonts tried first, so that Chinese text looks as it does on the canvas; then every other font.
#[cfg(target_os = "windows")]
const PREFERRED: &[&str] = &["Microsoft YaHei", "Microsoft JhengHei", "Yu Gothic", "Malgun Gothic", "SimHei", "SimSun", "Segoe UI Symbol"];
#[cfg(target_os = "macos")]
const PREFERRED: &[&str] = &["PingFang SC", "Hiragino Sans GB", "Heiti SC", "STHeiti", "Hiragino Sans", "Apple SD Gothic Neo"];
#[cfg(not(any(target_os = "windows", target_os = "macos")))]
const PREFERRED: &[&str] = &[
  "Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", "Source Han Sans CN", "WenQuanYi Micro Hei", "WenQuanYi Zen Hei",
  "Droid Sans Fallback",
];

#[derive(Serialize)]
pub struct GlyphOutline {
  character: char,
  /// SVG path data in font units, y upwards.
  path: String,
  advance: u16,
  units_per_em: u16,
  /// Whether the font itself is bold (asked for bold, a font without a bold face gives false).
  bold: bool,
}

#[derive(Default)]
struct PathData(String);

impl OutlineBuilder for PathData {
  fn move_to(&mut self, x: f32, y: f32) {
    let _ = write!(self.0, "M{x} {y}");
  }
  fn line_to(&mut self, x: f32, y: f32) {
    let _ = write!(self.0, "L{x} {y}");
  }
  fn quad_to(&mut self, x1: f32, y1: f32, x: f32, y: f32) {
    let _ = write!(self.0, "Q{x1} {y1} {x} {y}");
  }
  fn curve_to(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, x: f32, y: f32) {
    let _ = write!(self.0, "C{x1} {y1} {x2} {y2} {x} {y}");
  }
  fn close(&mut self) {
    self.0.push('Z');
  }
}

fn outline(face: &Face, character: char, bold: bool) -> Option<GlyphOutline> {
  let glyph = face.glyph_index(character).filter(|glyph| glyph.0 != 0)?;
  let advance = face.glyph_hor_advance(glyph)?;
  let mut path = PathData::default();
  // A font may know a character without having a shape for it (color or bitmap glyphs).
  if face.outline_glyph(glyph, &mut path).is_none() && !character.is_whitespace() {
    return None;
  }
  Some(GlyphOutline { character, path: path.0, advance, units_per_em: face.units_per_em(), bold })
}

// Takes the characters this font can draw out of `missing`.
fn take_outlines(fonts: &Database, id: ID, bold: bool, missing: &mut BTreeSet<char>, found: &mut Vec<GlyphOutline>) {
  let is_bold = bold && fonts.face(id).is_some_and(|info| info.weight >= Weight::SEMIBOLD);
  fonts.with_face_data(id, |data, index| {
    let Ok(mut face) = Face::parse(data, index) else { return };
    let varied = face.set_variation(Tag::from_bytes(b"wght"), if bold { 700.0 } else { 400.0 }).is_some();
    missing.retain(|character| match outline(&face, *character, is_bold || (bold && varied)) {
      Some(glyph) => {
        found.push(glyph);
        false
      }
      None => true,
    });
  });
}

fn find_outlines(characters: &str, bold: bool) -> Vec<GlyphOutline> {
  let mut missing: BTreeSet<char> = characters.chars().collect();
  let mut found = Vec::new();
  if missing.is_empty() {
    return found;
  }
  let mut fonts = Database::new();
  fonts.load_system_fonts();
  let weight = if bold { Weight::BOLD } else { Weight::NORMAL };
  let mut tried = Vec::new();
  for name in PREFERRED {
    if missing.is_empty() {
      break;
    }
    if let Some(id) = fonts.query(&Query { families: &[Family::Name(name)], weight, ..Query::default() }) {
      take_outlines(&fonts, id, bold, &mut missing, &mut found);
      tried.push(id);
    }
  }
  if !missing.is_empty() {
    // LastResort (macOS) draws a box for every character there is.
    let mut others: Vec<_> = fonts
      .faces()
      .filter(|face| face.style == Style::Normal && !tried.contains(&face.id) && !face.post_script_name.contains("LastResort"))
      .collect();
    others.sort_by_key(|face| (face.weight.0.abs_diff(weight.0), face.post_script_name.clone()));
    for face in others {
      if missing.is_empty() {
        break;
      }
      take_outlines(&fonts, face.id, bold, &mut missing, &mut found);
    }
  }
  found
}

/// The outlines of the given characters; those that no installed font has are left out.
#[tauri::command(async)]
pub fn glyph_outlines(characters: String, bold: bool) -> Vec<GlyphOutline> {
  find_outlines(&characters, bold)
}

#[cfg(test)]
mod tests {
  use super::*;

  // Which fonts are installed differs between computers (a build server may have none), so this
  // checks what is found, not that something is.
  #[test]
  fn outlines_are_found_once_per_character() {
    let found = find_outlines("AA中中한", false);
    let characters: BTreeSet<char> = found.iter().map(|glyph| glyph.character).collect();
    assert_eq!(characters.len(), found.len());
    for glyph in &found {
      assert!(glyph.path.starts_with('M') && glyph.path.ends_with('Z'), "{}", glyph.character);
      assert!(glyph.advance > 0 && glyph.units_per_em > 0 && !glyph.bold);
    }
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    assert!(characters.contains(&'中'));
  }

  #[test]
  fn characters_without_a_font_are_left_out() {
    assert!(find_outlines("\u{10fffd}", false).is_empty());
    assert!(find_outlines("", true).is_empty());
  }
}
