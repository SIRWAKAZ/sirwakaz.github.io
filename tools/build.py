"""Build every page from one template. Case text comes from the frozen case pages in
../portfolio/content/legacy-pages (written in the previous round); nothing here invents content.
Run from the site root: python3 tools/build.py"""
import html, json, re
from pathlib import Path

LEGACY = Path('../portfolio/content/legacy-pages')
FACTS = {p['repo']: {'commits': p['commits']['value'], 'tests': p['testCases']['value']}
         for p in json.loads(Path('../portfolio/content/projects.json').read_text())}
EMAIL = 'princewakaz001@gmail.com'
GH = 'https://github.com/SIRWAKAZ/'
REBUILT = ('Rebuilt in December 2026 from the kind of systems I worked on during my internship at '
           'Cicosy Corporation. New code, no Cicosy code or data.')

# Order matters: .NET first for a .NET modernisation role.
P = [
 dict(slug='ledgerlift', name='LedgerLift', lang='.NET', outcome='Ported a .NET Framework supplier ledger to .NET 10. Two clerks can no longer overpay one invoice.',
      stack=['C#', '.NET 10', 'ASP.NET Core', 'PostgreSQL', 'Dapper'], url='ledgerlift · concurrency lab',
      walk=[(45, 46, 'Say why the lock is there', 'The comment states the rule: a second payment for the same invoice waits until this transaction ends.'),
            (47, 48, 'Lock before reading', 'SELECT … FOR UPDATE locks the invoice row inside the transaction, so the balance read next is the true one.'),
            (49, 49, 'Fail clearly', 'A missing invoice returns a named outcome instead of throwing.'),
            (50, 50, 'Leave a trace', 'The lab records the moment the lock is acquired, which is what the timeline on the lab page shows.')]),
 dict(slug='lantern', name='Lantern', lang='.NET', outcome='Turns an unfamiliar C# codebase into a searchable guide and checks every cited line against the source.',
      stack=['C#', '.NET 10', 'Roslyn'], url='lantern · codebase atlas',
      walk=[(37, 38, 'Was the file scanned?', 'A citation to a file Lantern never scanned is marked unverified, with the reason.'),
            (39, 40, 'Does the line exist?', 'A line number outside the file is also unverified. Nothing is silently dropped.'),
            (41, 41, 'Read the cited line', 'Only then is the line itself read, so the symbol check that follows works on real text.')]),
 dict(slug='tollgate', name='Tollgate', lang='Python', outcome='Records signed payment events once, and parks a refund that arrives before its payment.',
      stack=['Python', 'FastAPI', 'PostgreSQL', 'psycopg', 'pytest'], url='tollgate · event inspector',
      walk=[(73, 75, 'One transaction per job', 'The handler’s writes and the job’s state commit together, or not at all.'),
            (76, 77, 'Park or retry', 'A Park exception, such as a refund that arrived first, parks the job. Anything else is retried.'),
            (78, 78, 'Store little', 'Only a parked job keeps its message. Other failures store the exception name, not the payload.')]),
 dict(slug='procura', name='Procura', lang='Java', outcome='Keeps supplier bids sealed until closing, even from administrators.',
      stack=['Java 21', 'Spring Boot', 'Thymeleaf', 'PostgreSQL'], url='procura · three-way match', rebuilt=True,
      walk=[(54, 54, 'Judge at one instant', 'Each purchase is filtered by user, role and a single server time.'),
            (55, 55, 'Detach first', 'Detaching means the redaction below can never be written back to the database.'),
            (56, 56, 'Strip the values', 'Before closing, every bid value is replaced with null. The stored bid stays intact.')]),
 dict(slug='tenancy', name='Tenancy', lang='Java', outcome='Stops two leases from sharing a day with a database constraint, not a screen check.',
      stack=['Java 21', 'Spring Boot', 'Thymeleaf', 'PostgreSQL'], url='tenancy · tenant ledger', rebuilt=True, walk=[]),
 dict(slug='taskline', name='Taskline', lang='Java', outcome='Protects a board’s work-in-progress limit inside one transaction.',
      stack=['Java 21', 'Spring Boot', 'Thymeleaf', 'PostgreSQL'], url='taskline · portal revamp board', rebuilt=True,
      walk=[(140, 141, 'Lock the target column', 'Two moves into the last free slot cannot both pass, because the second waits for this lock.'),
            (142, 144, 'Stay inside the project', 'A column from another project is refused with a business rule message.'),
            (145, 146, 'Is this a real move?', 'Reordering within a column is not a new arrival.'),
            (148, 149, 'Check the limit only when needed', 'Only a change of column checks the limit, so a full column can still be reordered.')]),
 dict(slug='signalroom', name='Signalroom', lang='Java', outcome='Rejects AI summaries that mention numbers which are not in the input.',
      stack=['Java 21', 'Spring Boot', 'Thymeleaf', 'PostgreSQL'], url='signalroom · sales alert', rebuilt=True,
      walk=[(91, 91, 'Collect the allowed numbers', 'Dates and reference IDs are blanked first, so they cannot vouch for an invented figure.'),
            (92, 95, 'Scan the summary', 'Every number in the AI text is found and parsed.'),
            (96, 99, 'Report each stranger once', 'A number that is not in the input becomes a named problem, once per token.')]),
]
for p in P:
    p.update({k: FACTS[p['slug']][k] for k in ('commits', 'tests')})
TOTAL_TESTS = sum(p['tests'] for p in P)
TOTAL_COMMITS = sum(p['commits'] for p in P)

ICON_THEME = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z"/></svg>'
ICON_MENU = '<svg width="20" height="14" viewBox="0 0 20 14" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M0 1h20M0 7h20M0 13h20"/></svg>'
MARK = re.search(r'<svg aria-hidden="true".*?</svg>', (LEGACY / 'lantern.html').read_text(), re.S).group(0)
MARK = MARK.replace('preserveAspectRatio="none" ', '')


def esc(s):
    return html.escape(s, quote=True)


def head(title, desc, path, extra=''):
    url = 'https://sirwakaz.github.io/' + ('' if path == 'index.html' else path)
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="theme-color" content="#F6F6F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14110B" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="{url}">
<meta property="og:image" content="https://sirwakaz.github.io/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.classList.add('js');try{{const t=localStorage.getItem('kinetic-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}}catch{{}}</script>
<link rel="stylesheet" href="site.css">
<script defer src="site.js"></script>{extra}
</head>'''


def header(home):
    w = '' if home else 'index.html'
    return f'''<header class="top"><div class="bar">
<a class="brand" href="{w or '#top'}" aria-label="SIRWAKAZ, home">{MARK}</a>
<nav id="nav" class="nav" aria-label="Primary"><a href="{w}#work">Work</a><a href="{w}#about">About</a><a href="cv.pdf">CV</a><a href="#contact">Contact</a></nav>
<button class="jump" hidden aria-label="Ctrl K: search projects and sections">Ctrl K</button>
<div class="clock"><span class="dot" aria-hidden="true"></span><span><span class="city">Harare </span><time class="harare">CAT</time><span class="long"> · Available now</span></span></div>
<button id="theme" class="iconbtn" aria-label="Toggle dark mode">{ICON_THEME}</button>
<button id="menu" class="iconbtn" aria-controls="nav" aria-expanded="false" aria-label="Menu">{ICON_MENU}</button>
</div></header>'''


def hire(home):
    w = '' if home else 'index.html'
    return f'''<section class="hire" id="contact" aria-labelledby="hire-title"><div class="wrap">
<h2 class="title" id="hire-title">Hiring for payments or .NET work? I’m available now.</h2>
<p>I’m in Harare and can start full-time straight away. The quickest way to reach me is email.</p>
<div class="btns"><a class="btn primary magnetic" href="mailto:{EMAIL}">Email me</a><button class="btn" type="button" data-copy="{EMAIL}" hidden><span>Copy email</span></button><a class="btn" href="cv.pdf" download>Download CV ↓</a></div>
<div class="contacts"><a href="tel:+263782313279">+263 782 313 279</a><a href="tel:+263719898893">+263 719 898 893</a><a href="https://github.com/SIRWAKAZ">GitHub</a><a href="https://linkedin.com/in/prince-wakabikwa">LinkedIn</a></div>
</div></section>'''


def footer(home):
    return f'''<footer class="foot"><div class="wrap">
<span><span class="dot" aria-hidden="true" style="display:inline-block;margin-right:8px"></span>Harare <time class="harare">CAT</time> · Available now</span>
<a href="#top">Back to top ↑</a>
</div></footer>
<span class="sr" id="status" role="status"></span>
<dialog id="zoom" aria-label="Project screenshot"><button aria-label="Close preview">×</button><img alt=""></dialog>
<dialog id="palette" aria-label="Jump to"><div><input type="search" aria-label="Find a project or section" placeholder="Find a project or section"><button aria-label="Close search">×</button></div><div class="results">
<a href="index.html">Home<span>↗</span></a><a href="index.html#work">All work<span>↗</span></a><a href="index.html#method">How I work<span>↗</span></a><a href="index.html#evidence">Skills and evidence<span>↗</span></a><a href="index.html#about">Experience and education<span>↗</span></a><a href="cv.pdf">CV (PDF)<span>↗</span></a>
{''.join(f'<a href="{p["slug"]}.html">{p["name"]}<span>↗</span></a>' for p in P)}<p hidden>No matches. Try a project name.</p></div></dialog>
</body>
</html>
'''


def chips(stack):
    return '<div class="stack">' + ''.join(f'<span>{esc(s)}</span>' for s in stack) + '</div>'


def img(slug, alt, eager=False, cls='', sizes='(min-width: 1024px) 60vw, 92vw'):
    lazy = '' if eager else ' loading="lazy" decoding="async"'
    return (f'<img{cls} src="assets/slides/{slug}-1440.webp" srcset="assets/slides/{slug}-720.webp 720w, assets/slides/{slug}-1440.webp 1440w" '
            f'sizes="{sizes}" width="1440" height="900" alt="{esc(alt)}"{lazy}>')


SLIDES = {s['name']: s for s in json.loads(Path('tools/slides.json').read_text())}


# ---------------------------------------------------------------- home
def home():
    rail = f'''<div class="rail" role="group" aria-labelledby="rail-title">
<div class="railtop"><strong id="rail-title">One payment, end to end</strong><span class="muted"><span class="on-hover">Hover to pause · select a step to open the project</span><span class="on-touch">Tap a step to open the project</span></span></div>
<div class="nodes">
<a class="node" href="#work-tollgate"><h3>Provider</h3><small>Paynow-style test provider (PayLink)</small>
<div class="row v"><span>payment.succeeded</span></div><div class="row v"><span>USD 600.00</span><span>EFT 88213</span></div></a>
<div class="wire" aria-hidden="true"><span class="run"><i></i></span></div>
<a class="node" href="#work-tollgate"><span class="ghost" aria-hidden="true"></span><h3>Tollgate</h3><small>Python · webhook gateway</small>
<div class="row v"><span>Signature</span><span class="ok">✓ valid</span></div><div class="row v"><span>Same event again</span><span>ignored</span></div><span class="tag">Duplicate blocked</span></a>
<div class="wire" aria-hidden="true"><span class="run"><i></i></span></div>
<a class="node" href="#work-ledgerlift"><h3>LedgerLift</h3><small>.NET 10 · supplier ledger</small>
<div class="row v"><span>KHS-2041</span><span>1,240.50</span></div><div class="row v"><span>Payment</span><span>− 600.00</span></div><div class="row v"><strong>Now due</strong><strong id="due">640.50</strong></div></a>
</div>
<p class="caption"><span>Replay of seed data from my repos.</span><span>Tollgate and LedgerLift are separate projects, joined here to show the path.</span></p>
</div>'''

    slides, tabs, metas = [], [], []
    for k, p in enumerate(P):
        s = SLIDES[p['slug']]
        x, y = s['x'], s['y']
        shift = '-12%' if x < .25 else '-88%' if x > .75 else '-50%'
        below = ' below' if y < .22 else ''
        slides.append(f'''<figure class="slide{' on' if k == 0 else ''}" id="slide-{p['slug']}" role="tabpanel" aria-labelledby="tab-{p['slug']}" data-url="{esc(p['url'])}" style="--px:{x*100:.0f}%;--py:{y*100:.0f}%">
{img(p['slug'], p['name'] + ': ' + s['label'], eager=k == 0)}<figcaption class="note{below}" style="--shift:{shift}"><b>{esc(s['label'])}</b></figcaption></figure>''')
        tabs.append(f'<button class="tab" role="tab" id="tab-{p["slug"]}" aria-controls="slide-{p["slug"]}" aria-selected="{str(k == 0).lower()}" tabindex="{0 if k == 0 else -1}"><span class="fill"></span>{p["name"]}<small>{p["lang"]}</small></button>')
        metas.append(f'''<div class="meta" aria-hidden="{str(k != 0).lower()}"><h3>{p['name']}</h3><p>{esc(p['outcome'])}</p>{chips(p['stack'])}
<div class="links"><a href="{p['slug']}.html">Case study</a><a href="{GH}{p['slug']}">Code</a></div></div>''')

    items = []
    for k, p in enumerate(P):
        if p.get('rebuilt') and not P[k - 1].get('rebuilt'):
            items.append(f'<li class="rebuilt"><p><strong>Business systems.</strong> {REBUILT}</p></li>')
        items.append(f'''<li class="item" id="work-{p['slug']}"><span class="num">{k+1:02d}</span>
<h3><a href="{p['slug']}.html">{p['name']}</a></h3>
<div class="what"><p>{esc(p['outcome'])}</p>{chips(p['stack'])}</div>
<div class="links"><a href="{p['slug']}.html">Case study</a><a href="{GH}{p['slug']}">Code</a></div></li>''')
    peeks = ''.join(f'<img src="assets/slides/{p["slug"]}-720.webp" width="720" height="450" alt="" loading="lazy" decoding="async">' for p in P)

    legacy_home = Path('../portfolio/content/legacy-pages/index.html').read_text()
    method = re.search(r'<div class="steps">(.*?)</div></div></section>', legacy_home, re.S).group(1)
    method = re.sub(r'<a href="([^"]+)">([^<]+?) ↗</a>', r'<div class="links"><a href="\1">\2</a></div>', method)
    method = method.replace('href="#fix"', 'href="ledgerlift.html#demo"')
    evidence = re.search(r'<tbody>(.*?)</tbody>', legacy_home, re.S).group(1)
    evidence = re.sub(r'<td><a href="([a-z]+)\.html#source">Code ↗</a> <a href="([^"]+)">Test ↗</a></td>', lambda m: f'<td><div class="links"><a href="{GH}{m[1]}">Code</a><a href="{m[2]}">Test</a></div></td>', evidence)
    resume = re.search(r'<div class="resume">(.*?)</div></section>', legacy_home, re.S).group(1)
    resume = resume.replace('<span class="counter">17</span>', '17')

    body = f'''{head('Prince Wakabikwa — Software engineer, payments and .NET', 'Software engineer in Harare working on payments, .NET, Python and Java. Seven case studies with the code and tests behind them.', 'index.html',
        chr(10) + '<script>if(!matchMedia("(prefers-reduced-motion: reduce)").matches){const r=document.documentElement;r.classList.add("intro");requestAnimationFrame(()=>requestAnimationFrame(()=>r.classList.add("ready")));setTimeout(()=>r.classList.add("ready"),1500)}</script>'
        + chr(10) + '<script defer src="assets/gsap.min.js"></script><script defer src="assets/ScrollTrigger.min.js"></script><script defer src="home.js"></script>')}
<body class="home" id="top"><a class="skip" href="#main">Skip to content</a>
{header(True)}
<div class="ticker" role="status" aria-label="Latest commit"><b id="repo">LedgerLift</b><span id="message">Redesign the invoice list with overview and breakdown panels, and test the pages</span><time id="stamp" datetime="2026-12-15T14:00:16+02:00">updated 15 Dec 2026</time></div>
<main id="main">
<section class="hero" aria-labelledby="name"><div class="wrap">
<h1 id="name"><span class="line"><span>Prince</span></span> <span class="line"><span>Wakabikwa</span></span></h1>
<div class="under">
<div><p class="role">Software engineer — payments, .NET, Python, Java</p>
<p class="avail"><span class="dot" aria-hidden="true"></span>Available now · Harare, Zimbabwe</p>
<div class="btns"><a class="btn primary magnetic" href="#work">View work →</a><a class="btn magnetic" href="cv.pdf" download>Download CV ↓</a><a class="btn" href="mailto:{EMAIL}">Email</a></div></div>
{rail}
</div></div>
<div class="chips" role="group" aria-label="Technologies you can drag"><button class="chip" aria-describedby="hint">C#</button><button class="chip" aria-describedby="hint">Python</button><button class="chip" aria-describedby="hint">Java</button><button class="chip" aria-describedby="hint">PostgreSQL</button></div>
<span class="sr" id="hint">Space picks a chip up or drops it. Arrow keys move it. Escape puts it back.</span>
</section>

<section class="show" id="showcase" aria-labelledby="show-title"><div class="wrap grid">
<div class="side"><h2 class="title" id="show-title">The work, running.</h2>
<p class="lede">Seven systems. Each one stops a specific mistake before it costs money.</p>
<div class="metas">{''.join(metas)}</div></div>
<div class="stage"><div class="frame"><div class="chrome" aria-hidden="true"><i></i><i></i><i></i><span>{esc(P[0]['url'])}</span></div>
<div class="slides">{''.join(slides)}</div></div>
<div class="tabs" role="tablist" aria-label="Projects">{''.join(tabs)}</div>
<p class="hint"><span class="on-hover">Changes every 4 seconds. Hover to pause, arrow keys to step.</span><span class="on-touch">Changes every 4 seconds. Swipe or tap a project to switch.</span><span class="on-still">Select a project to switch. Arrow keys work too.</span></p></div>
</div></section>

<section class="band canvas" id="work" aria-labelledby="work-title"><div class="wrap">
<div class="worktop"><div><h2 class="title" id="work-title">All work.</h2><p class="lede">.NET first, then Python, then the Java systems.</p></div>
<div class="counts"><div><b data-count="{len(P)}">{len(P)}</b><span>repositories</span></div><div><b data-count="{TOTAL_TESTS}">{TOTAL_TESTS}</b><span>test cases</span></div><div><b data-count="{TOTAL_COMMITS}">{TOTAL_COMMITS}</b><span>commits</span></div></div></div>
<ol class="list">{''.join(items)}</ol>
</div><div class="peek" aria-hidden="true">{peeks}</div></section>

<section class="band surface" id="method" aria-labelledby="method-title"><div class="wrap">
<h2 class="title" id="method-title">Follow the evidence.</h2>
<div class="steps">{method}</div></div></section>

<section class="band canvas" id="evidence" aria-labelledby="evidence-title"><div class="wrap">
<h2 class="title" id="evidence-title">Check the work.</h2>
<table><thead><tr><th scope="col">Skill</th><th scope="col">Project</th><th scope="col">Evidence</th></tr></thead><tbody>{evidence}</tbody></table>
</div></section>

<section class="band surface" id="about" aria-labelledby="about-title"><div class="wrap">
<h2 class="title" id="about-title">About me.</h2>
<div class="resume">{resume}</div></div></section>
{hire(True)}
</main>
{footer(True)}'''
    Path('index.html').write_text(body)


# ---------------------------------------------------------------- case pages
def snippet(block, walk=None):
    """Old: <div class="snippet"><div>FILE · L37–41</div><pre tabindex="0"><code>…</code></pre></div>"""
    m = re.match(r'<div class="snippet"><div>(.*?)</div><pre tabindex="0"><code>(.*?)</code></pre></div>', block, re.S)
    label, code = m.groups()
    start = re.search(r'L(\d+)', label)
    start = start.group(1) if start else '1'
    box = (f'<div class="snippet"><div class="file">{label}</div><div class="scroller">'
           f'<pre tabindex="0" data-start="{start}" aria-label="Code excerpt, {esc(html.unescape(label))}"><code>{code}</code></pre></div></div>')
    if not walk:
        return box
    says = ''.join(f'<div class="say" data-lines="{a}-{b}"><b>{esc(t)}</b>{esc(d)}</div>' for a, b, t, d in walk)
    return f'<div class="walk"><div class="steps-col">{says}</div><div class="code">{box}</div></div>'


def case(k):
    p = P[k]
    src = (LEGACY / f"{p['slug']}.html").read_text()
    main = re.search(r'<main[^>]*>(.*?)</main>', src, re.S).group(1)
    kind = re.search(r'<p class="reference">(.*?)</p>', main).group(1)
    question = re.search(r'<h2>(.*?)</h2>', main).group(1)
    intro = re.search(r'</h2><p>(.*?)</p>', main).group(1)
    lab = re.search(r'(<div class="lab".*?</noscript></div>)', main, re.S)
    figures = re.findall(r'<figure class="device"[^>]*><button type="button" class="enlarge"(?: data-full="([^"]*)")? aria-label="Enlarge ([^"]*)"><span>.*?</span><img src="([^"]*)" width="(\d+)" height="(\d+)" alt="[^"]*" loading="lazy"></button></figure>', main, re.S)
    reading = re.search(r'<div class="reading">(.*)</div><a class="next"', main, re.S).group(1)
    reading = re.sub(r'<aside>.*?</aside>', '', reading, flags=re.S)
    def inline_fig(m):
        f = re.search(r'(?: data-full="([^"]*)")? aria-label="Enlarge ([^"]*)">.*?<img src="([^"]*)"(?: srcset="([^"]*)")?(?: sizes="[^"]*")? width="(\d+)" height="(\d+)"', m.group(0), re.S)
        full, label, src, srcset, w, h = f.groups()
        full = full or src
        src = src + (f'" srcset="{srcset}" sizes="(min-width: 1024px) 900px, 92vw' if srcset else '')
        return (f'<figure class="visual figure"><button type="button" data-full="{full or src}"><span class="sr">Enlarge screenshot. </span><div class="frame">'
                f'<img src="{src}" width="{w}" height="{h}" alt="{label}" loading="lazy" decoding="async" style="aspect-ratio:auto;view-transition-name:none"></div></button>'
                f'<figcaption>{label}. Select to enlarge.</figcaption></figure>')
    reading = re.sub(r'<figure class="device".*?</figure>', inline_fig, reading, flags=re.S)
    reading = reading.replace('<p class="reference">', '<p class="ref">')
    reading = re.sub(r'<p class="ref">Source · ([a-z]+) / ([0-9a-f]{7})</p>', lambda m: f'<p class="ref">Source · <a href="{GH}{m[1]}/tree/{m[2]}">{m[1]} / {m[2]}</a></p>', reading)
    # each snippet: the one in #source gets the line-by-line walk
    parts = re.split(r'(<section id="source">.*?</section>)', reading, flags=re.S)
    out = []
    for part in parts:
        is_source = part.startswith('<section id="source">')
        out.append(re.sub(r'<div class="snippet">.*?</code></pre></div>', lambda m: snippet(m.group(0), p['walk'] if is_source else None), part, flags=re.S))
    reading = ''.join(out)
    reading = re.sub(r'<a href="#record">Read the decision ↑</a>', '<a href="#record">Read the decision</a>', reading)
    s = SLIDES[p['slug']]
    nxt = P[(k + 1) % len(P)]
    demo = ''
    if lab:
        demo = f'<section class="demo" id="demo" aria-label="Try it"><div class="wrap">{lab.group(1)}</div></section>'
    elif figures:
        full, label, thumb, w, h = figures[0]
        full = full or thumb
        demo = (f'<section class="demo" id="demo" aria-label="Detail"><div class="wrap"><figure class="visual" style="max-width:{min(int(w)*2, 760)}px;margin:auto">'
                f'<button type="button" data-full="{full}" aria-label="Enlarge {esc(label)}"><div class="frame"><img src="{thumb}" width="{w}" height="{h}" alt="{esc(label)}" loading="lazy" style="aspect-ratio:auto;view-transition-name:none"></div></button>'
                f'<figcaption>{esc(label)}. Select to enlarge.</figcaption></figure></div></section>')
    disclose = f'<p class="disclose">{REBUILT}</p>' if p.get('rebuilt') else ''
    body = f'''{head(f"{p['name']} — Prince Wakabikwa", html.unescape(re.sub('<[^>]+>', '', intro)), p['slug'] + '.html')}
<body class="inside" id="top"><a class="skip" href="#main">Skip to content</a>
{header(False)}
<main id="main">
<div class="wrap case-hero">
<div><a class="back" href="index.html#work-{p['slug']}">← All work</a>
<h1>{p['name']}</h1>
<h2>{question}</h2>
<p>{intro}</p>
<p class="kind">{kind}</p>
{disclose}
<div class="anchors"><a href="#decision">Decision</a><a href="#source">Code</a><a href="#test">Test</a></div></div>
<figure class="visual"><button type="button" data-full="assets/slides/{p['slug']}-1440.webp"><span class="sr">Enlarge screenshot. </span><div class="frame"><div class="chrome" aria-hidden="true"><i></i><i></i><i></i><span>{esc(p['url'])}</span></div>
{img(p['slug'], p['name'] + ': ' + s['label'], eager=True, sizes='(min-width: 1024px) 56vw, 92vw')}</div></button>
<figcaption>{esc(s['label'])}. Select to enlarge.</figcaption></figure>
</div>
{demo}
<div class="wrap reading">{reading}</div>
<a class="next" href="{nxt['slug']}.html"><span>Next project</span><strong>{nxt['name']} →</strong></a>
{hire(False)}
</main>
{footer(False)}'''
    Path(p['slug'] + '.html').write_text(body)


def lost():
    body = f'''{head('Page not found — Prince Wakabikwa', 'That link leads nowhere.', '404.html')}
<body class="inside" id="top"><a class="skip" href="#main">Skip to content</a>
{header(False)}
<main id="main"><div class="wrap lost"><h1>404</h1><h2>That link leads nowhere.</h2>
<div class="btns"><a class="btn primary" href="index.html">Back home</a><a class="btn" href="index.html#work">Browse projects</a></div></div>
{hire(False)}
</main>
{footer(False)}'''
    Path('404.html').write_text(body)


if __name__ == '__main__':
    home()
    for k in range(len(P)):
        case(k)
    lost()
    print('built', 2 + len(P), 'pages;', TOTAL_TESTS, 'tests,', TOTAL_COMMITS, 'commits')
