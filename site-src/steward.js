(function(){
  /* Bella, the SAS on-page guide (formerly the SAS Steward): scripted. No network calls; replies come from this page.
     The avatar sits in [data-avatar-slot]; call SASSteward.setAvatar(element) to swap in a
     video or live avatar later without touching the rest. */
  var panel = document.getElementById('steward'), launch = document.getElementById('stLaunch');
  if (!panel || !launch) return;
  var log = document.getElementById('stLog'), quick = document.getElementById('stQuick');
  var form = document.getElementById('stForm'), text = document.getElementById('stText');
  var av = document.getElementById('stAvatar'), voiceBtn = document.getElementById('stVoice');
  var KEY = 'sasSteward', DELAY = 20000, started = false, voiceOn = false;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function store(k, v){ try { if (v === undefined) return sessionStorage.getItem(KEY + k); sessionStorage.setItem(KEY + k, v); } catch(e){ return null; } }

  var T = {
    hello: { say: ["Hi, welcome to Subtract Architect Studios. I'm Bella from Subtract Studios, your automated guide.", "Can I help you find something? Pick a topic or type a question."] },
    costs: { keys: ['cost','spend','save','saving','cheap','budget','token','bill','expensive','efficien','llm','openai','chatgpt','claude','model'], say: ["Our AI Efficiency Review looks at what your team spends on AI and where it leaks: duplicate calls, oversized models and bloated prompts.", "It's at zero cost to you, and you keep the report."], need: 'ai-efficiency', go: 'Start an AI Efficiency Review' },
    quantum: { keys: ['quantum','pqc','post-quantum','encrypt','crypto','rsa','nist','harvest','cipher','security','secure'], say: ["Data copied today can be unlocked once quantum computers are strong enough. NIST plans to phase out today's public-key methods after 2030 and disallow them after 2035.", "Our Post-Quantum Readiness Review maps where you use encryption and what to move first, at zero cost to you."], need: 'post-quantum-readiness', go: 'Start a Readiness Review' },
    human: { keys: ['human','approval','approve','loop','governance','audit','evidence','tri-two','tri two','ternary','decision','compliance','risk'], say: ["At SAS, Human is the loop: a designated, credentialed human approves every action that carries risk.", "Our Tri-Two Evidence Assessment checks whether your AI decisions can be traced, explained and escalated to a person."], need: 'tri-two-evidence', go: 'Ask about a Tri-Two Assessment' },
    router: { keys: ['router','subtractoken','gateway','routing','api','endpoint'], say: ["SubtracToken Router gives you one endpoint for all your AI calls. It sends each task to the cheapest capable model, enforces hard budget caps and reports what you saved.", "It's in private beta. You can request access."], need: 'router', go: 'Request router access' },
    training: { keys: ['train','course','teach','learn','staff','team','workshop','literacy','class','senior','spanish','portuguese','language'], say: ["Tech When You're Ready for Teams is plain-language AI training and AI-use guidelines for your staff.", "For individuals, Tech When You're Ready is an eight-module course for adults 40 and older, in English, Spanish and Portuguese."], need: 'training', go: 'Plan training for my team' },
    news: { keys: ['newsletter','substack','freakout','hope','ledger','sentinel','scam','fraud','subscribe','news','email list','publication'], say: ["We publish three: AI Without the Freakout explains AI calmly, The Sentinel Ledger shows how AI-powered scams work and how to spot them, and The Hope Ledger tracks real progress in medicine and science.", "Leave your email and Michael will add you."], need: 'newsletter', go: 'Ask for the publications' },
    methods: { keys: ['method','masquerade','privacy','relay','relai','negative step','step 0','step zero','nsz','subtraction','engineering by','ternary','tritwo','tri-two','unknown'], say: ["SAS runs on its own methods: Engineering by Subtraction, Negative Step Zero, the Masquerade Party Protocol for privacy, RelAi Race for verified, lower-cost AI work, and the Tri-Two ternary layer.", "Post-Quantum Security and Quantum Subtraction Theory round out our practice and research. Three of our methods are published papers on Zenodo."], link: ['#methods', 'Show me the methods'] },
    programs: { keys: ['program','product','dar ',' dar','daily report','defi','marci','reception','sentinel security','sentinel control','housevault','password manager','bellaos','operator','wof'], say: ["Our top programs are AIM, the AI Inference Market, with DAR, its daily DeFi market report, plus AI Without the Freakout and the SubtracToken Router.", "In development we have the MarciAi reception stack, the Sentinel Security Control Plane and HouseVault-PQC, a zero-knowledge password manager."], link: ['#products', 'Show me the programs'] },
    community: { keys: ['pro bono','probono','nonprofit','non-profit','charity','community','jajja','maine','volunteer','donate'], say: ["We set time aside for pro bono work, like the website we built for the CARE for JAJJA Foundation in Uganda, and the Maine Revitalization Initiative.", "If you run a community project that needs web or technology help, tell us about it."], need: 'pro-bono', go: 'Suggest a community project' },
    robotics: { keys: ['robot','field','technician','maintenance','repair','service call'], say: ["We provide robotics field support and maintenance across New England for manufacturers, integrators and operators."], need: 'robotics', go: 'Request field support' },
    property: { keys: ['property','building','landlord','tenant','owner','real estate'], say: ["Property Protection helps owners and managers find risks in their buildings and operations."], need: 'property-protection', go: 'Ask about Property Protection' },
    build: { keys: ['build','custom','software','app','website','automation','automate','consult','integrat','develop'], say: ["We design programs and write software, from automations to full systems, and a human approves every change we ship."], need: 'consulting', go: 'Talk about a build' },
    research: { keys: ['research','qst','theory','paper','library','zenodo','scholar','published','aim','inference market'], say: ["We've published three papers on Zenodo: Negative Step Zero, Tri-Two and Post-Quantum Security. Our research also covers Quantum Subtraction Theory and a daily post-quantum lab, and AIM tracks what AI costs model by model."], link: ['#research', 'Show me the research'] },
    price: { keys: ['price','pricing','how much','fee','rate','quote','charge'], say: ["The private consultation and our Reviews are at zero cost to you. Build and support work is scoped and quoted after the Review, and Michael talks costs through with you directly before any work starts."], need: 'work-with-us', go: 'Ask Michael about pricing' },
    michael: { keys: ['michael','founder','who','person','talk','call','phone','contact','meet','human being','real person'], say: ["Michael F. Chaves founded SAS and works with every client one on one. You can book a private 30-minute fit call, or a quick 15-minute intro, at calendly.com/michaelfchaves, call 617-230-0760, or send a request here and he'll reply within 2 business days."], need: 'work-with-us', go: 'Send Michael a message' },
    fallback: { say: ["I don't have a good answer for that on this page, but Michael can answer it directly."], need: 'work-with-us', go: 'Send Michael a message' }
  };
  var MENU = [['costs','Lower our AI costs'],['quantum','Post-quantum readiness'],['training','Train my team'],['methods','How you work'],['programs','Our programs'],['michael','Talk to Michael']];

  // Voice: prefer a Scottish voice (Apple's Fiona) where the device has one, then a British English
  // voice, then the device default. Browser speech only: nothing is sent off the page.
  var voice = null;
  function pickVoice(){
    if (!('speechSynthesis' in window)) return;
    var vs = speechSynthesis.getVoices() || []; if (!vs.length) return;
    function lang(v){ return String(v.lang || '').toLowerCase().replace('_', '-'); }
    function find(f){ for (var i = 0; i < vs.length; i++) if (f(vs[i])) return vs[i]; return null; }
    var GB_F = /(fiona|kate|serena|stephanie|martha|libby|sonia|maisie|hazel|susan|uk english female)/i;
    voice = find(function(v){ return /fiona/i.test(v.name) || /scot|gbsct/.test(lang(v)) || /scottish/i.test(v.name); })
      || find(function(v){ return lang(v) === 'en-gb' && GB_F.test(v.name); })
      || find(function(v){ return lang(v) === 'en-gb'; })
      || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch(e){ speechSynthesis.onvoiceschanged = pickVoice; } }
  // Recorded lines (media/bella, listed at build time) play first; any line without a
  // recording falls back to the device voice above.
  var AUDIO = __BELLA_AUDIO__, aq = [], cur = null;
  function playNext(){
    if (cur || !aq.length) return;
    cur = new Audio(aq.shift());
    cur.onplay = function(){ av.classList.add('talk'); };
    cur.onended = cur.onerror = function(){ cur = null; if (!aq.length) av.classList.remove('talk'); playNext(); };
    var p = cur.play(); if (p && p.catch) p.catch(function(){ cur = null; aq = []; av.classList.remove('talk'); });
  }
  function hush(){
    aq = []; if (cur) { try { cur.pause(); } catch(e){} cur = null; }
    try { speechSynthesis.cancel(); } catch(e){}
    av.classList.remove('talk');
  }
  function speak(s){
    if (!voiceOn) return;
    if (AUDIO && AUDIO[s]) { aq.push(AUDIO[s]); playNext(); return; }
    if (!('speechSynthesis' in window)) return;
    try {
      if (!voice) pickVoice();
      var u = new SpeechSynthesisUtterance(s); u.rate = 1;
      if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'en-GB'; }
      u.onstart = function(){ av.classList.add('talk'); };
      u.onend = u.onerror = function(){ if (!speechSynthesis.speaking) av.classList.remove('talk'); };
      speechSynthesis.speak(u);
    } catch(e){}
  }
  function add(cls, s){
    var d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = s;
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  function say(lines, done){
    var i = 0;
    (function next(){
      if (i >= lines.length) { if (done) done(); return; }
      var t = document.createElement('div'); t.className = 'msg bot typing'; t.innerHTML = '<i></i><i></i><i></i>';
      log.appendChild(t); log.scrollTop = log.scrollHeight;
      if (!voiceOn) av.classList.add('talk');
      setTimeout(function(){
        t.remove(); if (!voiceOn) av.classList.remove('talk');
        add('bot', lines[i]); speak(lines[i]); i++; next();
      }, reduce ? 150 : Math.min(1400, 450 + lines[i].length * 9));
    })();
  }
  function chips(list){
    quick.textContent = '';
    list.forEach(function(c){
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c[1];
      b.addEventListener('click', function(){ add('me', c[1]); answer(c[0]); });
      quick.appendChild(b);
    });
    log.scrollTop = log.scrollHeight;
  }
  function actionButton(label, fn){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'st-go'; b.textContent = label;
    b.addEventListener('click', fn); log.appendChild(b); log.scrollTop = log.scrollHeight;
  }
  function goTo(need){
    if (window.sasSetNeed) window.sasSetNeed(need);
    close(false);
    var c = document.getElementById('contact'); if (c) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(function(){ var d = document.getElementById('details'); if (d) d.focus({ preventScroll: true }); }, reduce ? 50 : 700);
  }
  function answer(id){
    var t = T[id] || T.fallback; quick.textContent = '';
    say(t.say, function(){
      if (t.need) actionButton(t.go, function(){ goTo(t.need); });
      else if (t.link) actionButton(t.link[1], function(){ close(false); var el = document.querySelector(t.link[0]); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
      chips(MENU.filter(function(m){ return m[0] !== id; }).slice(0, 2).concat([['michael','Talk to Michael']]).filter(function(m, i, a){ return a.findIndex(function(x){ return x[0] === m[0]; }) === i; }));
    });
  }
  function match(q){
    q = ' ' + q.toLowerCase() + ' '; var best = 'fallback', score = 0;
    Object.keys(T).forEach(function(id){
      var s = 0; (T[id].keys || []).forEach(function(k){ if (q.indexOf(k) !== -1) s += k.length; });
      if (s > score) { score = s; best = id; }
    });
    return best;
  }
  function open(byUser){
    if (!panel.hidden) return;
    panel.hidden = false; launch.hidden = true; launch.setAttribute('aria-expanded', 'true');
    if (!started) { started = true; say(T.hello.say, function(){ chips(MENU); }); }
    if (byUser) setTimeout(function(){ text.focus({ preventScroll: true }); }, 60);
  }
  function close(byUser){
    panel.hidden = true; launch.hidden = false; launch.setAttribute('aria-expanded', 'false');
    hush();
    if (byUser !== false) store('', 'closed');
  }
  launch.addEventListener('click', function(){ open(true); });
  document.getElementById('stClose').addEventListener('click', function(){ close(true); launch.focus(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !panel.hidden) { close(true); launch.focus(); } });
  voiceBtn.addEventListener('click', function(){
    voiceOn = !voiceOn; voiceBtn.setAttribute('aria-pressed', String(voiceOn));
    if (!voiceOn) { hush(); }
    else { var last = log.querySelectorAll('.msg.bot'); if (last.length) speak(last[last.length - 1].textContent); }
  });
  form.addEventListener('submit', function(e){
    e.preventDefault(); var q = text.value.trim(); if (!q) return;
    text.value = ''; add('me', q); answer(match(q));
  });

  // Invite after about 20 seconds, once per visit, and never while someone is typing in the request form.
  // Adding ?bella to the address opens her straight away, even after she was closed (handy for testing).
  function invite(tries){
    if (store('') === 'closed' || started) return;
    var a = document.activeElement;
    if (a && a.closest && a.closest('#request') && tries < 4) { setTimeout(function(){ invite(tries + 1); }, 20000); return; }
    open(false);
  }
  if (/[?&]bella\b/.test(location.search) || location.hash === '#bella') { store('', ''); setTimeout(function(){ open(false); }, 400); }
  else if (store('') !== 'closed') setTimeout(function(){ invite(0); }, DELAY);

  window.SASSteward = {
    open: function(){ open(true); }, close: function(){ close(true); },
    setAvatar: function(el){ var core = av.querySelector('.core'); if (core && el) { core.textContent = ''; core.appendChild(el); } }
  };

  // Brand film: plays once when it scrolls into view; stays on its last frame.
  var film = document.getElementById('brandfilm');
  if (film && !reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting && e.intersectionRatio > .5) { var p = film.play(); if (p && p.catch) p.catch(function(){}); io.disconnect(); } });
    }, { threshold: [.5] });
    io.observe(film);
  }
})();
