"""Import the owner's publicly served vocabulary; no student/admin/account data."""
import concurrent.futures
import csv
import io
import json
from pathlib import Path
import unicodedata
from urllib.parse import quote, urljoin, urlparse
from urllib.request import urlopen

BASE = 'https://logosvoca.netlify.app/'

def rows(url):
    with urlopen(url, timeout=30) as response:
        return list(csv.DictReader(io.StringIO(response.read().decode('utf-8-sig'))))

def book(row):
    url = urljoin(BASE, row['words_csv_url'])
    if urlparse(url).netloc != urlparse(BASE).netloc or not urlparse(url).path.startswith('/data/words/'):
        raise ValueError('Unexpected public word data path')
    words = []
    for item in rows(quote(url, safe=':/')):
        eng, kor = item.get('eng', '').strip(), item.get('kor', '').strip()
        if eng and kor:
            words.append({'eng': unicodedata.normalize('NFC', eng), 'kor': unicodedata.normalize('NFC', kor)})
    if not words:
        raise ValueError('Empty word book')
    return {'id': unicodedata.normalize('NFC', row['book_id']), 'title': unicodedata.normalize('NFC', row['title']), 'words': words}

if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        books = list(pool.map(book, rows(BASE + 'data/books.csv')))
    target = Path(__file__).resolve().parents[1] / 'public/learning/logosvoca.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps({'source': BASE, 'books': books}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'Imported {len(books)} books / {sum(len(b["words"]) for b in books)} words')
