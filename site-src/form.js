(function(){
  var TO = 'Michael@SubtractArchitect.com';
  function uuid(){ try { return crypto.randomUUID(); } catch(e){ return ''; } }
  // Builds a ready-to-send email with everything the visitor typed, used when the
  // site cannot deliver the request itself.
  function mailtoFor(form){
    var data = new FormData(form), lines = [], seen = {};
    var title = form.querySelector('[name=service]');
    data.forEach(function(v, k){
      if (k === 'website' || k === 'service' || k === 'submissionId' || !String(v).trim()) return;
      var name = k.replace(/_/g, ' ');
      if (seen[k]) { lines[seen[k]-1] += ', ' + v; return; }
      lines.push(name.charAt(0).toUpperCase() + name.slice(1) + ': ' + v); seen[k] = lines.length;
    });
    var subject = 'Website request: ' + (title && title.selectedIndex > 0 ? title.options[title.selectedIndex].text : (title && title.value ? title.value.replace(/-/g, ' ') : 'inquiry'));
    var href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
    return href.length > 1900 ? 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) : href;
  }
  var need = document.getElementById('need'), details = document.getElementById('details');
  var hints = {
    'ai-efficiency': 'Team size, monthly AI spend, tools you use today and your biggest pain point',
    'post-quantum-readiness': 'Systems in scope (web apps, APIs, VPN/TLS, stored data, vendors), your industry and what is driving this',
    'tri-two-evidence': 'Which AI system or workflow, decisions per month, your role and what prompted this',
    'router': 'Which AI providers you use, rough monthly AI spend and what you want to control',
    'training': 'Team size, how your team uses AI today and what you want them to learn',
    'consulting': 'What you are trying to achieve or build, timeline and budget range',
    'robotics': 'Manufacturer, integrator or operator; make, model and unit count; site location; urgency',
    'property-protection': 'Your role, the buildings and your concerns, and whether you want an assessment or a consultation',
    'newsletter': 'Which publications you want: AI Without the Freakout, The Sentinel Ledger, The Hope Ledger or all three',
    'pro-bono': 'The organization, what it does and the help it needs',
    'work-with-us': 'Your question, partnership idea or request'
  };
  function setNeed(v){ if (!need || !v || !hints[v]) return; need.value = v; details.placeholder = hints[v]; }
  window.sasSetNeed = setNeed;
  if (need) {
    need.addEventListener('change', function(){ details.placeholder = hints[need.value] || 'What you need and any details that help'; });
    try { setNeed(new URLSearchParams(location.search).get('need')); } catch(e){}
    document.querySelectorAll('[data-need]').forEach(function(a){
      a.addEventListener('click', function(){ setNeed(a.getAttribute('data-need')); setTimeout(function(){ need.focus({preventScroll:true}); }, 400); });
    });
  }
  document.querySelectorAll('form.f').forEach(function(form){
    var status = form.querySelector('.status'), btn = form.querySelector('button[type=submit]'), sid;
    form.addEventListener('input', function(){ sid = undefined; });
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      if (btn.disabled) return;
      var fields = new URLSearchParams(new FormData(form));
      sid = sid || uuid(); if (sid) fields.set('submissionId', sid);
      var label = btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
      status.className = 'status'; status.textContent = '';
      try {
        var res = await fetch(form.action, { method:'POST', body: fields });
        var text = (res.headers.get('content-type') || '').indexOf('text/plain') === 0 ? await res.text() : '';
        if (!res.ok) {
          var err = new Error(text || 'We could not send that automatically. Please email it to ' + TO + '.');
          err.fallback = res.status >= 500 || !text; throw err;
        }
        form.reset(); sid = undefined;
        status.className = 'status ok'; status.textContent = text || 'Thank you. Your request is in.';
      } catch (err) {
        status.className = 'status err'; status.textContent = err.message;
        if (err.fallback !== false) {
          var a = document.createElement('a');
          a.href = mailtoFor(form); a.textContent = ' Email this request instead';
          a.style.textDecoration = 'underline'; a.style.color = 'inherit';
          status.appendChild(a);
        }
      } finally { btn.disabled = false; btn.textContent = label; }
    });
  });
})();
