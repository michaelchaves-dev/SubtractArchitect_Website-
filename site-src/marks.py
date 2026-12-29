"""Adds the ™ symbol to Subtract Architect Studios marks in visible page text.
Edit MARKS to add a name. When a registration is granted, move that name to
REGISTERED and it switches to ® everywhere on the next build."""
import re
MARKS = [
 "Subtract Architect Studios","SubtractArchitectStudios","SubtracToken Router","AI Inference Market",
 "AI Without the Freakout","The Sentinel Ledger","The Hope Ledger","Tech When You're Ready","Tech When You&#39;re Ready",
 "TecnoATuTiempo","Negative Step Zero","Masquerade Party Protocol","RelAi Race","Relay Race","Tri-Two","Tri-Two",
 "Engineering by Subtraction","Human is the loop","Intelligence by Subtraction","Quantum Subtraction Theory",
 "Quantum Ghost Subtraction Cipher","Mycelial","PQC Lab","SAS Steward","bellaOS","Systems Library",
 "AI Efficiency Review","Post-Quantum Readiness Review","Maine Revitalization Initiative","AIM",
 "Post-Quantum Security","MarciAi","Sentinel Security Control Plane","HouseVault-PQC","Ai-WoF","DAR",
]
REGISTERED = []
SKIP_TAGS = re.compile(r'(<script\b.*?</script>|<style\b.*?</style>|<title>.*?</title>|<textarea\b.*?</textarea>|<option\b.*?</option>|<[^>]+>)', re.S|re.I)
def _pat(names):
    names = sorted(names, key=len, reverse=True)
    # not followed by a mark already, a letter, or inside a longer word / URL-ish token
    return re.compile(r'(?<![\w.@/-])(' + '|'.join(re.escape(n) for n in names) + r')(?![\w™®-]|&trade;|&reg;|\.com)', re.I if False else 0)
def mark(html):
    pat = _pat(MARKS + REGISTERED)
    def sub(m):
        n = m.group(1)
        return n + ('®' if n in REGISTERED else '™')
    out = []
    for part in SKIP_TAGS.split(html):
        if not part: continue
        if part.startswith('<'): out.append(part)
        else: out.append(pat.sub(sub, part))
    return ''.join(out)


def apply_to_pages(root):
    """Re-mark every page. Run after editing MARKS or REGISTERED:
    python3 site-src/marks.py"""
    import glob, os
    for path in glob.glob(os.path.join(root, '**', 'index.html'), recursive=True):
        if '/node_modules/' in path or '/site-src/' in path: continue
        html = open(path).read()
        for n in REGISTERED:
            html = html.replace(n + '™', n + '®').replace(n + '&trade;', n + '&reg;')
        html = mark(html)
        open(path, 'w').write(html)
        print('marked', os.path.relpath(path, root))

if __name__ == '__main__':
    import os
    apply_to_pages(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
