"""Voice audition for MarciAi (branch-only; not part of the site build).

Searches the ElevenLabs voice library for older female Scottish and Irish voices, saves each
candidate's free preview clip, then records ONE short Marci greeting per shortlisted voice so
they can be compared on the same words. Credit use is capped by MAX_TTS (default 7 clips,
about 150 characters each, roughly 1,000 credits in total).
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

API = 'https://api.elevenlabs.io'
KEY = os.environ.get('ELEVENLABS_API_KEY', '').strip()
OUT = os.environ.get('OUT_DIR', 'audition-out')
MAX_TTS = int(os.environ.get('MAX_TTS', '7'))
GREETING = ("Hi, welcome to Subtract Architect Studios. I'm Marci, your AI assistant. "
            "Take your time, and tell me what you're looking for.")
CALM = ['calm', 'sooth', 'gentle', 'warm', 'soft', 'kind', 'motherly', 'grandmother', 'granny',
        'mature', 'older', 'elderly', 'comfort', 'relax', 'reassur', 'friendly', 'natural']
BAD = ['angry', 'villain', 'witch', 'evil', 'shout', 'raspy', 'horror', 'drunk', 'cartoon', 'creepy']

def req(method, path, body=None, raw=False, extra=None):
    data = json.dumps(body).encode() if body is not None else None
    h = {'xi-api-key': KEY, 'Content-Type': 'application/json',
         'Accept': 'audio/mpeg' if raw else 'application/json'}
    r = urllib.request.Request(API + path, data=data, method=method, headers=h)
    with urllib.request.urlopen(r, timeout=120) as resp:
        b = resp.read()
    return b if raw else json.loads(b or b'{}')

def search(accent=None, age=None, term=None):
    p = {'page_size': 50, 'gender': 'female', 'sort': 'cloned_by_count'}
    if accent: p['accent'] = accent
    if age: p['age'] = age
    if term: p['search'] = term
    q = urllib.parse.urlencode(p)
    try:
        return req('GET', '/v1/shared-voices?' + q).get('voices', [])
    except urllib.error.HTTPError as e:
        print(f'search {accent}/{age}: HTTP {e.code} {e.read()[:300]!r}')
        return []

def score(v):
    text = ' '.join(str(v.get(k) or '') for k in ('name', 'description', 'descriptive', 'use_case')).lower()
    s = sum(3 for w in CALM if w in text) - sum(10 for w in BAD if w in text)
    s += {'old': 6, 'middle_aged': 2}.get(v.get('age'), 0)
    s += min(v.get('cloned_by_count') or 0, 5000) / 1000.0
    if v.get('use_case') in ('conversational', 'narrative_story', 'informative_educational', 'entertainment_tv'):
        s += 1
    return round(s, 2)

def picks():
    """Extra round: record only the voices named in picks.txt (name|voice_id|accent per line)."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'picks.txt')
    if not os.path.exists(path):
        return False
    os.makedirs(os.path.join(OUT, 'greeting'), exist_ok=True)
    rows = [l.strip().split('|') for l in open(path) if l.strip() and not l.startswith('#')]
    text = os.environ.get('PICK_TEXT') or GREETING
    models = ('eleven_v4', 'eleven_v3', 'eleven_multilingual_v2')
    results = []
    for n, row in enumerate(rows[:MAX_TTS], start=int(os.environ.get('PICK_START', '7'))):
        name, vid, acc = row[:3]
        stab = float(row[3]) if len(row) > 3 else 0.6
        style = float(row[4]) if len(row) > 4 else 0.15
        clip = f"{n:02d}-{acc}-{slug(name)}-s{int(stab*100)}"
        status = tts(clip, vid, text, models, {'stability': stab, 'similarity_boost': 0.75, 'style': style,
                                               'use_speaker_boost': True})
        results.append({'clip': clip, 'voice_id': vid, 'status': status})
        print(f'{clip}: {status}')
        time.sleep(0.5)
    with open(os.path.join(OUT, 'results-picks.json'), 'w') as f:
        json.dump({'greeting': GREETING, 'results': results}, f, indent=1)
    return True

def main():
    if not KEY:
        sys.exit('ELEVENLABS_API_KEY is not set')
    if picks():
        return
    os.makedirs(os.path.join(OUT, 'previews'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'greeting'), exist_ok=True)
    seen, cands = set(), []
    queries = []
    for accent in ('scottish', 'irish'):
        queries += [dict(accent=accent, age='old'), dict(accent=accent, age='middle_aged'), dict(accent=accent)]
        for t in ('older', 'grandmother', 'mature', 'elderly', 'calm', 'soothing'):
            queries.append(dict(term=f'{accent} {t}'))
    for qd in queries:
        for v in search(**qd):
            if v['voice_id'] in seen:
                continue
            text = ' '.join(str(v.get(k) or '') for k in ('name', 'accent', 'description', 'descriptive')).lower()
            acc = 'scottish' if 'scot' in text else 'irish' if 'irish' in text or 'ireland' in text else None
            other = any(w in text for w in ('german', 'japanese', 'american', 'australian', 'french', 'spanish', 'indian'))
            if not acc or other:
                continue
            seen.add(v['voice_id'])
            v['_accent'] = acc
            v['_score'] = score(v)
            cands.append(v)
    keep = ['name', 'voice_id', 'public_owner_id', 'accent', 'age', 'gender', 'use_case', 'description',
            'descriptive', 'cloned_by_count', 'usage_character_count_1y', 'free_users_allowed', 'rate',
            'notice_period', 'category', 'preview_url', 'verified_languages']
    cands.sort(key=lambda v: -v['_score'])
    with open(os.path.join(OUT, 'candidates.json'), 'w') as f:
        json.dump([{**{k: v.get(k) for k in keep}, 'search_accent': v['_accent'], 'score': v['_score']}
                   for v in cands], f, indent=1, default=str)
    print(f'{len(cands)} candidates')
    for v in cands[:40]:
        print(f"  cand | {v['_accent']} | {v.get('age')} | {v.get('name')} | {v.get('use_case')} | clones {v.get('cloned_by_count')} | score {v['_score']} | {str(v.get('description'))[:120]}")
    # shortlist: best 3 Scottish + best 3 Irish (Iona excluded; she is recorded separately as the baseline)
    short = []
    for accent in ('scottish', 'irish'):
        short += [v for v in cands if v['_accent'] == accent and not v.get('name', '').startswith('Iona')][:3]
    for i, v in enumerate(short, 1):
        print(f"{i}. {v.get('name')} | {v['_accent']} | {v.get('age')} | {v.get('use_case')} | score {v['_score']} | {str(v.get('description'))[:160]}")
        if v.get('preview_url'):
            try:
                with urllib.request.urlopen(v['preview_url'], timeout=60) as r, \
                        open(os.path.join(OUT, 'previews', f"{i:02d}-{v['_accent']}-{slug(v.get('name'))}.mp3"), 'wb') as f:
                    f.write(r.read())
            except Exception as e:
                print(f'   preview failed: {e}')
    # baseline: the current voice, Iona, from My Voices
    jobs = []
    for mv in req('GET', '/v1/voices').get('voices', []):
        if mv.get('name', '').startswith('Iona'):
            jobs.append(('00-baseline-iona', mv['voice_id'], None))
            break
    jobs += [(f"{i:02d}-{v['_accent']}-{slug(v.get('name'))}", v['voice_id'], v) for i, v in enumerate(short, 1)]
    results = []
    for name, vid, v in jobs[:MAX_TTS]:
        status = tts(name, vid)
        if status != 'ok' and v is not None:
            try:
                req('POST', f"/v1/voices/add/{v['public_owner_id']}/{vid}", {'new_name': v.get('name', 'Audition')[:60]})
                status = tts(name, vid) + ' (after add)'
            except urllib.error.HTTPError as e:
                status += f' / add HTTP {e.code}'
        results.append({'clip': name, 'voice_id': vid, 'status': status})
        print(f'{name}: {status}')
        time.sleep(0.5)
    with open(os.path.join(OUT, 'results.json'), 'w') as f:
        json.dump({'greeting': GREETING, 'results': results}, f, indent=1)

def tts(name, vid, text=None, models=('eleven_multilingual_v2', 'eleven_turbo_v2_5'), settings=None):
    last = 'no model tried'
    for model in models:
        try:
            audio = req('POST', f'/v1/text-to-speech/{vid}?output_format=mp3_44100_128',
                        {'text': text or GREETING, 'model_id': model,
                         'voice_settings': settings or {'stability': 0.6, 'similarity_boost': 0.75, 'style': 0.15}}, raw=True)
            print(f'   {name}: recorded with {model}')
            with open(os.path.join(OUT, 'greeting', name + '.mp3'), 'wb') as f:
                f.write(audio)
            return 'ok'
        except urllib.error.HTTPError as e:
            last = f'{model} HTTP {e.code} {e.read()[:200]!r}'
    return 'failed: ' + last

def slug(s):
    return ''.join(c if c.isalnum() else '-' for c in (s or 'voice').split(' - ')[0]).strip('-')[:30]

if __name__ == '__main__':
    main()
