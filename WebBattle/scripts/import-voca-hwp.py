"""Import the numbered vocabulary tables from the supplied HWP 5 manuscripts.

Requires olefile. Run with the directory containing the eight source books.
"""
import argparse
import json
import re
import struct
import zlib
from pathlib import Path

import olefile

ROOT = Path(__file__).resolve().parents[1]
BOOKS = [
    ("초2", "캔디드", [200], [30]),
    ("초3", "펄라이트", [400, 600], [20, 20]),
    ("초4", "큐리어스", [800, 1000], [20, 20]),
    ("초5", "앰비셔스", [1200, 1400], [20, 20]),
    ("초6", "제너러스", [1600, 1800], [20, 20]),
    ("중1", "프라퍼", [2000, 2200, 2400], [20, 20, 20]),
    ("중2", "애큐러트", [2600, 2800, 3000], [20, 20, 20]),
    ("중3", "시그니피컨트", [3200, 3400, 3600], [20, 20, 20]),
]


def paragraphs(path):
    with olefile.OleFileIO(path) as document:
        flags = struct.unpack_from("<I", document.openstream("FileHeader").read(), 36)[0]
        if flags & 2:
            raise ValueError(f"Password protected manuscript: {path.name}")
        sections = sorted(
            (entry for entry in document.listdir() if entry[0] == "BodyText"),
            key=lambda entry: int(entry[1].removeprefix("Section")),
        )
        for section in sections:
            raw = document.openstream(section).read()
            if flags & 1:
                raw = zlib.decompress(raw, -15)
            cursor = 0
            while cursor < len(raw):
                header = struct.unpack_from("<I", raw, cursor)[0]
                cursor += 4
                tag, size = header & 1023, header >> 20
                if size == 4095:
                    size = struct.unpack_from("<I", raw, cursor)[0]
                    cursor += 4
                data = raw[cursor:cursor + size]
                cursor += size
                if tag == 67:
                    yield data.decode("utf-16le").strip("\r\n\0 ")


def read_chapters(path):
    text = list(paragraphs(path))
    headings = []
    for index, paragraph in enumerate(text):
        heading = re.match(r"^(\d+)\s*차\s*VOCA", paragraph, re.I)
        if heading:
            levels = [re.search(r"VOCA\s+(\d+)", row) for row in text[max(0, index - 12):index]]
            level = next((int(match[1]) for match in reversed(levels) if match), None)
            headings.append((index, level, int(heading[1])))
    for offset, (index, level, chapter) in enumerate(headings):
        end = headings[offset + 1][0] if offset + 1 < len(headings) else len(text)
        words = []
        for i in range(index + 1, end - 2):
            number, korean, english = text[i:i + 3]
            if number != str(len(words) + 1):
                continue
            if not re.search("[가-힣]", korean) or not re.search("[a-zA-Z]", english):
                continue
            if re.search("[가-힣]", english) or any(ord(c) < 32 for c in korean + english):
                continue
            words.append({"eng": english, "kor": korean})
            if len(words) == 20:
                break
        if len(words) != 20 or not level:
            raise ValueError(f"{path.name}: VOCA {level}, chapter {chapter}: {len(words)} rows")
        yield level, chapter, words


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    target = ROOT / "shared/logosvoca.json"
    catalog = json.loads(target.read_text(encoding="utf-8"))
    books = {book["id"]: book for book in catalog["books"]}
    imported = 0
    for grade, name, levels, chapters in BOOKS:
        paths = sorted(args.directory.glob(f"{grade} {name}*.hwp"))
        if len(paths) != 1:
            raise ValueError(f"Expected one manuscript for {grade} {name}: {paths}")
        rows = list(read_chapters(paths[0]))
        expected = [(level, chapter) for level, count in zip(levels, chapters) for chapter in range(1, count + 1)]
        if [(level, chapter) for level, chapter, _ in rows] != expected:
            raise ValueError(f"Unexpected chapter order in {paths[0].name}")
        tree = next(tree for tree in catalog["trees"] if tree["title"] == ("초등 VOCA" if grade.startswith("초") else "중등 VOCA"))
        for level in levels:
            branch_id = f"voca-{level}-{name}-{grade}"
            branch = next((branch for branch in tree["branches"] if branch["id"] == branch_id), None)
            if branch is None:
                branch = {"id": branch_id, "title": "", "books": []}
                tree["branches"].append(branch)
            branch["title"] = f"VOCA {level} ({grade})"
            new_ids = []
            for row_level, chapter, words in rows:
                if row_level != level:
                    continue
                book_id = f"{branch_id}-voca-{level}-{chapter}차"
                books[book_id] = {"id": book_id, "title": f"VOCA {level} ({chapter}차)", "words": words}
                new_ids.append(book_id)
                imported += len(words)
            branch["books"] = new_ids
        print(f"{grade} {name}: {len(rows)} chapters, {len(rows) * 20} rows")
        tree["branches"].sort(key=lambda branch: int(re.search(r"VOCA (\d+)", branch["title"])[1]) if re.search(r"VOCA (\d+)", branch["title"]) else 99999)
    referenced = [book_id for tree in catalog["trees"] for branch in tree["branches"] for book_id in branch["books"]]
    if len(referenced) != len(set(referenced)) or imported != 7400:
        raise ValueError("Unexpected manuscript count or duplicate book ID")
    catalog["books"] = [books[book_id] for book_id in referenced]
    target.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Imported {imported} manuscript words; {len(referenced)} total chapters")


if __name__ == "__main__":
    main()
