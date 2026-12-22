# Driftboard file format (import/backup JSON)

A backup or import file looks like this:

```json
{ "driftboard": 3,
  "folders": [ { "id": "f1", "name": "Client work", "parent": null },
               { "id": "f2", "name": "2026", "parent": "f1" } ],
  "files": [ ... ] }
```

Import merges folders by `id` (an existing id is kept as is). A file whose `folder` isn't found goes to the top level. Version 2 files (no `folders`) still import.

## File records

| kind | holds | notes |
|---|---|---|
| `jam` | `items: [...]` | whiteboard |
| `design` | `items: [...]` | frames/artboards plus layers |
| `present` | `slides: [{id, items, bg, notes, trans}]`, `cur: 0` | every slide is 1920×1080. `trans` is one of fade, slide, zoom or rise |

Every file has `id`, `kind`, `name`, `folder` (a folder id or null), `updated` (ms epoch) and `view` (null means fit to the content when opened).

## Items

The canvas uses world units. y increases downward. List order is stacking order, back to front (frames and sections always draw first).

All items have `id` and `type`. Most also have `x, y, w, h` and `op` (opacity 0 to 1).

- **frame**: `name`, `fill`, `stroke`, `sw`, `r` (corner radius).
  - In a **jam** file a frame is a **Section**: a coloured, named area. Good section fills are `#FFF3C4 #FFE4D1 #FFE0EA #DFF3DA #DCEBFF #ECE3FF #EFEDE8 #FFFFFF`, though any hex works.
  - Children are found by **containment**: anything fully inside the frame's bounds belongs to it and moves with it.
  - Auto-layout frames (design) also have `layout: {dir:'h'|'v', gap, pad, align:'start'|'center'|'end', justify:'start'|'center'|'end'|'between', wrap, rgap, hug, fill}` and an ordered `kids: [ids]`. `justify` spreads items along the row/column (`between` = auto gap). `pad` is a number (all sides) or `[top, right, bottom, left]` (1.13). `wrap:true` (horizontal only) breaks onto new rows; `rgap` is the gap between rows (default `gap`). `hug`/`fill` are the older all-axes switches; 1.12 uses per-item sizing instead.
  - Resizing (1.12): any item may have `sizeW`, `sizeH`: `'fixed'` (default), `'hug'` (auto-layout frames and instances: fit the contents) or `'fill'` (inside an auto-layout frame: take the free space). `abs:true` on a child of an auto-layout frame keeps it out of the flow.
  - Constraints (1.12): a layer inside a frame without auto layout may have `con: {h:'left'|'right'|'leftright'|'center'|'scale', v:'top'|'bottom'|'topbottom'|'center'|'scale'}` (default left/top). When the frame is resized (or an instance is drawn at another size than its main), the layer follows these rules, like Figma.
  - Components: the main frame has `component: true`. An instance is `{type:'frame', instanceOf: mainId, x,y,w,h}`, and it draws the main's children, fitted to its size by the main's auto layout or by the children's constraints.
  - Instance changes (1.12): `ov: {<main layer id>: {text, ink, fill, stroke, src, hidden, fs, …}}` overrides properties of the main's layers in this instance only. A text override may carry `h` (1.13) to keep that height instead of re-measuring the text. Look properties set on the instance itself (`fill, stroke, sw, r, radii, op, shadow, blur, strokeAlign, dash, clip, blend`) override the main's; unset ones follow the main.
  - Variants (1.12): components that are variants of one another share `set: <id>`; each has `vname` (e.g. "Hover"). Swapping an instance to another component keeps overrides whose layers match by type, name and order.
- **Styles** (1.12): a design or deck file may have `styles: {colors: [{id, name, value}], texts: [{id, name, font, weight, fs, lh, lhp, ls, italic, case}]}`. Items link to them with `fillStyle`, `strokeStyle`, `inkStyle` (colour style ids) and `textStyle`, and also keep the resolved values, so a reader that ignores styles draws them correctly.
- **Look** (1.12): colours may be `#rrggbbaa` (alpha). `fill` may be a gradient `{type:'linear', angle, stops:[{at:0..1, color}]}` or `{type:'radial', cx, cy, r, stops}`. `shadow` is a list of `{x, y, blur, color, inner?}` (`inner:true` = inner shadow). `blur` (layer blur, px), `blend` (CSS mix-blend-mode), `radii: [tl, tr, br, bl]`, `strokeAlign: 'inside'|'outside'`, `dash: true | [dash, gap…]`.
- **Pages** (1.13): a design file may have `pages: [{id, name, items?, view?}]` and `page` (index of the open page). The open page's layers are the file's `items`; every other page keeps its layers in its own `items`. An instance may use a main component that is on another page of the same file.
- **Prototyping** (1.19, design files): any layer may have `proto: [{on, do, to, url, tr, dir, dur, wait}]`, its interactions. `on` is `'click'` (default), `'hover'` (while hovering: an overlay or variant change undoes itself when the pointer leaves), `'enter'` (mouse enter) or `'delay'` (after `wait` ms, default 800, counted from when its frame is shown). `do` is `'go'` (navigate to the top-level frame `to`, default), `'overlay'` (show frame `to` centred on top; clicking outside closes it), `'swap'` (replace the top overlay with `to`), `'scroll'` (scroll the screen until layer `to` shows), `'back'`, `'close'` (close the top overlay) or `'url'` (open `url`). `tr` is the animation: `'instant'` (default), `'dissolve'`, `'smart'` (smart animate: layers with the same name and kind move, resize and fade from the old frame to the new one), `'move'` (move in), `'moveout'`, `'push'`, `'slide'` (slide in) or `'slideout'`, with `dir` `'left'|'right'|'up'|'down'` (the way it moves, default left) and `dur` ms (default 300). Back and close play the animation in reverse. A click goes to the topmost layer under the pointer, then to the frames around it, smallest first, until one has a matching interaction. An instance with no interactions uses its main component's. A top-level frame with `start: 'Flow 1'` is a flow's starting point.
  - Figma's own records also play as they are: `proto: [{trigger:{type, timeout}, actions:[…]}]` (ON_CLICK, ON_HOVER, MOUSE_ENTER, AFTER_TIMEOUT…; NODE with NAVIGATE, OVERLAY, SWAP, SCROLL_TO or CHANGE_TO (variant swap), BACK, CLOSE, URL, SET_VARIABLE and CONDITIONAL with Figma expressions), and a file or page may have `flows: [{name, start}]`. A Figma `destinationId` may be a raw node id (`'38:49'`): it is read with the linking layer's `fg<hash>_` prefix. Editing such an interaction in the app rewrites it in the format above. Variables start empty (`''`, `0`, `false`) and reset on Restart.
  - Scrolling (1.19): a frame may have `scroll: 'v'|'h'|'both'`. In Play, its layers that spill past its edges scroll inside it (its own fill stays put). A top-level frame may also have `vp: [w, h]`, the screen it is shown in (for a tall frame that scrolls inside a phone-sized screen). A layer inside a scrolling frame with `pin: true` stays in place while the rest scrolls.
- **Guides** (1.12): a design file or slide may have `guides: [{x} | {y}]` (ruler guides, world units).
- **sticky**: `fill`, `text`, `fs`, `bold`, `ink`.
- **rect | ellipse | diamond**: `fill` (or `'none'`), `stroke` (or `'none'`), `sw`, `r` (rect only), `text`, `fs`, `bold`, `italic`, `ink`, `align` (left/center/right), `valign` (top/middle/bottom), `font` ('' | 'serif' | 'mono').
  - Text area (1.9.2): rect = the box minus 10px padding; ellipse = the inscribed rectangle (w/√2 × h/√2, centred, no padding); diamond = the centred w/2 × h/2 rectangle. This matches Figma/FigJam line breaks.
- **text**: `text` (plain, `\n` for line breaks), `fs`, `bold`, `italic`, `ink`, `align`, `font`, `w`. `h` is recomputed from the content.
- **image**: `src` (a data: URL, ideally ≤2000px), `fit:'cover'` to crop instead of stretch, `r`.
- **video** (1.15): `src` (`"assets/<sha1>.<ext>"` with ext mp4, m4v, webm, mov, ogv or mkv, or an `https:` URL), `poster` (an image src: the still shown far zoomed out, on Home cards and in exports), `vw, vh` (the video's own pixel size), `dur` (seconds), `fit` (`'cover'` crop to box, `'fill'` stretch, default fit inside), `loop`, `muted`, `autoplay` (starts by itself when its slide is shown in Present). Also `stroke`, `sw`, `strokeAlign`. It plays right on the board; MP4 (H.264) and WebM play everywhere.
- **pen**: `x, y`, `pts: [x0,y0,x1,y1,…]` relative to x,y, `stroke`, `sw`.
- **connector**: `from` and `to`, each either `{id}` (attached to an item) or `{x,y}`. Also `stroke`, `sw`, `dash`, `text` (a label), `route` (`straight` default, `elbow`, `curved`), `startHead` and `endHead` (`none`, `arrow`, `triangle`, `circle`, `diamond`, `bar`; default start none, end arrow). The old `head:false` still means no end arrowhead.
- **More shapes** (same fields as rect: fill, stroke, sw, text, fs, ink, align, valign…): `triangle`, `triangleDown`, `star` (`points` default 5, `inner` radius ratio default 0.45), `polygon` (`sides` default 6), `hexagon`, `parallelogram` (`skew` as a fraction of w, default 0.2), `trapezoid`, `arrowRight`, `arrowLeft`, `chevron`, `plus`, and FigJam's diagram shapes (1.11): `cylinder` (database), `queue`, `file`, `folder`, `document`, `documents`, `process` (predefined process), `storage` (internal storage), `manualInput`, `shield`, `speech` (speech bubble), `junction` (summing junction), `or`.
- **vector** (1.11): editable points (1.12): `subs: [{nodes: [{x, y, ix?, iy?, ox?, oy?}], closed}]` in the path coordinate space; `ix/iy` and `ox/oy` are the in/out Bézier handles (absent = sharp corner). When present, `paths` is regenerated from `subs`. Drawn with the Pen tool or made by "Edit points" on a vector or shape.
- **vector** (1.11): a custom shape (Figma vector, pen stroke, boolean shape, star, polygon or line) drawn from SVG path data. `x, y, w, h` is the box; `vw, vh` (and optional `vx, vy`) is the path coordinate box that is stretched onto it. `paths: [{d, rule}]` are filled with `fill` (colour or gradient); `outline: [{d, rule}]` is the stroke already outlined as a shape and is filled with `stroke` (`sw` is informational). Without `outline`, a `stroke` with `sw` is drawn along `paths`. `rule: 'evenodd'` (default nonzero). Rotation, flips, opacity, blend, shadow, blur and masks work as on other items. Stroke-only vectors can be erased with the eraser.
- **table**: `rows`, `cols`, `colW: [px…]` (default 140), `rowH: [px…]` (default 44), `cells: [[{text, runs, fill, bold, align, ink, fs}…]…]` (row-major), `header` (row 0 is bold unless `false`), `fs` (default 14), `ink`, `fill`, `stroke`, `r`. `w`/`h` are computed from colW/rowH.
- **emoji** (stamp): `emoji` (any emoji string), `x, y`, `size` (px, default 64; w = h = size).
- **code**: `text`, `lang` (label shown at top), `x, y, w, h` (default 480×200), `fs`, `fill` (default dark).
- **link**: `url` (http/https/mailto), `title` (blank = the site name), `image` (optional data: URL thumbnail), `x, y, w, h` (default 340×92).
- **pen** variants: `hl:true` = highlighter (translucent, wide `sw` ≈ 22), `washi:true` = washi tape (straight strip, `sw` ≈ 30, `pts` with 2 points).

## Fields any item can have

- `op`: opacity 0–1.
- `rot`: rotation in degrees, clockwise, around the item's centre.
- `dash`: `true` (auto dash from `sw`) or an array like `[8,4]`. `sw` is stroke width.
- `fill` can be a gradient instead of a hex: `{type:'linear', angle, stops:[{at:0,color:'#…'},{at:1,color:'#…'}]}` or `{type:'radial', cx, cy, r, stops:[…]}` (cx/cy/r are 0–1 fractions of the box, default 0.5).
- `shadow`: `[{x, y, blur, color}]` (one object is also accepted; color can be rgba()). Spread isn't supported. `blur`: layer blur radius in px.
- `runs`: rich text on text, sticky, shapes and table cells: `[{text, bold, italic, underline, strike, ink, fs, font, link}]`. Their joined text should equal `text` (if `text` is missing it's filled from the runs). Editing the text in the app turns it back into plain text.
- `g`: a group id. Items sharing the same `g` select and move together. There is no group item.
- `locked: true`: can't be selected or moved until unlocked.
- `hidden: true` (1.9): not drawn or exported, and skipped by marquee and Select all. Right-click the canvas → Show hidden items brings them back.

## Fonts (1.7)

- `font`: any font family name, e.g. `"Inter"`, `"Caveat"`, `"Roboto Mono"` (or the presets `''` sans, `'serif'`, `'mono'`). Fonts installed on the computer are used directly; other families are loaded from Google Fonts when online (most Figma fonts are there), otherwise a system sans is used.
- `weight`: 1–1000, any value (e.g. 317 or 417 for variable fonts; 400 regular, 700 bold). `bold:true` still works and means 700.
- `axes` (1.9.1): variable font axes, e.g. `{wdth:66.5, GRAD:-20, opsz:24}` → CSS `font-variation-settings`. Also per run. For Google Fonts the app loads every axis the family has (full ranges, italic too), so any value works.
- `italic:true`.
- Typography (1.7.1) on text, sticky, shapes: `lh` line height in px or `'normal'` (the font's own metrics, like Figma Auto; 1.7.2), or `lhp` (≤4 = multiplier, otherwise percent, e.g. 150); `ls` letter spacing px; `case:'upper'|'lower'|'title'`; `ps` paragraph spacing px (between lines separated by \n, plain text only); `valign:'top'|'middle'|'bottom'` also on plain text; `autosize:'width'` (no wrapping), `'height'` (box grows with text) or `'none'` (fixed box). Plain text is never clipped to its box; `overflow:'hidden'|'visible'` overrides on any item. Fixed-size text (`autosize:'none'` or `'width'`) keeps its h.
- Lists (1.7.3): `lines:[{list:'bullet'|'number', indent:0..n} | null, …]`, one entry per \n-separated line (works with runs). Hanging indent of 1.5em per level; numbers count up within consecutive numbered lines at the same level (nested lines don't reset them; a plain line does).
- Slide backgrounds: `bg` is a solid colour only. For a gradient or image background, put a full-slide (1920×1080) rect/image first in the slide's items.
- These also work per run: `runs:[{text, font, weight, italic, …}]`, and on table cells.

## Layers, clipping and masks (1.6)

- **File level** `zorder:'list'` (design and present files): draw items exactly in list order (back to front). Without it, frames are drawn first. Jam files always draw sections first.
- **Frames** `clip:true`: items linked to the frame with `parent` are clipped to the frame's outline (`r` or `radii`). Nested clipping frames intersect.
- **Any item** `parent:<frameId>`: explicit parent. It overrides containment, so the item moves with the frame even when it sticks out. Dragging an item completely outside its parent unlinks it.
- **Masks**: the mask item has `mask:true` and is not drawn itself. Items with `maskBy:<maskId>` are shown only where the mask is. `maskType`: `'alpha'` (default; image alpha / shape geometry), `'vector'` (same as alpha) or `'luminance'`. A mask item can carry `maskBy` too, and the two masks intersect. Mask items can be rect, ellipse, diamond, frame, any shape, or image (PNG/SVG alpha).
- `blend`: CSS mix-blend-mode name (multiply, screen, overlay, darken, lighten, color-dodge, color-burn, hard-light, soft-light, difference, exclusion, hue, saturation, color, luminosity, plus-lighter).
- `radii:[tl,tr,br,bl]` on rect, frame and image (overrides `r`).
- `strokeAlign:'inside'|'outside'|'center'` on rect, ellipse, frame and image borders.
- **Images**: `shape:'ellipse'`, `crop:{x,y,w,h}` (0–1 fractions of the source; that region fills the box and `fit` is ignored; set in the app with Ctrl/⌘-drag, 1.22), `fit:'cover'|'contain'` (default stretch), and `stroke`/`sw`/`strokeAlign` for a border along the same outline. The original image bytes are always used.
- A frame with an image fill: the frame, then an image item `<frameId>_fill` with `parent:<frameId>`.

## Small extras (1.7.4)

- `flipX:true` / `flipY:true` on any item: mirror around the item's centre (applied after `rot`, like CSS `rotate(r) scaleX(-1)`).
- Jam sections draw their own `stroke`/`sw`/`dash` (and `r`) when set; otherwise the default soft border.
- `nowrap:true` on text and shapes with text: never soft-wrap; box w and alignment are kept and the text overflows visibly (centred text overflows both sides).
- Refitting h on a rotated item (autosize height, web font loaded) keeps its centre fixed.
- Custom font families render with `font-optical-sizing:none` (static default instance, like Figma), except items that have `axes`, which use `font-optical-sizing:auto` (set `opsz` in `axes` to pin it).

## Re-importing

When an imported board has the same `id` as one already in the library, it **replaces** it in the same folder, provided the board hasn't been edited in Driftboard since it was imported (the app stores `importHash`). An edited board is kept and the new version is added as "<name> (re-imported)". Images that nothing uses any more are removed after the import. Import a folder creates folders from the subfolder names only for boards that don't name a valid `folder`, and removes any folder it made that ends up empty. With Import a folder (1.9.1), a replaced board moves to the folder this import puts it in; a single-file import keeps the existing board's folder.

## Images and size

Images are never downscaled. An image item's `src` (and a link's `image`) can be:
- `"assets/<sha1>.<ext>"` (recommended for big boards): a path **relative to the folder holding the .json**. The file holds the original bytes. `<sha1>` is the lowercase hex SHA-1 of those bytes, and `<ext>` is png, jpg, gif, webp, svg, avif or bmp. Other relative paths (e.g. `img/photo one.png`, `../shared/x.png`) also work; the app hashes them and rewrites them to the `assets/<sha1>.<ext>` form.
- a `data:` URL (any image type). It is moved into the image store on import.
- an `https:` URL (loaded live; not stored). Dropping a picture or video out of a web page stores a copy when the site allows it (1.16); otherwise the item keeps the `https:` URL and loads live.

The app stores each image once (de-duplicated by hash) as a Blob in IndexedDB. Far zoomed out it draws a ≤1024px preview; up close, in Present and in exports it uses the original. Images nothing uses are cleaned up at startup.

On the desktop app, **Menu → Library location…** moves the whole library (boards and images) to another folder, e.g. `E:\Driftboard\Library`, and restarts. The old copy is kept until you choose to delete it.

## Importing

**Import a folder…** (Home sidebar) is the way to bring in boards with image files: pick a folder such as `Figma boards`; every .json inside it (any depth) is imported, its `assets/` paths are resolved against that .json's own folder, and subfolders become Driftboard folders (unless a file names its own `folder`). Images that can't be found draw as grey boxes and are counted in the message.

**Open files or backup…** accepts several .json and .zip files at once (imported in order; a bad file is skipped and counted). If you also select the image files, `assets/...` paths are matched by file name. Dragging files onto the window works too.

**Backups**: "Save this file" and "Back up everything" write plain .json when there are no stored images, otherwise a .zip with the .json at the top and an `assets/` folder of original files. That .zip imports directly (stored or deflated zips, zip64 read). The same layout unzipped can be imported with Import a folder. A file whose `id` already exists is imported as a copy named "(imported)".

Colours are `#rrggbb` unless noted.
