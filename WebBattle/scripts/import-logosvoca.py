"""Copy the current LogosVoca public catalog and its assigned words."""
import csv
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import urlopen

SITE = 'https://logosvoca.netlify.app/'
API = 'https://8jbpcsu7pf.execute-api.ap-northeast-2.amazonaws.com/v1'


def fetch_json(url):
    with urlopen(url, timeout=30) as response:
        return json.load(response)


def import_book(item):
    book_id = item['book_id']
    rows = fetch_json(f'{API}/books/{quote(book_id, safe="")}/words')['words']
    if not rows and item.get('words_csv_url'):
        url = urljoin(SITE, item['words_csv_url'])
        parsed = urlsplit(url)
        if parsed.netloc != urlsplit(SITE).netloc or not parsed.path.startswith('/data/words/'):
            raise ValueError(f'Unexpected vocabulary URL for {book_id}')
        with urlopen(quote(url, safe=':/%'), timeout=30) as response:
            if response.headers.get_content_type() != 'text/html':
                rows = list(csv.DictReader(io.StringIO(response.read().decode('utf-8-sig'))))
    words = [{'eng': row['eng'].strip(), 'kor': row['kor'].strip()} for row in rows
             if row.get('eng', '').strip() and row.get('kor', '').strip()]
    return {'id': book_id, 'title': item['title'], 'words': words}


def main():
    catalog = fetch_json(f'{API}/books')
    items = catalog['books']
    with ThreadPoolExecutor(max_workers=12) as pool:
        books = list(pool.map(import_book, items))
    trees = []
    for category in catalog['categories']:
        branches = []
        ordered_groups = dict.fromkeys(item['group_id'] for item in items)
        order = {group_id: index for index, group_id in enumerate(ordered_groups)}
        for group in sorted(category['groups'], key=lambda group: order.get(group['group_id'], len(order))):
            ids = [item['book_id'] for item in group['items']]
            if ids:
                branches.append({'id': group['group_id'], 'title': group['group_title'], 'books': ids})
        if branches:
            trees.append({'id': category['category_id'], 'title': category['category_title'], 'branches': branches})
    assert {book['id'] for book in books} == {id for tree in trees for branch in tree['branches'] for id in branch['books']}
    target = Path(__file__).resolve().parents[1] / 'shared/logosvoca.json'
    target.write_text(json.dumps({'source': SITE, 'trees': trees, 'books': books},
                                 ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"{len(trees)} trees, {len(books)} leaves, {sum(bool(b['words']) for b in books)} playable")


if __name__ == '__main__':
    main()
