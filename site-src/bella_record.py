"""Record Bella's scripted lines with ElevenLabs (run by .github/workflows/bella-voice.yml).

Needs the repository secret ELEVENLABS_API_KEY (added by Michael, Dec 29). Records only lines that have no file yet in
media/bella, so a rerun costs nothing unless a line changed. Voice: Isla, natural take (Scottish, relaxed, warm),
picked by Michael on Dec 31 2026 from the voice audition; it replaced Iona.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bella_lines

API = 'https://api.elevenlabs.io'
KEY = os.environ.get('ELEVENLABS_API_KEY', '').strip()
VOICE_ID = os.environ.get('BELLA_VOICE_ID', 'h8eW5xfRUGVJrZhAFxqK')   # Isla - Youthful, Relaxed, and Warm (voice library)
MODELS = ['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2']
# The settings of the take Michael picked: looser stability gives natural pauses and changes of pace.
SETTINGS = {'stability': 0.40, 'similarity_boost': 0.75, 'style': 0.30, 'use_speaker_boost': True}

def call(method, path, body=None, raw=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={'xi-api-key': KEY, 'Content-Type': 'application/json',
                                          'Accept': 'audio/mpeg' if raw else 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        b = r.read()
    return b if raw else json.loads(b or b'{}')


def main():
    if not KEY:
        print('::notice::ELEVENLABS_API_KEY is not set; nothing recorded.')
        return
    os.makedirs(bella_lines.AUDIO_DIR, exist_ok=True)
    todo = [(bella_lines.line_id(t), t) for t in bella_lines.lines()
            if not os.path.exists(os.path.join(bella_lines.AUDIO_DIR, bella_lines.line_id(t) + '.mp3'))]
    print(f'{len(todo)} line(s) to record')
    if not todo:
        prune()
        return
    voice = VOICE_ID
    for lid, text in todo:
        audio = None
        for model in MODELS:
            try:
                audio = call('POST', f'/v1/text-to-speech/{voice}?output_format=mp3_44100_64',
                             {'text': text, 'model_id': model, 'voice_settings': SETTINGS}, raw=True)
                break
            except urllib.error.HTTPError as e:
                print(f'{lid}: {model} failed with HTTP {e.code}')
        if not audio:
            sys.exit(f'Could not record {lid}')
        with open(os.path.join(bella_lines.AUDIO_DIR, lid + '.mp3'), 'wb') as f:
            f.write(audio)
        print(f'recorded {lid} ({len(audio)} bytes)')
        time.sleep(0.5)
    prune()

def prune():
    """Remove recordings that no current line uses (old voice, edited lines). Runs only once every line has a file."""
    keep = {bella_lines.line_id(t) + '.mp3' for t in bella_lines.lines()}
    if not all(os.path.exists(os.path.join(bella_lines.AUDIO_DIR, f)) for f in keep):
        return
    for f in os.listdir(bella_lines.AUDIO_DIR):
        if f.endswith('.mp3') and f not in keep:
            os.remove(os.path.join(bella_lines.AUDIO_DIR, f))
            print(f'removed old recording {f}')

if __name__ == '__main__':
    main()
