
/*! samsung-notes 0.2.0
MIT License

Copyright (c) 2026 Unstuck (https://unstuckfile.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
// Little-endian cursor over a byte array. Every read is bounds-checked so a truncated or
// foreign file fails with a clear error instead of returning garbage.
class FormatError extends Error {
}
class Reader {
    bytes;
    end;
    dv;
    pos = 0;
    constructor(bytes, start = 0, end = bytes.length) {
        this.bytes = bytes;
        this.end = end;
        this.dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        this.pos = start;
    }
    need(n) {
        if (n < 0 || this.pos + n > this.end) {
            throw new FormatError(`read of ${n} bytes at ${this.pos} runs past ${this.end}`);
        }
    }
    get left() {
        return this.end - this.pos;
    }
    skip(n) {
        this.need(n);
        this.pos += n;
    }
    u8() {
        this.need(1);
        return this.dv.getUint8(this.pos++);
    }
    u16() {
        this.need(2);
        const v = this.dv.getUint16(this.pos, true);
        this.pos += 2;
        return v;
    }
    u32() {
        this.need(4);
        const v = this.dv.getUint32(this.pos, true);
        this.pos += 4;
        return v;
    }
    i32() {
        this.need(4);
        const v = this.dv.getInt32(this.pos, true);
        this.pos += 4;
        return v;
    }
    f32() {
        this.need(4);
        const v = this.dv.getFloat32(this.pos, true);
        this.pos += 4;
        return v;
    }
    f64() {
        this.need(8);
        const v = this.dv.getFloat64(this.pos, true);
        this.pos += 8;
        return v;
    }
    /** 64-bit integer as a JS number (timestamps fit comfortably). */
    i64() {
        this.need(8);
        const v = this.dv.getBigInt64(this.pos, true);
        this.pos += 8;
        return Number(v);
    }
    take(n) {
        this.need(n);
        const out = this.bytes.subarray(this.pos, this.pos + n);
        this.pos += n;
        return out;
    }
    /** u8 byte count, then a 0–4 byte little-endian bitfield. */
    bitfield() {
        const n = this.u8();
        if (n > 4)
            throw new FormatError(`bitfield of ${n} bytes`);
        let v = 0;
        for (let i = 0; i < n; i++)
            v |= this.u8() << (8 * i);
        return v >>> 0;
    }
    utf16(chars) {
        const raw = this.take(chars * 2);
        let s = "";
        for (let i = 0; i < chars; i++)
            s += String.fromCharCode(raw[2 * i] | (raw[2 * i + 1] << 8));
        return s;
    }
    /** u16 char count + UTF-16LE. */
    str16() {
        return this.utf16(this.u16());
    }
    /** u32 char count + UTF-16LE; 0xFFFFFFFF means null. */
    str32() {
        const n = this.u32();
        return n === 0xffffffff ? "" : this.utf16(n);
    }
    /** u16 byte count + UTF-8. */
    str8() {
        return new TextDecoder().decode(this.take(this.u16()));
    }
    /** A sub-reader over [pos, pos+n) that also advances this one. */
    sub(n) {
        this.need(n);
        const r = new Reader(this.bytes, this.pos, this.pos + n);
        this.pos += n;
        return r;
    }
}

// Samsung Notes .sdocx reader. Runs entirely in the browser (and in Node for tests).
//
// Format knowledge comes from the MIT-licensed reverse-engineering work in
// squ1dd13/sdocx2pdf, Downhillghost/Dietrich and bxff/samsung-notes-format. This is an
// independent TypeScript implementation; no code from GPL projects is used.
// ---------------------------------------------------------------- container
function parseSdocx(files) {
    const notePath = Object.keys(files).find((p) => p === "note.note" || p.endsWith("/note.note"));
    if (!notePath) {
        throw new FormatError("This archive has no note.note, so it is not a Samsung Notes document.");
    }
    const root = notePath.slice(0, notePath.length - "note.note".length);
    const at = (p) => files[root + p];
    const warnings = [];
    const media = parseMediaInfo(at("media/mediaInfo.dat"), (name) => at("media/" + name), warnings);
    const doc = parseNoteDoc(at("note.note"), warnings);
    const order = parsePageOrder(at("pageIdInfo.dat"));
    const pageIds = order.length
        ? order
        : Object.keys(files)
            .filter((p) => p.startsWith(root) && p.endsWith(".page"))
            .map((p) => p.slice(root.length, -5))
            .sort();
    const pages = [];
    for (const id of pageIds) {
        const bytes = at(id + ".page");
        if (!bytes) {
            warnings.push(`Page ${id} is listed but missing from the archive.`);
            continue;
        }
        try {
            pages.push(parsePage(bytes, doc.strings, warnings));
        }
        catch (e) {
            warnings.push(`Page ${pages.length + 1} could not be read: ${e.message}`);
        }
    }
    // Samsung appends an empty trailing page to every export; drop trailing pages that carry
    // neither objects nor a slice of the typed body text (body sections map 1:1 to pages).
    const textPages = doc.body ? doc.body.sections.filter(([, len]) => len > 0).length : 0;
    while (pages.length > Math.max(1, textPages) && isBlank(pages[pages.length - 1]))
        pages.pop();
    return {
        title: doc.title,
        body: doc.body,
        width: doc.width,
        pages,
        media,
        created: doc.created,
        modified: doc.modified,
        warnings,
    };
}
function isBlank(p) {
    return p.objects.length === 0 && p.pdfs.length === 0;
}
function parsePageOrder(bytes) {
    if (!bytes)
        return [];
    try {
        const r = new Reader(bytes);
        r.skip(32);
        const n = r.u16();
        const out = [];
        for (let i = 0; i < n; i++) {
            out.push(r.str16());
            r.skip(32);
        }
        return out;
    }
    catch {
        return [];
    }
}
function parseMediaInfo(bytes, load, warnings) {
    const out = new Map();
    if (!bytes)
        return out;
    try {
        const r = new Reader(bytes);
        r.u32(); // format version
        const n = r.u16();
        for (let i = 0; i < n; i++) {
            const size = r.u32();
            const e = r.sub(size);
            const id = e.u32();
            const name = e.str16();
            const data = load(name);
            if (data)
                out.set(id, { id, name, bytes: data });
        }
    }
    catch (e) {
        warnings.push(`Media table could not be fully read: ${e.message}`);
    }
    return out;
}
function parseNoteDoc(bytes, warnings) {
    const empty = {
        title: "",
        body: null,
        width: 0,
        created: null,
        modified: null,
        strings: new Map(),
    };
    if (!bytes)
        return empty;
    const r = new Reader(bytes);
    const flexAt = r.u32();
    r.bitfield(); // property flags
    const fields = r.bitfield();
    r.u32(); // format version
    r.str16(); // note id
    r.u32(); // file revision
    const created = r.i64();
    const modified = r.i64();
    const width = r.u32();
    r.u32(); // height
    r.u32(); // horizontal padding
    r.u32(); // vertical padding
    r.u32(); // min format version
    const titleBytes = r.take(r.u32());
    const bodyBytes = r.take(r.u32());
    // The string table (pen names, advanced pen settings) sits among the optional fields.
    const strings = new Map();
    try {
        r.pos = flexAt;
        if (fields & (1 << 0))
            r.str16(); // app name
        if (fields & (1 << 1)) {
            // app version: major, minor, patch name
            r.u32();
            r.u32();
            r.str16();
        }
        if (fields & (1 << 2)) {
            r.str16();
            r.str16();
            r.str16();
            r.u32();
        }
        if (fields & (1 << 3))
            r.skip(16);
        if (fields & (1 << 6))
            r.str16();
        if (fields & (1 << 7))
            r.u32();
        if (fields & (1 << 9))
            r.skip(12);
        if (fields & (1 << 10)) {
            const size = r.u32();
            if (size > 0) {
                const s = r.sub(size);
                const n = s.u16();
                for (let i = 0; i < n; i++) {
                    const id = s.u32();
                    strings.set(id, s.str16());
                }
            }
        }
    }
    catch (e) {
        warnings.push(`Pen name table could not be read: ${e.message}`);
    }
    const readText = (b, what) => {
        if (!b.length)
            return null;
        try {
            return parseTextObject(b);
        }
        catch (e) {
            warnings.push(`The note ${what} could not be read: ${e.message}`);
            return null;
        }
    };
    const title = readText(titleBytes, "title");
    const body = readText(bodyBytes, "body text");
    return {
        title: (title?.text ?? "").trim(),
        body: body && body.text.replace(/[\s​]/g, "").length ? body : body?.inline.length ? body : null,
        width,
        created: toMillis(created),
        modified: toMillis(modified),
        strings,
    };
}
function toMillis(micros) {
    const ms = micros / 1000;
    // Sanity window: 2000-01-01 .. 2100-01-01.
    return ms > 946684800000 && ms < 4102444800000 ? ms : null;
}
/** A serialized text object (title/body in note.note): base + shape-base + shape records. */
function parseTextObject(bytes) {
    const r = new Reader(bytes);
    let text = null;
    while (r.left >= 6) {
        const start = r.pos;
        const size = r.u32();
        const type = r.u16();
        if (size < 6 || start + size > r.end)
            break;
        if (type === 7)
            text = parseShapeRecord(new Reader(bytes, start, start + size)).text;
        r.pos = start + size;
    }
    return text;
}
// ---------------------------------------------------------------- .page
function parsePage(bytes, strings, warnings) {
    const r = new Reader(bytes);
    const layerOffset = r.u32();
    const propertyOffset = r.u32();
    r.bitfield(); // text-only flag
    const mask = r.bitfield();
    r.u32(); // orientation
    const width = r.u32();
    const height = r.u32();
    r.u32(); // offset x
    r.u32(); // offset y
    const id = r.str16();
    r.i64(); // modified
    const formatVersion = r.u32();
    r.u32(); // min format version
    // Optional page properties, in mask-bit order.
    r.pos = propertyOffset;
    let background = null;
    const pdfs = [];
    let propsEnd = -1;
    try {
        if (mask & 0x1)
            r.skip(32);
        if (mask & 0x2) {
            const n = r.u16();
            for (let i = 0; i < n; i++)
                r.str16();
        }
        if (mask & 0x4)
            r.str16();
        if (mask & 0x8)
            r.u32();
        if (mask & 0x10)
            r.u32();
        if (mask & 0x20)
            background = argb(r.u32());
        if (mask & 0x40)
            r.u32();
        if (mask & 0x80)
            r.u32();
        if (mask & 0x100) {
            const n = r.u16();
            for (let i = 0; i < n; i++) {
                const fileId = r.i32();
                const pageIndex = r.i32();
                // Newer files store the box as four int32, older ones (< 2034) as four float32.
                const box = formatVersion >= 2034 ? [r.i32(), r.i32(), r.i32(), r.i32()] : [r.f32(), r.f32(), r.f32(), r.f32()];
                const [x0, y0, x1, y1] = box;
                const ok = box.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6) && x1 - x0 > 1 && y1 - y0 > 1;
                if (fileId >= 0 && pageIndex >= 0)
                    pdfs.push({ mediaId: fileId, pageIndex, rect: ok ? { x0, y0, x1, y1 } : null });
            }
        }
        if (mask & 0x200)
            r.u32();
        if (mask & 0x400) {
            const n = r.u32();
            const recordSize = r.u16();
            r.skip(n * recordSize);
        }
        if (mask & 0x800)
            r.u32();
        if (mask & 0x1000)
            r.u32();
        if (mask & 0x40000) {
            const n = r.u32();
            for (let i = 0; i < n; i++) {
                r.u32();
                r.skip(r.u32());
            }
        }
        if (!(mask & ~0x41fff))
            propsEnd = r.pos;
    }
    catch {
        propsEnd = -1;
    }
    // Classic pages point straight at the layer section. One variant instead points at a
    // 60-byte opaque trailer; there the layer section starts where the properties end.
    let layerAt = layerOffset;
    if (layerOffset >= bytes.length - 60 && propsEnd > 0)
        layerAt = propsEnd;
    const objects = [];
    const L = new Reader(bytes, layerAt);
    const layerCount = L.u16();
    L.u16(); // current layer
    const layers = [];
    for (let i = 0; i < layerCount; i++) {
        const start = L.pos;
        const headerSize = L.u32();
        L.u32(); // metadata offset
        const flags1 = L.bitfield();
        L.bitfield(); // metadata mask
        const n = L.u32();
        L.pos = start + headerSize;
        const count = L.u32();
        const list = [];
        for (let k = 0; k < count; k++)
            readObject(L, strings, list, warnings);
        L.skip(32); // layer hash
        layers.push({ n, hidden: (flags1 & 1) !== 0, objects: list });
    }
    layers.sort((a, b) => a.n - b.n);
    for (const l of layers)
        if (!l.hidden)
            objects.push(...l.objects);
    return { id, width, height, background, pdfs, objects };
}
function argb(v) {
    return [(v >>> 16) & 255, (v >>> 8) & 255, v & 255, (v >>> 24) & 255];
}
/** One object record (plus its children, for containers) appended to `out`. */
function readObject(r, strings, out, warnings) {
    const type = r.u8();
    const children = r.u16();
    const size = r.u32();
    if (size < 32)
        throw new FormatError(`object of ${size} bytes`);
    const payload = r.sub(size - 32);
    r.skip(32); // object hash
    try {
        const obj = decodeObject(type, payload, strings);
        if (obj)
            out.push(obj);
    }
    catch (e) {
        if (warnings.length < 20)
            warnings.push(`An object of type ${type} was skipped: ${e.message}`);
    }
    for (let i = 0; i < children; i++)
        readObject(r, strings, out, warnings);
}
function splitRecords(r) {
    const out = {};
    while (r.left >= 6) {
        const start = r.pos;
        const size = r.u32();
        const type = r.u16();
        if (size < 6 || start + size > r.end)
            throw new FormatError(`bad record size ${size}`);
        const rec = new Reader(r.bytes, start, start + size);
        if (type === 0)
            out.base = rec;
        else if (type === 1)
            out.stroke = rec;
        else if (type === 3)
            out.imageOwn = rec;
        else if (type === 6)
            out.shapeBase = rec;
        else if (type === 7)
            out.shape = rec;
        else if (type === 8)
            out.line = rec;
        r.pos = start + size;
    }
    return out;
}
function decodeObject(type, payload, strings) {
    if (type !== 1 && type !== 2 && type !== 3 && type !== 7 && type !== 8)
        return null;
    const recs = splitRecords(payload);
    if (type === 1)
        return recs.stroke ? parseStroke(recs.stroke, strings) : null;
    if (type === 8) {
        if (!recs.line)
            return null;
        const d = parseLineGeometry(recs.line);
        const line = recs.shapeBase ? parseLineStyle(recs.shapeBase) : { color: null, width: 0, styled: false };
        return { kind: "shape", d, stroke: line.color ?? [0, 0, 0, 255], width: line.width || 4, fill: null };
    }
    const base = recs.base ? parseBase(recs.base) : null;
    if (!base || !recs.shape)
        return null;
    const shape = parseShapeRecord(recs.shape);
    if (type === 7) {
        if (!shape.path)
            return null;
        const line = recs.shapeBase ? parseLineStyle(recs.shapeBase) : { color: null, width: 0, styled: false };
        // A line style without a colour effect draws in the default black.
        const stroke = line.color ?? (line.styled && line.width > 0 ? [0, 0, 0, 255] : null);
        if (!stroke && !shape.fill)
            return null;
        return { kind: "shape", d: shape.path, stroke, width: line.width || 4, fill: shape.fill };
    }
    if (type === 2 && shape.text)
        return { kind: "text", rect: base.rect, angle: base.angle, text: shape.text };
    if (type === 3 && shape.imageId !== null)
        return { kind: "image", rect: base.rect, angle: base.angle, mediaId: shape.imageId, crop: recs.imageOwn ? parseImageCrop(recs.imageOwn) : null };
    return null;
}
/** Flag-block header shared by every record: size, type, flex offset, two bitfields. */
function header(r) {
    const start = r.pos;
    r.u32();
    r.u16();
    const flex = r.u32();
    const props = r.bitfield();
    const fields = r.bitfield();
    return { start, flex, props, fields };
}
function parseBase(r) {
    const h = header(r);
    r.u32(); // format version
    r.str8(); // uuid
    r.i64(); // modified
    const rect = { x0: r.f64(), y0: r.f64(), x1: r.f64(), y1: r.f64() };
    let angle = 0;
    if (h.flex && h.fields & 1) {
        r.pos = h.start + h.flex;
        angle = r.f32();
    }
    return { rect, angle };
}
function parseShapeRecord(r) {
    const h = header(r);
    let text = null;
    let imageId = null;
    let path = null;
    let fill = null;
    try {
        r.u32(); // shape type
        r.skip(32); // original rect
        r.f32(); // original angle
        const pathSize = r.u32();
        if (pathSize > 0)
            path = parsePath(r.sub(pathSize));
    }
    catch {
        path = null;
    }
    if (!h.flex)
        return { text, imageId, path, fill };
    r.pos = h.start + h.flex;
    if (h.fields & (1 << 0))
        text = parseTextCommon(r.sub(r.u32()));
    if (h.fields & (1 << 1))
        r.u8();
    if (h.fields & (1 << 2))
        r.u32();
    if (h.fields & (1 << 3))
        r.u32();
    if (h.fields & (1 << 4))
        r.u32();
    if (h.fields & (1 << 5)) {
        r.u32(); // effect size
        const effect = r.u8();
        if (effect === 2) {
            r.u8(); // image type
            const id = r.i32();
            if (id >= 0)
                imageId = id;
        }
        else if (effect === 1) {
            r.bitfield();
            const c = argb(r.u32());
            if (c[3] > 0)
                fill = c;
        }
    }
    return { text, imageId, path, fill };
}
/**
 * The image's own record: optional display extras. Its first field group may carry the
 * crop box (four int32, source-bitmap pixels) set when a picture is cropped in the app.
 * Only read when no unknown field precedes it.
 */
function parseImageCrop(r) {
    try {
        const h = header(r);
        const group1 = h.fields & 0xff;
        if (!h.flex || !(group1 & 0x02) || group1 & 0x01)
            return null;
        r.pos = h.start + h.flex;
        const x0 = r.i32(), y0 = r.i32(), x1 = r.i32(), y1 = r.i32();
        if (x0 < 0 || y0 < 0 || x1 - x0 < 1 || y1 - y0 < 1)
            return null;
        return { x0, y0, x1, y1 };
    }
    catch {
        return null;
    }
}
/** Shape-base record: the outline colour and width of a shape. */
function parseLineStyle(r) {
    const h = header(r);
    let color = null;
    let width = 0;
    const styled = (h.fields & (1 << 3)) !== 0;
    if (!h.flex || h.fields & 3)
        return { color, width, styled };
    r.pos = h.start + h.flex;
    if (h.fields & (1 << 2)) {
        const e = r.sub(r.u32());
        e.bitfield();
        e.u8(); // colour type
        const b = e.take(4); // BGRA
        if (b[3] > 0)
            color = [b[2], b[1], b[0], b[3]];
    }
    if (h.fields & (1 << 3)) {
        if (r.u32() === 12)
            width = r.f32();
    }
    return { color, width, styled };
}
/** A connector line: straight, or curved through up to two control points. */
function parseLineGeometry(r) {
    const h = header(r);
    r.u8(); // connector type
    r.u8(); // start direction
    const cps = [];
    const f = (v) => (Math.round(v * 100) / 100).toString();
    for (let n = r.u8(), i = 0; i < n; i++)
        cps.push(`${f(r.f64())} ${f(r.f64())}`);
    const a = `${f(r.f64())} ${f(r.f64())}`;
    const b = `${f(r.f64())} ${f(r.f64())}`;
    if (h.flex && h.fields & (1 << 3)) {
        try {
            r.pos = h.start + h.flex;
            if (h.fields & 1)
                r.u32();
            if (h.fields & 2)
                r.u32();
            if (h.fields & 4)
                r.u32();
            return parsePath(r);
        }
        catch {
            // fall back to the end points
        }
    }
    if (cps.length === 1)
        return `M${a}Q${cps[0]} ${b}`;
    if (cps.length >= 2)
        return `M${a}C${cps[0]} ${cps[1]} ${b}`;
    return `M${a}L${b}`;
}
/** An android.graphics.Path-style segment list as SVG path data. */
function parsePath(r) {
    const n = r.u32();
    const f = (v) => (Math.round(v * 100) / 100).toString();
    const pt = () => `${f(r.f64())} ${f(r.f64())}`;
    let d = "";
    for (let i = 0; i < n; i++) {
        const seg = r.u8();
        if (seg === 1)
            d += `M${pt()}`;
        else if (seg === 2)
            d += `L${pt()}`;
        else if (seg === 3)
            d += `Q${pt()} ${pt()}`;
        else if (seg === 4)
            d += `C${pt()} ${pt()} ${pt()}`;
        else if (seg === 5) {
            const x0 = r.f64(), y0 = r.f64(), x1 = r.f64(), y1 = r.f64();
            const start = r.f64(), sweep = r.f64();
            d += arc(x0, y0, x1, y1, start, sweep, d === "" ? "M" : "L");
        }
        else if (seg === 6)
            d += "Z";
        else if (seg === 7) {
            const x0 = r.f64(), y0 = r.f64(), x1 = r.f64(), y1 = r.f64();
            d += arc(x0, y0, x1, y1, 0, 180, "M") + arc(x0, y0, x1, y1, 180, 180, "L") + "Z";
        }
        else
            throw new FormatError(`path segment ${seg}`);
    }
    return d;
}
function arc(x0, y0, x1, y1, startDeg, sweepDeg, lead) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
    const at = (deg) => {
        const a = (deg * Math.PI) / 180;
        return `${(cx + rx * Math.cos(a)).toFixed(2)} ${(cy + ry * Math.sin(a)).toFixed(2)}`;
    };
    // Split into <=90° pieces so large sweeps never degenerate.
    const steps = Math.max(1, Math.ceil(Math.abs(sweepDeg) / 90));
    let d = `${lead}${at(startDeg)}`;
    for (let k = 1; k <= steps; k++) {
        d += `A${rx.toFixed(2)} ${ry.toFixed(2)} 0 0 ${sweepDeg > 0 ? 1 : 0} ${at(startDeg + (sweepDeg * k) / steps)}`;
    }
    return d;
}
function parseTextCommon(r) {
    const text = r.str32();
    const spans = [];
    for (let n = r.u32(), i = 0; i < n; i++) {
        const size = r.u16();
        if (size < 16)
            throw new FormatError(`span of ${size} bytes`);
        const type = r.u32();
        const start = r.u32();
        const end = r.u32();
        r.u32(); // interval type
        spans.push({ type, start, end, extra: r.take(size - 16) });
    }
    const paragraphs = [];
    for (let n = r.u32(), i = 0; i < n; i++) {
        const size = r.u16();
        if (size < 12)
            throw new FormatError(`paragraph of ${size} bytes`);
        const type = r.u32();
        const start = r.u32();
        const end = r.u32();
        paragraphs.push({ type, start, end, extra: r.take(size - 12) });
    }
    const margins = [r.f32(), r.f32(), r.f32(), r.f32()];
    r.u8(); // gravity
    const sections = [];
    for (let n = r.u16(), i = 0; i < n; i++)
        sections.push([r.u32(), r.u32()]);
    // Objects embedded in the text flow (images pasted into typed notes).
    const inline = [];
    if (r.left >= 8) {
        const flags = r.u32();
        r.u32();
        if (flags & 1) {
            const n = r.u32();
            for (let i = 0; i < n; i++) {
                const o = r.sub(r.u32());
                const objSize = o.u32();
                const objType = o.u32();
                const objBytes = o.sub(objSize);
                const index = o.u32();
                try {
                    const obj = decodeObject(objType, objBytes, new Map());
                    if (obj)
                        inline.push({ index, object: obj });
                }
                catch {
                    // An inline object we cannot read is left out; the text around it still renders.
                }
            }
        }
    }
    return { text, spans, paragraphs, margins, sections, inline };
}
// ---------------------------------------------------------------- strokes
function fixedPoint(v) {
    // sign | 10-bit integer | 5-bit fraction
    const a = ((v & 0x7fff) >> 5) + (v & 0x1f) / 32;
    return v & 0x8000 ? -a : a;
}
function smallDelta(v) {
    // sign | 3-bit integer | 12-bit fraction
    const a = ((v & 0x7fff) >> 12) + (v & 0xfff) / 4096;
    return v & 0x8000 ? -a : a;
}
function parseStroke(r, strings) {
    const h = header(r);
    const compressed = (h.props & 1) !== 0;
    const tilt = (h.props & 4) !== 0;
    const fixedWidth = (h.props & (1 << 4)) !== 0;
    const n = r.u16();
    if (n === 0)
        return null;
    const points = new Float64Array(n * 2);
    const pressures = new Float32Array(n);
    if (compressed) {
        let x = r.f64();
        let y = r.f64();
        points[0] = x;
        points[1] = y;
        const deltas = r.take(4 * (n - 1));
        const dv = new DataView(deltas.buffer, deltas.byteOffset, deltas.byteLength);
        for (let i = 1; i < n; i++) {
            x += fixedPoint(dv.getUint16(4 * (i - 1), true));
            y += fixedPoint(dv.getUint16(4 * (i - 1) + 2, true));
            points[2 * i] = x;
            points[2 * i + 1] = y;
        }
        let p = r.f32();
        pressures[0] = p;
        for (let i = 1; i < n; i++) {
            p += smallDelta(r.u16());
            pressures[i] = p;
        }
        r.u32();
        r.skip(2 * (n - 1)); // timestamps
        if (tilt)
            r.skip(2 * (4 + 2 * (n - 1)));
    }
    else {
        for (let i = 0; i < 2 * n; i++)
            points[i] = r.f64();
        for (let i = 0; i < n; i++)
            pressures[i] = r.f32();
        r.skip(4 * n); // timestamps
        if (tilt)
            r.skip(8 * n);
    }
    r.u16(); // tool type
    let color = [0, 0, 0, 255];
    let size = 2;
    let pen = "";
    const f = h.fields;
    if (h.flex) {
        r.pos = h.start + h.flex;
        try {
            if (f & (1 << 1))
                r.u32(); // advanced setting id
            if (f & (1 << 2)) {
                const b = r.take(4); // BGRA
                color = [b[2], b[1], b[0], b[3]];
            }
            if (f & (1 << 3))
                size = r.f32();
            if (f & (1 << 4))
                r.u32();
            if (!(f & (1 << 5))) {
                if (f & (1 << 7))
                    pen = strings.get(r.u32()) ?? "";
            }
        }
        catch {
            // Keep what was read; style fields past this point are cosmetic.
        }
    }
    return { kind: "stroke", points, pressures, color, size, pen, fixedWidth };
}

// Turns a parsed page into a flat, renderer-neutral scene: positioned text runs, images and
// ink outlines in page units. The SVG viewer and the PDF exporter both draw from this, so
// what you see on screen is what lands in the PDF.
// Samsung Notes sets typed text in Roboto; matching it keeps line breaks where the app put
// them. The page injects its self-hosted Roboto via setNoteFont().
const FALLBACK = `Roboto, "Segoe UI", "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
let FONT_FAMILY = FALLBACK;
function setNoteFont(family) {
    FONT_FAMILY = family ? `${family}, ${FALLBACK}` : FALLBACK;
}
function fontCss(size, bold, italic) {
    return `${italic ? "italic " : ""}${bold ? "700 " : "400 "}${size}px ${FONT_FAMILY}`;
}
/** Samsung lays typed text out on a 360-unit-wide virtual screen and scales it to the page. */
function textScale(page) {
    return page.width / 360;
}
function buildScenes(note, measure) {
    // Body text is split into per-page sections; section i belongs to page i.
    const sections = note.body?.sections ?? [];
    return note.pages.map((page, i) => {
        const items = [];
        for (const b of page.pdfs) {
            const r = b.rect;
            items.push(r
                ? { kind: "pdf", x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0, mediaId: b.mediaId, pageIndex: b.pageIndex, fit: false }
                : { kind: "pdf", x: 0, y: 0, w: page.width, h: page.height, mediaId: b.mediaId, pageIndex: b.pageIndex, fit: true });
        }
        const scale = textScale(page);
        const body = note.body;
        // Pictures on the page push body text below them (Samsung's default "top and bottom"
        // wrapping); body text never flows underneath a photo.
        const obstacles = page.objects
            .filter((o) => o.kind === "image")
            .map((o) => [o.rect.y0, o.rect.y1]);
        const full = { x: 0, y: 0, w: page.width, h: page.height };
        if (body && sections[i] && sections[i][1] > 0) {
            const [start, len] = sections[i];
            layoutText(body, start, start + len, full, scale, measure, items, obstacles);
        }
        else if (body && i === 0 && sections.length === 0) {
            layoutText(body, 0, body.text.length, full, scale, measure, items, obstacles);
        }
        for (const o of page.objects) {
            if (o.kind === "text") {
                const r = o.rect;
                const from = items.length;
                layoutText(o.text, 0, o.text.text.length, { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }, scale, measure, items);
                if (o.angle) {
                    const rot = [o.angle, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
                    for (let k = from; k < items.length; k++) {
                        const it = items[k];
                        if (it.kind === "text")
                            it.rotate = rot;
                    }
                }
            }
            else if (o.kind === "image") {
                items.push(imageItem(o));
            }
            else if (o.kind === "shape") {
                items.push({ kind: "shape", d: o.d, stroke: o.stroke, width: o.width, fill: o.fill });
            }
            else {
                const ink = inkItem(o);
                if (ink)
                    items.push(ink);
            }
        }
        return {
            width: page.width,
            height: page.height,
            background: page.background && page.background[3] > 0 ? page.background : [255, 255, 255, 255],
            items,
        };
    });
}
function imageItem(o) {
    const r = o.rect;
    return { kind: "image", x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0, mediaId: o.mediaId, crop: o.crop ?? null, angle: o.angle || 0 };
}
// ---------------------------------------------------------------- ink
const HIGHLIGHTERS = /Marker|Highlighter/;
function inkItem(s) {
    const n = s.pressures.length;
    if (!n)
        return null;
    const highlighter = HIGHLIGHTERS.test(s.pen);
    const constant = highlighter || s.fixedWidth;
    const pts = [];
    for (let i = 0; i < n; i++) {
        const p = constant ? 0.5 : Math.min(0.7, Math.max(0.4, s.pressures[i] || 0.5));
        pts.push([s.points[2 * i], s.points[2 * i + 1], p]);
    }
    // With thinning = 1 the outline width is size * pressure, matching Samsung's look of
    // a pen whose width varies between 40% and 70% of its nominal size.
    const outline = getStroke(pts, {
        size: constant ? s.size * 2 : s.size,
        thinning: constant ? 0 : 1,
        smoothing: 0.5,
        streamline: 0.2,
        simulatePressure: false,
        last: true,
        start: { cap: true },
        end: { cap: true },
    });
    if (outline.length < 2)
        return null;
    return { kind: "ink", d: outlineToPath(outline), color: s.color, highlighter };
}
function outlineToPath(pts) {
    const f = (v) => Math.round(v * 100) / 100;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}Q`;
    for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        d += `${f(x0)} ${f(y0)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)} `;
    }
    return d + "Z";
}
function argb(v) {
    return [(v >>> 16) & 255, (v >>> 8) & 255, v & 255, (v >>> 24) & 255];
}
function u32(b) {
    return b.length >= 4 ? (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0 : 0;
}
function f32(b) {
    return b.length >= 4 ? new DataView(b.buffer, b.byteOffset, 4).getFloat32(0, true) : 0;
}
/** Per-character styles. Later spans win, which matches how Samsung stacks them. */
function charStyles(rt) {
    const n = rt.text.length;
    const base = {
        size: 15,
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        color: [37, 37, 37, 255],
        background: null,
    };
    const out = new Array(n);
    for (let i = 0; i < n; i++)
        out[i] = { ...base };
    const apply = (s, fn) => {
        const end = Math.min(n, s.end);
        for (let i = Math.max(0, s.start); i < end; i++)
            fn(out[i]);
    };
    for (const s of rt.spans) {
        switch (s.type) {
            case 1: {
                const c = argb(u32(s.extra));
                apply(s, (st) => (st.color = c[3] ? c : base.color));
                break;
            }
            case 3: {
                const size = f32(s.extra);
                if (size > 1 && size < 400)
                    apply(s, (st) => (st.size = size));
                break;
            }
            case 5:
                apply(s, (st) => (st.bold = s.extra[0] === 1));
                break;
            case 6:
                apply(s, (st) => (st.italic = s.extra[0] === 1));
                break;
            case 7:
                apply(s, (st) => (st.underline = s.extra[0] === 1));
                break;
            case 17: {
                const c = argb(u32(s.extra));
                apply(s, (st) => (st.background = c[3] ? c : null));
                break;
            }
            case 20:
                apply(s, (st) => (st.strike = s.extra[0] === 1));
                break;
        }
    }
    return out;
}
function paragraphStyles(rt, count) {
    const out = [];
    for (let i = 0; i < count; i++)
        out.push({ align: 0, lineSpacing: 1.36, indent: 0, bullet: 0, bulletValue: 0 });
    const apply = (p, fn) => {
        for (let i = Math.max(0, p.start); i < Math.min(count, Math.max(p.end, p.start + 1)); i++)
            fn(out[i]);
    };
    for (const p of rt.paragraphs) {
        if (p.type === 2)
            apply(p, (ps) => (ps.indent = u32(p.extra)));
        else if (p.type === 3)
            apply(p, (ps) => (ps.align = u32(p.extra)));
        else if (p.type === 4) {
            const kind = p.extra[0];
            const v = f32(p.extra.subarray(4));
            if (kind === 1 && v > 0.5 && v < 4)
                apply(p, (ps) => (ps.lineSpacing = v));
        }
        else if (p.type === 5) {
            const kind = u32(p.extra);
            const val = u32(p.extra.subarray(4));
            apply(p, (ps) => {
                ps.bullet = kind;
                ps.bulletValue = val;
            });
        }
    }
    return out;
}
function bulletText(ps) {
    switch (ps.bullet) {
        case 1:
            return "➤";
        case 2:
            return ps.bulletValue ? "☑" : "☐";
        case 3:
            return "◆";
        case 4: {
            // Numbered lists change style with depth: 1. → A. → a. → 1. …
            const n = ps.bulletValue || 1;
            const depth = ps.indent % 3;
            if (depth === 1)
                return `${String.fromCharCode(64 + Math.min(26, n))}.`;
            if (depth === 2)
                return `${String.fromCharCode(96 + Math.min(26, n))}.`;
            return `${n}.`;
        }
        case 5:
            return String.fromCharCode(0x2460 + Math.max(0, (ps.bulletValue || 1) - 1));
        case 6:
            return `${String.fromCharCode(96 + Math.min(26, ps.bulletValue || 1))}.`;
        case 7:
            return `${roman(ps.bulletValue || 1)}.`;
        case 8:
            return "•";
        default:
            return "";
    }
}
function roman(n) {
    const t = [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
    let s = "";
    for (const [v, r] of t)
        while (n >= v)
            (s += r), (n -= v);
    return s;
}
/**
 * Lays out text[from, to) inside `box`, appending runs to `out`. Paragraph indices are
 * global over the whole text, so styles stay attached to the right paragraph even when
 * the text is cut into page sections.
 */
function layoutText(rt, from, to, box, scale, measure, out, obstacles = []) {
    const clear = (top, h) => {
        for (let moved = true, guard = 0; moved && guard < 20; guard++) {
            moved = false;
            for (const [a, b] of obstacles) {
                if (top < b && top + h > a) {
                    top = b + 4 * scale;
                    moved = true;
                }
            }
        }
        return top;
    };
    const text = rt.text;
    const styles = charStyles(rt);
    const paraStarts = [0];
    for (let i = 0; i < text.length; i++)
        if (text[i] === "\n")
            paraStarts.push(i + 1);
    const paras = paragraphStyles(rt, paraStarts.length);
    const inlineAt = new Map(rt.inline.map((o) => [o.index, o.object]));
    const [ml, mt, mr] = rt.margins;
    const left = box.x + ml * scale;
    const right = box.x + box.w - mr * scale;
    let y = box.y + mt * scale;
    let p = paraStarts.findIndex((s, k) => s <= from && (k + 1 >= paraStarts.length || paraStarts[k + 1] > from));
    if (p < 0)
        p = 0;
    let i = from;
    while (i < to && p < paraStarts.length) {
        const ps = paras[p];
        const paraEnd = Math.min(to, p + 1 < paraStarts.length ? paraStarts[p + 1] - 1 : text.length);
        const indent = (ps.indent * 24 + (ps.bullet ? 22 : 0)) * scale;
        const lineLeft = left + indent;
        const maxW = Math.max(10, right - lineLeft);
        const tokens = [];
        const inlineImgs = [];
        let j = i;
        while (j < paraEnd) {
            const ch = text[j];
            if (ch === "￼") {
                const obj = inlineAt.get(j);
                if (obj && obj.kind === "image")
                    inlineImgs.push({ at: tokens.length, obj });
                j++;
                continue;
            }
            if (ch === "​" || ch === "\r") {
                j++;
                continue;
            }
            const st = styles[j];
            const isSpace = ch === " ";
            // Grow a word (same style, no CJK — each CJK character breaks on its own), then
            // swallow its trailing spaces.
            let k = j + 1;
            if (!isSpace) {
                while (k < paraEnd && text[k] !== " " && text[k] !== "￼" && sameStyle(styles[k], st) && !isCJK(text[k]) && !isCJK(text[k - 1]))
                    k++;
            }
            while (k < paraEnd && text[k] === " " && sameStyle(styles[k], st))
                k++;
            const s = text.slice(j, k).replace(/​/g, "");
            tokens.push({ s, st, w: measure(s, fontCss(st.size * scale, st.bold, st.italic)) });
            j = k;
        }
        // A ticked checkbox item is struck through and greyed out, as in the app.
        if (ps.bullet === 2 && ps.bulletValue) {
            for (const t of tokens)
                t.st = { ...t.st, strike: true, color: [170, 170, 170, 255] };
        }
        const emptySize = (styles[Math.min(i, styles.length - 1)]?.size ?? 15) * scale;
        const bullet = bulletText(ps);
        // Inline images sit on their own lines, scaled to fit the text width.
        const flushImages = (atTok) => {
            for (const im of inlineImgs.filter((m) => m.at === atTok)) {
                const r = im.obj.rect;
                let w = (r.x1 - r.x0) * scale;
                let h = (r.y1 - r.y0) * scale;
                if (w > maxW) {
                    h *= maxW / w;
                    w = maxW;
                }
                out.push({ kind: "image", x: lineLeft, y, w, h, mediaId: im.obj.mediaId, crop: im.obj.crop ?? null, angle: 0 });
                y += h + 6 * scale;
            }
        };
        if (!tokens.length) {
            flushImages(0);
            if (!inlineImgs.length)
                y = clear(y, emptySize * ps.lineSpacing) + emptySize * ps.lineSpacing;
        }
        else {
            let t = 0;
            let first = true;
            while (t < tokens.length) {
                flushImages(t);
                // Fill one line.
                const line = [];
                let w = 0;
                while (t < tokens.length) {
                    const tok = tokens[t];
                    const trimmed = tok.s.replace(/ +$/, "");
                    const tw = trimmed === tok.s ? tok.w : measure(trimmed, fontCss(tok.st.size * scale, tok.st.bold, tok.st.italic));
                    if (line.length && w + tw > maxW)
                        break;
                    if (!line.length && tw > maxW) {
                        // A single word wider than the line: break it by characters.
                        let cut = tok.s.length - 1;
                        while (cut > 1 && measure(tok.s.slice(0, cut), fontCss(tok.st.size * scale, tok.st.bold, tok.st.italic)) > maxW)
                            cut--;
                        const head = tok.s.slice(0, cut);
                        line.push({ s: head, st: tok.st, w: measure(head, fontCss(tok.st.size * scale, tok.st.bold, tok.st.italic)) });
                        const rest = tok.s.slice(cut);
                        tokens[t] = { s: rest, st: tok.st, w: measure(rest, fontCss(tok.st.size * scale, tok.st.bold, tok.st.italic)) };
                        w = maxW;
                        break;
                    }
                    line.push(tok);
                    w += tok.w;
                    t++;
                }
                const lineSize = Math.max(...line.map((l) => l.st.size)) * scale;
                const ascent = lineSize * 0.95;
                const lineH = lineSize * ps.lineSpacing;
                y = clear(y, lineH);
                const baseline = y + ascent + (lineH - lineSize * 1.2) / 2;
                let contentW = 0;
                for (let k = 0; k < line.length; k++) {
                    contentW += k === line.length - 1 ? measure(line[k].s.replace(/ +$/, ""), fontCss(line[k].st.size * scale, line[k].st.bold, line[k].st.italic)) : line[k].w;
                }
                let x = lineLeft;
                if (ps.align === 2)
                    x = lineLeft + (maxW - contentW) / 2;
                else if (ps.align === 1)
                    x = lineLeft + maxW - contentW;
                if (first && bullet) {
                    const bs = (line[0]?.st.size ?? 15) * scale;
                    out.push(run(bullet, lineLeft - 20 * scale, baseline, { ...line[0].st, background: null, underline: false, strike: false }, bs, measure(bullet, fontCss(bs, false, false))));
                }
                for (const tok of line) {
                    out.push(run(tok.s, x, baseline, tok.st, tok.st.size * scale, tok.w));
                    x += tok.w;
                }
                y += lineH;
                first = false;
            }
            flushImages(tokens.length);
        }
        if (y > box.y + box.h + 2000)
            break; // runaway guard
        i = paraEnd + 1;
        p++;
    }
}
function run(s, x, y, st, size, width) {
    return {
        kind: "text",
        x,
        y,
        text: s,
        size,
        bold: st.bold,
        italic: st.italic,
        underline: st.underline,
        strike: st.strike,
        color: st.color,
        background: st.background,
        width,
    };
}
function sameStyle(a, b) {
    return (a === b ||
        (a.size === b.size &&
            a.bold === b.bold &&
            a.italic === b.italic &&
            a.underline === b.underline &&
            a.strike === b.strike &&
            a.color.join() === b.color.join() &&
            (a.background?.join() ?? "") === (b.background?.join() ?? "")));
}
function isCJK(ch) {
    if (!ch)
        return false;
    const c = ch.charCodeAt(0);
    return (c >= 0x3000 && c <= 0x9fff) || (c >= 0xac00 && c <= 0xd7af) || (c >= 0xf900 && c <= 0xfaff);
}
/** Where a PDF item lands once the source page's shape is known (fit items keep its shape). */
function placePdf(it, srcW, srcH) {
    if (!it.fit || !(srcW > 0 && srcH > 0))
        return { x: it.x, y: it.y, w: it.w, h: it.h };
    return { x: it.x, y: it.y, w: it.w, h: (it.w * srcH) / srcW };
}
/** Plain text of the whole note, for copy / .txt / Markdown export. */
function plainText(note) {
    const parts = [];
    if (note.title)
        parts.push(note.title);
    if (note.body)
        parts.push(note.body.text.replace(/[￼​]/g, "").replace(/\n{3,}/g, "\n\n").trim());
    for (const p of note.pages)
        for (const o of p.objects)
            if (o.kind === "text")
                parts.push(o.text.text.trim());
    return parts.filter(Boolean).join("\n\n");
}

window.__ntSdocx = { parseSdocx, buildScenes, placePdf, fontCss };
})();
