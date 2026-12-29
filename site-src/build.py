import json, sys, re, os, html as H
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from marks import mark
HERE=os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
R=os.path.dirname(HERE)
f=open('form.js').read()
tpl=open('index.tpl.html').read()
items=["AI Efficiency Review","Post-Quantum Readiness Review","Human is the loop","Negative Step Zero","Masquerade Party Protocol","SubtracToken Router","AIM","DAR","MarciAi","Tri-Two","RelAi Race","Post-Quantum Security","Quantum Subtraction Theory","PQC Lab","Tech When You're Ready","AI Without the Freakout","The Sentinel Ledger","The Hope Ledger","Robotics field support","CARE for JAJJA","Maine Revitalization Initiative"]
one=''.join(f'<span><b>&#9670;</b> {i.replace(chr(39),"&#39;")}</span>' for i in items)
tpl=tpl.replace('__TICKER__',one+one)
tpl=tpl.replace("Our post-quantum cryptography lab checks SAS code against NIST's post-quantum standards every morning.","Our post-quantum cryptography lab runs automated checks across SAS code repositories every morning.")
tpl=tpl.replace("SAS methods for testing AI agents against each other and against disguised inputs before they reach production.","SAS's own named methods, each built to solve a specific problem in how AI systems are designed and checked.")
import bella_lines
tpl=tpl.replace('__FORMJS__',f).replace('__STEWARDJS__',open('steward.js').read().replace('__BELLA_AUDIO__',json.dumps(bella_lines.manifest(),ensure_ascii=False).replace('</','<\\/')))
g=open('globe.tpl.js').read().replace('__MASKS__',json.dumps(json.load(open('land.json'))))
tpl=tpl.replace('__GLOBEJS__',g)
tpl=tpl.replace('__HOMECSS__',open('home.base.css').read())
# FAQ structured data from the visible FAQ
qa=re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>',tpl)
def plain(x): return H.unescape(re.sub(r'<[^>]+>','',x))
faq={"@type":"FAQPage","mainEntity":[{"@type":"Question","name":plain(q),"acceptedAnswer":{"@type":"Answer","text":plain(a)}} for q,a in qa]}
tpl=tpl.replace('__FAQLD__',json.dumps(faq,ensure_ascii=False))
tpl=mark(tpl)
os.makedirs(R+'/assets',exist_ok=True)
open(R+'/assets/sas.css','w').write(open('site.css').read())
assert '__' not in tpl.replace('__proto__','')
open(R+'/index.html','w').write(tpl)
print('ok',len(tpl))
