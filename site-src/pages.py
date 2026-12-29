import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from marks import mark
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAL = 'https://calendly.com/michaelfchaves/subtract-architect-studios-30-minute-fit-call'

HEADER = '''<header class="bar">
  <nav class="wrap" aria-label="Primary">
    <a class="brand" href="/" aria-label="Subtract Architect Studios home">
      <img src="/media/sas-mark-gold.png" alt="" width="300" height="350">
      <span class="wm"><b>SAS</b><span>SUBTRACT ARCHITECT STUDIOS&trade;</span></span>
    </a>
    <div class="links">
      <a href="/#approach">Approach</a>
      <a href="/#services">Services</a>
      <a href="/#post-quantum">Post-Quantum</a>
      <a href="/#work">Work</a>
      <a href="/#methods">Methods</a>
      <a href="/library/">Library</a>
      <a href="/#founder">About</a>
    </div>
    <a class="cta" href="%s" target="_blank" rel="noopener noreferrer">Book a consultation</a>
  </nav>
</header>''' % CAL

FOOTER = '''<footer>
  <div class="wrap">
    <div class="cols">
      <div>
        <a class="brand" href="/" aria-label="Subtract Architect Studios home"><img src="/media/sas-mark-gold.png" alt="" width="300" height="350"><span class="wm"><b>SAS</b><span>SUBTRACT ARCHITECT STUDIOS&trade;</span></span></a>
        <p style="margin:14px 0 0">Intelligence by Subtraction.<br>Concord, New Hampshire</p>
      </div>
      <div><h4>Explore</h4><div class="list"><a href="/#approach">Approach</a><a href="/#services">Services</a><a href="/#post-quantum">Post-Quantum</a><a href="/#work">Work</a><a href="/#research">Research</a><a href="/library/">Systems Library</a><a href="/property-protection/">Property Protection</a></div></div>
      <div><h4>Publications and learning</h4><div class="list"><a href="https://subtractionarchitect.substack.com" target="_blank" rel="noopener">AI Without the Freakout</a><a href="/#learn">The Sentinel Ledger</a><a href="/#learn">The Hope Ledger</a><a href="https://techwhenyoureready.com" target="_blank" rel="noopener">Tech When You're Ready</a><a href="https://aiinferencemarket.com" target="_blank" rel="noopener">AIInferenceMarket.com</a><a href="https://joaoslist.com" target="_blank" rel="noopener noreferrer">João's List member</a></div></div>
      <div><h4>Contact</h4><div class="list"><a href="mailto:Michael@SubtractArchitect.com">Michael@SubtractArchitect.com</a><a href="tel:+16172300760">617-230-0760</a><a href="%s" target="_blank" rel="noopener noreferrer">Book a 30-minute fit call</a></div></div>
    </div>
    <div class="legal">
      <p>&copy; 2026 Michael F. Chaves / Subtract Architect Studios. All rights reserved. All content, software, methods and designs on this site are original works of Subtract Architect Studios.</p>
      <nav aria-label="Legal"><a href="/privacy/">Privacy</a><a href="/site-index/">Site index</a><a href="/sitemap.xml">XML sitemap</a></nav>
    </div>
  </div>
</footer>''' % CAL

def page(path, title, desc, body, extra_head=''):
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="https://www.subtractarchitect.com/{path}">
<link rel="icon" type="image/png" href="/media/sas-mark-gold.png">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://www.subtractarchitect.com/{path}">
<meta property="og:image" content="https://www.subtractarchitect.com/media/sas-og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/media/fonts/instrument-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/sas.css">
{extra_head}<script defer src="/_vercel/insights/script.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{HEADER}
<main id="main">
{body}
</main>
{FOOTER}
</body>
</html>
'''
    html = mark(html)
    os.makedirs(os.path.join(R, path), exist_ok=True)
    open(os.path.join(R, path, 'index.html'), 'w').write(html)
    return html

PRIVACY = '''<section class="page-hero"><div class="wrap">
  <p class="crumbs"><a href="/">Home</a> / Privacy</p>
  <p class="eyebrow">Privacy notice</p>
  <h1>Your information, <em>handled with care.</em></h1>
  <p class="lede">What this site collects, why, and what you can ask us to do with it. Last updated December 29, 2026.</p>
</div></section>
<section class="sec" style="padding-top:48px"><div class="wrap prose">
  <p class="callout">This notice describes how SubtractArchitect.com works today. It is pending review by our attorney and may be updated. It is not legal advice.</p>

  <h2>Who we are</h2>
  <p>SubtractArchitect.com is run by Michael F. Chaves, doing business as Subtract Architect Studios, Concord, New Hampshire, United States. For any privacy question or request, email <a href="mailto:Michael@SubtractArchitect.com">Michael@SubtractArchitect.com</a> or call <a href="tel:+16172300760">617-230-0760</a>.</p>

  <h2>What we collect</h2>
  <h3>When you send a request</h3>
  <p>The request form asks for what you're interested in, your name, your email and a description of what you need. Your company, phone number and a few topic questions, such as team size or monthly AI spend, are optional. We ask you not to include passwords, keys or confidential data.</p>
  <h3>When you visit</h3>
  <p>We use Vercel Web Analytics to count page views and see which pages are useful. It does not use cookies and does not identify you personally. Our hosting provider, Vercel, also keeps standard server logs, such as IP address, browser type and time of visit, to run and protect the site.</p>
  <p>To stop automated spam, the form briefly checks how many requests come from the same IP address. That count is held in memory for about ten minutes and is not saved with your request.</p>
  <h3>When you use Bella, our on-page guide</h3>
  <p>Bella, our automated on-page guide, runs entirely in your browser. If you turn on her voice, your own device reads the replies aloud. Nothing you type to her is sent to us or to anyone else. Your browser remembers, for the current visit only, that the Steward has already greeted you.</p>

  <h2>How we use it</h2>
  <ul>
    <li>To read and answer your request, and to follow up about the work you asked about.</li>
    <li>To keep a private backup copy of each request, so nothing is lost if an email fails.</li>
    <li>To understand which pages help visitors, in aggregate.</li>
    <li>To keep the site secure and free of spam.</li>
  </ul>
  <p>We do not sell your information, rent it or share it for advertising.</p>

  <h2>Who handles it for us</h2>
  <ul>
    <li><strong>Vercel</strong> hosts the site, runs the form and stores the private backup copy of requests.</li>
    <li><strong>Hostinger</strong> provides the email service that delivers your request to Michael.</li>
    <li><strong>Calendly</strong> handles bookings if you choose to schedule a consultation. Its own privacy policy applies on its pages.</li>
  </ul>
  <p>Links to other sites, such as Substack, GitHub, Zenodo or our project sites, follow those sites' own privacy policies.</p>

  <h2>How long we keep it</h2>
  <p>We keep requests and related email for as long as we need them to answer you, do the work and keep normal business records. You can ask us to delete your request at any time.</p>

  <h2>Your choices</h2>
  <p>You can ask to see, correct or delete the information you sent us, or ask us not to contact you again. Email <a href="mailto:Michael@SubtractArchitect.com">Michael@SubtractArchitect.com</a> and we'll respond within a reasonable time. Depending on where you live, you may have additional rights under local law.</p>

  <h2>Security</h2>
  <p>The site uses HTTPS everywhere, a strict content security policy and no third-party scripts beyond Vercel's own analytics. Form secrets are kept in our hosting environment and never in the page. No system is perfectly secure, so please share an overview only.</p>

  <h2>Children</h2>
  <p>This site is for businesses and adults. We do not knowingly collect information from children under 13.</p>

  <h2>Changes</h2>
  <p>If we change this notice, we'll update the date at the top of this page.</p>

  <h2>Copyright and trademarks</h2>
  <p>&copy; 2026 Michael F. Chaves / Subtract Architect Studios. All rights reserved. Subtract Architect Studios, the SA logo, SubtracToken Router, AI Inference Market, bellaOS, AI Without the Freakout, The Sentinel Ledger, The Hope Ledger, Tech When You're Ready, Intelligence by Subtraction, Human is the loop, Engineering by Subtraction, Negative Step Zero, Masquerade Party Protocol, Relay Race, RelAi Race, Tri-Two, Post-Quantum Security, Quantum Subtraction Theory, Quantum Ghost Subtraction Cipher, Mycelial, PQC Lab, DAR, Ai-WoF, MarciAi, Sentinel Security Control Plane, HouseVault-PQC and SAS Steward are trademarks of Michael F. Chaves / Subtract Architect Studios. Other names and logos, including João's List, belong to their owners.</p>
</div></section>'''

INDEX = '''<section class="page-hero"><div class="wrap">
  <p class="crumbs"><a href="/">Home</a> / Site index</p>
  <p class="eyebrow">Site index</p>
  <h1>Everything on <em>SubtractArchitect.com.</em></h1>
  <p class="lede">Every page and section of the site, in one place.</p>
</div></section>
<div class="wrap toc">
  <section><h2>Start here</h2><ul>
    <li><a href="/">Home</a><small>Intelligence by Subtraction</small></li>
    <li><a href="/#approach">The private engagement</a><small>Consult, assess, build, support</small></li>
    <li><a href="%s" target="_blank" rel="noopener noreferrer">Book a 30-minute fit call</a><small>30 minutes with Michael</small></li>
    <li><a href="/#contact">Send a request</a><small>Reply within 2 business days</small></li>
    <li><a href="/#faq">Common questions</a></li>
  </ul></section>
  <section><h2>Services</h2><ul>
    <li><a href="/#services">All services</a></li>
    <li><a href="/#contact" data-need="ai-efficiency">AI Efficiency Review</a><small>At zero cost to you</small></li>
    <li><a href="/#post-quantum">Post-Quantum Readiness Review</a><small>At zero cost to you</small></li>
    <li><a href="/#human">Human is the loop</a><small>How our AI systems decide</small></li>
    <li><a href="/property-protection/">Property Protection</a><small>Inspections for owners and managers</small></li>
  </ul></section>
  <section><h2>Work and products</h2><ul>
    <li><a href="/#work">Selected work</a></li>
    <li><a href="/#products">Programs</a><small>AIM, DAR, Ai-WoF, MarciAi, SubtracToken Router, Sentinel, HouseVault-PQC and more</small></li>
    <li><a href="/library/">Systems Library</a><small>70 repositories in 8 families</small></li>
    <li><a href="https://github.com/michaelchaves-dev" target="_blank" rel="noopener noreferrer">GitHub</a><small>Public repositories</small></li>
  </ul></section>
  <section><h2>Methods and research</h2><ul>
    <li><a href="/#methods">Our methods</a><small>Negative Step Zero, Masquerade Party Protocol, RelAi Race, Tri-Two and more</small></li>
    <li><a href="/#research">Research</a><small>Quantum and post-quantum work</small></li>
    <li><a href="https://zenodo.org/records/25092730" target="_blank" rel="noopener">Negative Step Zero on Zenodo</a></li>
    <li><a href="https://zenodo.org/records/25094016" target="_blank" rel="noopener">Tri-Two on Zenodo</a></li>
    <li><a href="https://zenodo.org/records/25093919" target="_blank" rel="noopener">Post-Quantum Security on Zenodo</a></li>
  </ul></section>
  <section><h2>Publications and learning</h2><ul>
    <li><a href="https://subtractionarchitect.substack.com" target="_blank" rel="noopener">AI Without the Freakout</a></li>
    <li><a href="/#learn">The Sentinel Ledger</a></li>
    <li><a href="/#learn">The Hope Ledger</a></li>
    <li><a href="https://techwhenyoureready.com" target="_blank" rel="noopener">Tech When You're Ready</a></li>
    <li><a href="https://tecnoatutiempo.com" target="_blank" rel="noopener" lang="es">TecnoATuTiempo.com</a></li>
  </ul></section>
  <section><h2>About and legal</h2><ul>
    <li><a href="/#founder">About Michael F. Chaves</a></li>
    <li><a href="/#work">Community and pro bono</a></li>
    <li><a href="/privacy/">Privacy notice</a></li>
    <li><a href="/sitemap.xml">XML sitemap</a><small>For search engines</small></li>
  </ul></section>
</div>''' % CAL

if __name__ == '__main__':
    page('privacy/', 'Privacy notice | Subtract Architect Studios', 'How SubtractArchitect.com handles the information you send through its request form, analytics and Bella, the on-page guide.', PRIVACY)
    page('site-index/', 'Site index | Subtract Architect Studios', 'Every page and section of SubtractArchitect.com in one place.', INDEX)
    print('pages ok')
