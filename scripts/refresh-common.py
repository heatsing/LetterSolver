"""Reproduce the ordered English suggestions. Not needed for regular builds.

Install wordfreq==3.1.1. See public/data/ATTRIBUTION.md for data credits,
license and changes. We distribute filtered spelling lists, no frequency scores.
"""
import gzip
import json
from importlib.metadata import version
from pathlib import Path

from wordfreq import top_n_list

root = Path(__file__).resolve().parents[1]
directory = root / 'public' / 'data'
assert version('wordfreq') == '3.1.1'
enable = set(gzip.decompress((root / 'data/enable1.txt.gz').read_bytes()).decode().splitlines())
extended = {word for length in range(2, 16)
            for word in json.loads((directory / f'words_{length}.json').read_text())}
blocked = ('fuck','shit','bitch','cunt','nigg','fagg','porn','dick','pussy','slut')
eligible = {word for word in enable & extended if not any(x in word for x in blocked)}
ranked = top_n_list('en', 200_000)
common = [word for word in ranked[:90_000] if word in eligible]
wide = [word for word in ranked if len(word) == 5 and word in eligible]
# A practice pool, not a prediction of any publisher's answer. Skip likely
# simple plurals without excluding words such as glass, chess, or grass.
practice = [w for w in common if len(w) == 5 and
            not (w.endswith('s') and not w.endswith('ss') and w[:-1] in enable)][:3000]

def save(filename, words):
    (directory / filename).write_text(json.dumps(words, separators=(',', ':')))
    print(filename, len(words))

for length in range(2, 16):
    save(f'words_common_{length}.json', [w for w in common if len(w) == length])
save('words_wordle_5.json', wide)
save('words_wordle_answers_5.json', practice)
