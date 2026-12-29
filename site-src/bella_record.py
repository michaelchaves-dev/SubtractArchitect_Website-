"""Record Bella's scripted lines with ElevenLabs (run by .github/workflows/bella-voice.yml).

Needs the repository secret ELEVENLABS_API_KEY (added by Michael, Dec 29). Records only lines that have no file yet in
media/bella, so a rerun costs nothing unless a line changed. Voice: Iona (Scottish, warm).
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bella_lines

API = 'https://api.elevenlabs.io'
KEY = os.environ.get('ELEVENLABS_API_KEY', '').strip()
VOICE_NAME = os.environ.get('BELLA_VOICE', 'Iona - Warm, Natural Scottish Female')
MODELS = ['eleven_v4', 'eleven_multilingual_v2']

def call(method, path, body=None, raw=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={'xi-api-key': KEY, 'Content-Type': 'application/json',
                                          'Accept': 'audio/mpeg' if raw else 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        b = r.read()
    return b if raw else json.loads(b or b'{}')

def find_voice():
    mine = call('GET', '/v1/voices').get('voices', [])
    for v in mine:
        if v.get('name', '').startswith(VOICE_NAME.split(' - ')[0]) and 'Scottish' in v.get('name', ''):
            return v['voice_id']
    q = urllib.parse.quote(VOICE_NAME)
    shared = call('GET', f'/v1/shared-voices?search={q}&page_size=10').get('voices', [])
    for v in shared:
        if v.get('name') == VOICE_NAME:
            call('POST', f"/v1/voices/add/{v['public_owner_id']}/{v['voice_id']}", {'new_name': VOICE_NAME})
            return v['voice_id']
    sys.exit(f'Voice not found: {VOICE_NAME}')

def main():
    if not KEY:
        print('::notice::ELEVENLABS_API_KEY is not set; nothing recorded.')
        return
    os.makedirs(bella_lines.AUDIO_DIR, exist_ok=True)
    todo = [(bella_lines.line_id(t), t) for t in bella_lines.lines()
            if not os.path.exists(os.path.join(bella_lines.AUDIO_DIR, bella_lines.line_id(t) + '.mp3'))]
    print(f'{len(todo)} line(s) to record')
    if not todo:
        return
    voice = find_voice()
    for lid, text in todo:
        audio = None
        for model in MODELS:
            try:
                audio = call('POST', f'/v1/text-to-speech/{voice}?output_format=mp3_44100_64',
                             {'text': text, 'model_id': model,
                              'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75}}, raw=True)
                break
            except urllib.error.HTTPError as e:
                print(f'{lid}: {model} failed with HTTP {e.code}')
        if not audio:
            sys.exit(f'Could not record {lid}')
        with open(os.path.join(bella_lines.AUDIO_DIR, lid + '.mp3'), 'wb') as f:
            f.write(audio)
        print(f'recorded {lid} ({len(audio)} bytes)')
        time.sleep(0.5)

if __name__ == '__main__':
    main()
