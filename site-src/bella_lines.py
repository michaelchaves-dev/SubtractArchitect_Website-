"""Bella's recorded voice: list every scripted line with a stable file name.

python3 site-src/bella_lines.py            # print id<TAB>text for recording
python3 site-src/bella_lines.py --manifest # JSON {text: "/media/bella/<id>.mp3"} for files that exist

Each file name is a hash of the line's exact text, so editing a line simply falls back to the
device voice until that line is recorded again.
"""
import hashlib, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
AUDIO_DIR = os.path.join(ROOT, 'media', 'bella')

def lines():
    src = open(os.path.join(HERE, 'steward.js'), encoding='utf-8').read()
    out = []
    for block in re.findall(r'say: \[(.*?)\]', src):
        for m in re.finditer(r'"((?:[^"\\]|\\.)*)"', block):
            t = json.loads('"' + m.group(1) + '"')
            if t not in out:
                out.append(t)
    return out

# Changing the voice or its settings? Change VOICE_TAG too: every line then gets a new file name,
# the recorder records them all, and the old files are removed once the new ones exist.
VOICE_TAG = 'isla-v4-s40'

def line_id(text):
    return 'b-' + hashlib.sha256((VOICE_TAG + '\n' + text).encode('utf-8')).hexdigest()[:12]

def manifest():
    m = {}
    for t in lines():
        f = line_id(t) + '.mp3'
        if os.path.exists(os.path.join(AUDIO_DIR, f)):
            m[t] = '/media/bella/' + f
    return m

if __name__ == '__main__':
    if '--manifest' in sys.argv:
        print(json.dumps(manifest(), ensure_ascii=False, indent=1))
    else:
        for t in lines():
            print(line_id(t) + '\t' + t)
