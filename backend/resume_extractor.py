"""Server-side resume text extraction for PDF, DOCX, and plain-text uploads."""

from __future__ import annotations

import io
import re
import zlib
from collections import defaultdict
from typing import Optional


def _decode_pdf_literal(raw: str) -> str:
    def _oct(match: re.Match) -> str:
        return chr(int(match.group(1), 8))

    out = re.sub(r"\\([0-7]{1,3})", _oct, raw)
    return (
        out.replace("\\n", "\n")
        .replace("\\r", "")
        .replace("\\t", " ")
        .replace("\\(", "(")
        .replace("\\)", ")")
        .replace("\\\\", "\\")
    )


def _decode_utf16_or_latin(raw_bytes: bytes) -> str:
    if raw_bytes.startswith(b"\xfe\xff"):
        return raw_bytes[2:].decode("utf-16-be", errors="ignore")
    if raw_bytes.startswith(b"\xff\xfe"):
        return raw_bytes[2:].decode("utf-16-le", errors="ignore")
    return raw_bytes.decode("cp1252", errors="ignore")


def _parse_tounicode_cmap(src: str) -> dict[str, str]:
    cmap: dict[str, str] = {}
    for block in re.findall(r"beginbfchar([\s\S]*?)endbfchar", src):
        for k, v in re.findall(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>", block):
            key = k.upper()
            chars = []
            for i in range(0, len(v) - 3, 4):
                cp = int(v[i : i + 4], 16)
                if cp >= 32 and cp != 127:
                    chars.append(chr(cp))
            if chars:
                cmap[key] = "".join(chars)

    for block in re.findall(r"beginbfrange([\s\S]*?)endbfrange", src):
        # Array format: <start> <end> [<v1> <v2> ...]
        for s_hex, e_hex, arr in re.findall(
            r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([^\]]+)\]", block
        ):
            start = int(s_hex, 16)
            end = int(e_hex, 16)
            width = len(s_hex)
            vals = re.findall(r"<([0-9a-fA-F]+)>", arr)
            for idx, code in enumerate(range(start, min(end + 1, start + len(vals)))):
                hex_val = vals[idx]
                chars = "".join(
                    chr(int(hex_val[i : i + 4], 16))
                    for i in range(0, len(hex_val) - 3, 4)
                    if int(hex_val[i : i + 4], 16) >= 32
                )
                if chars:
                    cmap[f"{code:0{width}X}"] = chars

        # Simple range format: <start> <end> <dstStart>
        for s_hex, e_hex, d_hex in re.findall(
            r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>", block
        ):
            start = int(s_hex, 16)
            end = int(e_hex, 16)
            dst = int(d_hex, 16)
            width = len(s_hex)
            for offset in range(min(256, max(0, end - start + 1))):
                code = start + offset
                ch_code = dst + offset
                if ch_code >= 32:
                    cmap[f"{code:0{width}X}"] = chr(ch_code)
    return cmap


def _hex_to_unicode(hex_str: str, cmap: dict[str, str]) -> str:
    clean = re.sub(r"[^0-9a-fA-F]", "", hex_str or "")
    if not clean:
        return ""
    if cmap:
        step = 4 if (len(clean) % 4 == 0 and clean[:4].upper() in cmap) else 2
        if step == 2 and clean[:4].upper() not in cmap and len(clean) % 4 == 0:
            if any(clean[i : i + 4].upper() in cmap for i in range(0, len(clean), 4)):
                step = 4
        out = []
        for i in range(0, len(clean) - step + 1, step):
            key = clean[i : i + step].upper()
            if key in cmap:
                out.append(cmap[key])
            else:
                cp = int(key, 16)
                if 32 <= cp <= 126:
                    out.append(chr(cp))
        if out:
            return "".join(out)

    if len(clean) >= 4 and len(clean) % 4 == 0 and (
        clean.upper().startswith("FEFF") or re.match(r"^00[2-7][0-9A-F]", clean, re.I)
    ):
        start = 4 if clean.upper().startswith("FEFF") else 0
        chars = [
            chr(int(clean[i : i + 4], 16))
            for i in range(start, len(clean) - 3, 4)
            if int(clean[i : i + 4], 16) >= 32
        ]
        if chars:
            return "".join(chars)

    return "".join(
        chr(int(clean[i : i + 2], 16))
        for i in range(0, len(clean) - 1, 2)
        if 32 <= int(clean[i : i + 2], 16) <= 126
    )


def _decompress_pdf_streams(raw_bytes: bytes) -> list[str]:
    texts = [raw_bytes.decode("latin1", errors="ignore")]
    for m in re.finditer(rb"stream[ \t]*(?:\r\n|\r|\n)([\s\S]*?)(?:\r\n|\r|\n)?endstream", raw_bytes):
        chunk = m.group(1)
        for wbits in (zlib.MAX_WBITS, -zlib.MAX_WBITS, 47):
            try:
                dec = zlib.decompress(chunk, wbits)
                texts.append(dec.decode("latin1", errors="ignore"))
                break
            except Exception:
                continue
    return texts


def _extract_pdf_text_pure(raw_bytes: bytes) -> str:
    streams = _decompress_pdf_streams(raw_bytes)
    merged_cmap: dict[str, str] = {}
    font_cmaps: dict[str, dict[str, str]] = {}

    # Parse ToUnicode streams individually first so per-font CMaps stay clean, plus merged fallback
    for idx, src in enumerate(streams):
        if "beginbfchar" in src or "beginbfrange" in src:
            c = _parse_tounicode_cmap(src)
            if c:
                font_cmaps[f"f{idx}"] = c
                merged_cmap.update(c)

    token_re = re.compile(
        r"/([A-Za-z0-9_+-]+)\s+\d+(?:\.\d+)?\s+Tf\b|"
        r"\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(Tj|'|\"|\b)|"
        r"<([0-9a-fA-F\s]+)>\s*(Tj|'|\"|\b)|"
        r"\[([^\]]+)\]\s*TJ|"
        r"(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(?:Td|TD)\b|"
        r"(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b|"
        r"\b(T\*)\b"
    )

    lines_out: list[str] = []
    for src in streams:
        if "BT" not in src:
            continue
        # Collect positioned snippets across BT..ET so single-word BT blocks stay grouped by Y
        positioned: list[tuple[float, float, str]] = []
        cur_x = 0.0
        cur_y = 0.0
        has_coords = False
        sequential_lines: list[str] = []

        for blk in re.findall(r"BT([\s\S]*?)ET", src):
            buf = []
            blk_x = cur_x
            blk_y = cur_y
            for m in token_re.finditer(blk):
                if m.group(2) is not None and m.group(3) in ("Tj", "'", '"'):
                    txt = _decode_pdf_literal(m.group(2))
                    if txt.startswith("\xfe\xff"):
                        txt = _decode_utf16_or_latin(txt.encode("latin1", errors="ignore"))
                    if m.group(3) in ("'", '"') and buf:
                        sequential_lines.append("".join(buf).strip())
                        buf = []
                        blk_y -= 12.0
                    buf.append(txt)
                elif m.group(4) is not None and m.group(5) in ("Tj", "'", '"'):
                    txt = _hex_to_unicode(m.group(4), merged_cmap)
                    if m.group(5) in ("'", '"') and buf:
                        sequential_lines.append("".join(buf).strip())
                        buf = []
                        blk_y -= 12.0
                    buf.append(txt)
                elif m.group(6) is not None:
                    parts = []
                    for im in re.finditer(r"\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F\s]+)>|(-?\d+(?:\.\d+)?)", m.group(6)):
                        if im.group(1) is not None:
                            parts.append(_decode_pdf_literal(im.group(1)))
                        elif im.group(2) is not None:
                            parts.append(_hex_to_unicode(im.group(2), merged_cmap))
                        elif im.group(3) is not None and float(im.group(3)) <= -160:
                            parts.append(" ")
                    buf.append("".join(parts))
                elif m.group(7) is not None and m.group(8) is not None:
                    dx = float(m.group(7))
                    dy = float(m.group(8))
                    if abs(dy) >= 2 and buf:
                        txt_line = "".join(buf).strip()
                        if txt_line:
                            sequential_lines.append(txt_line)
                            positioned.append((blk_y, blk_x, txt_line))
                        buf = []
                    elif buf and not "".join(buf).endswith(" "):
                        buf.append(" ")
                    blk_x += dx
                    blk_y += dy
                    has_coords = True
                elif m.group(13) is not None and m.group(14) is not None:
                    nx = float(m.group(13))
                    ny = float(m.group(14))
                    if abs(ny - blk_y) >= 2 and buf:
                        txt_line = "".join(buf).strip()
                        if txt_line:
                            sequential_lines.append(txt_line)
                            positioned.append((blk_y, blk_x, txt_line))
                        buf = []
                    elif buf and not "".join(buf).endswith(" "):
                        buf.append(" ")
                    blk_x = nx
                    blk_y = ny
                    has_coords = True
                elif m.group(15) == "T*":
                    if buf:
                        txt_line = "".join(buf).strip()
                        if txt_line:
                            sequential_lines.append(txt_line)
                            positioned.append((blk_y, blk_x, txt_line))
                        buf = []
                    blk_y -= 12.0
            if buf:
                txt_line = "".join(buf).strip()
                if txt_line:
                    sequential_lines.append(txt_line)
                    positioned.append((blk_y, blk_x, txt_line))
            cur_x, cur_y = blk_x, blk_y

        if has_coords and len(positioned) >= 3:
            # Group fragments sharing roughly the same Y baseline (within 3pt) into lines ordered left-to-right
            buckets: dict[int, list[tuple[float, str]]] = defaultdict(list)
            for py, px, ptxt in positioned:
                buckets[round(py / 3.0)].append((px, ptxt))
            for y_key in sorted(buckets.keys(), reverse=True):
                row = sorted(buckets[y_key], key=lambda item: item[0])
                joined = re.sub(r"\s{2,}", " ", " ".join(t for _, t in row)).strip()
                if joined:
                    lines_out.append(joined)
        else:
            lines_out.extend(l for l in sequential_lines if l)

    filtered = [l for l in lines_out if re.search(r"[a-zA-Z0-9]{2,}", l)]
    return "\n".join(filtered).strip()


def extract_resume_text_from_bytes(raw_bytes: bytes, filename: str = "") -> dict[str, str]:
    """Extract clean readable lines from .pdf, .docx, or .txt/.md resume files."""
    if not raw_bytes:
        return {"text": "", "warning": "Uploaded file is empty."}

    low_name = (filename or "").lower()
    is_docx = low_name.endswith(".docx") or raw_bytes[:4] == b"PK\x03\x04"
    is_pdf = low_name.endswith(".pdf") or raw_bytes[:4] == b"%PDF"

    if is_docx:
        try:
            import docx  # type: ignore

            document = docx.Document(io.BytesIO(raw_bytes))
            lines: list[str] = []
            for para in document.paragraphs:
                t = (para.text or "").strip()
                if t:
                    lines.append(t)
            for tbl in document.tables:
                for row in tbl.rows:
                    row_cells = [
                        (c.text or "").strip().replace("\n", " | ")
                        for c in row.cells
                        if (c.text or "").strip()
                    ]
                    if row_cells:
                        # Deduplicate merged adjacent table cells cleanly
                        deduped: list[str] = []
                        for val in row_cells:
                            if not deduped or deduped[-1] != val:
                                deduped.append(val)
                        lines.extend(deduped)
            joined = "\n".join(lines).strip()
            if len(joined) >= 10:
                return {"text": joined, "warning": ""}
        except Exception:
            pass

    if is_pdf:
        # Try pypdf first if installed in the environment, then pure-Python fallback
        try:
            import pypdf  # type: ignore

            reader = pypdf.PdfReader(io.BytesIO(raw_bytes))
            pages = [(page.extract_text() or "").strip() for page in reader.pages]
            joined = "\n".join(p for p in pages if p).strip()
            if len(joined) >= 15:
                return {"text": joined, "warning": ""}
        except Exception:
            pass

        extracted = _extract_pdf_text_pure(raw_bytes)
        if len(extracted) >= 15:
            return {"text": extracted, "warning": ""}

        # Scanned / outlined-font PDF OCR fallback when Gemini API key is configured
        try:
            import base64
            import requests  # type: ignore
            from config import settings  # type: ignore

            if getattr(settings, "GEMINI_API_KEY", "") and len(raw_bytes) <= 4 * 1024 * 1024:
                b64_pdf = base64.b64encode(raw_bytes).decode("ascii")
                resp = requests.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent",
                    params={"key": settings.GEMINI_API_KEY},
                    json={
                        "contents": [
                            {
                                "parts": [
                                    {
                                        "text": (
                                            "Extract ALL readable text verbatim from this resume PDF in clean plain text "
                                            "(preserve headings, skills, education, projects, experience, achievements, links, CGPA). "
                                            "Output only the extracted resume text without commentary or markdown fences."
                                        )
                                    },
                                    {"inline_data": {"mime_type": "application/pdf", "data": b64_pdf}},
                                ]
                            }
                        ],
                        "generationConfig": {"temperature": 0.0, "maxOutputTokens": 2048},
                    },
                    timeout=18,
                )
                if resp.ok:
                    cands = resp.json().get("candidates") or []
                    parts = (cands[0].get("content") or {}).get("parts") or [] if cands else []
                    ocr_text = "\n".join(p.get("text", "") for p in parts).strip()
                    if len(ocr_text) >= 15:
                        return {"text": ocr_text, "warning": ""}
        except Exception:
            pass

        return {
            "text": "",
            "warning": (
                "Could not extract selectable text from this PDF (it may be an image scan or custom font encoding). "
                "Please paste your resume text below so AMPRIORA can analyze every section."
            ),
        }

    # Plain text / markdown fallback
    decoded = raw_bytes.decode("utf-8", errors="ignore").strip()
    return {
        "text": decoded,
        "warning": "" if decoded else "Could not read text from this file. Paste resume text below.",
    }
