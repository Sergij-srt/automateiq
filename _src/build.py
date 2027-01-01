"""Builds every page of the site from the text below.

    python _src/build.py

Edit the text here, run the script, then run the checks from README.md.
Styles are in _src/site.css, the script in assets/site.js. The background films come from _src/machine.
If the studio gets a new name or domain, change BRAND and BASE and build again.
"""
import gzip, hashlib, html, json, pathlib, re

BRAND = 'AutomateIQ'
BASE = 'https://sergij-srt.github.io/automateiq/'
ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&display=swap'

SERHII = 'https://www.upwork.com/freelancers/~01099b172a04ea9bde'
ANDRII = 'https://www.upwork.com/freelancers/~0160f6e8379319dff4'
LINKEDIN = 'https://www.linkedin.com/in/serhii-syrotynskyi-588069263'
TELEGRAM = 'https://t.me/s_e_r_g_00'
WHATSAPP = 'https://wa.me/380993163370'
APARTMENTS = SERHII + '?p=2080195465844105216'
LAW_FIRM = SERHII + '?p=1648275827649527808'
CREATORS = SERHII + '?p=2082027050272612352'
PRODUCT = 'https://www.upwork.com/services/product/'
CHATBOT = PRODUCT + 'development-it-amazing-chatgpt-appointment-bot-for-your-ghl-account-1683274165688487936'

# The voice demo. This is a Retell PUBLIC key: it works only on the domains allowed in Retell. Never put a secret key here.
DEMO = {'key': 'public_key_b47fb002194e3c9d37082',
        'agent': 'agent_75d48b1586ccade389886fa6cb',  # Emma, our own demo agent. Never a client's agent.
        'version': '0'}  # the published version, so visitors never reach an unfinished draft

HOME_TITLE = f'{BRAND} | AI Agents, n8n & GoHighLevel Automation'
HOME_DESC = ('Two automation engineers from Ukraine. We build AI agents for WhatsApp and phone calls, n8n workflows '
             'and GoHighLevel follow-up. Fixed prices from $125.')
MACHINE = 'A small machine at work: messages enter a circuit board, a chip marked AI agent handles them, a piston and gears move, and a drum shows the result.'
# The scene behind the top of each service page, and the side its text is on
SCENE = {'beds24-whatsapp-ai-agent': ('agent', ''), 'housecall-pro-ai-voice-agent': ('result', 'right'),
         'gohighlevel-lead-follow-up': ('force', ''), 'n8n-workflow-diagnosis': ('gauge', 'right')}

# How we write here: say what happens, use real cases, admit limits. No slogans, no lists of three, no numbers we can't show.
AGENTS = [
    dict(page='beds24-whatsapp-ai-agent', title='WhatsApp AI agent for Beds24', price=('test flow from', '$295'),
         text='A guest writes at eleven in the evening and asks for one more night. The agent checks in Beds24 whether the room is free and answers in the guest’s own language. If it isn’t sure, your team gets the chat.',
         note='The full agent is priced separately, once we know your rooms and rules.',
         links=[('More about this agent', '')]),
    dict(page='housecall-pro-ai-voice-agent', title='AI voice agent for Housecall Pro', price=('price', 'on request'),
         text='Your phone rings while everyone is out on jobs. The agent picks up and offers times that are free in your calendar. When the call ends, the visit is already in Housecall Pro.',
         note='What it costs depends on how you book jobs now, so we look at that first.',
         links=[('More about this agent', ''), ('Talk to Emma, our demo', '#demo')]),
]
PACKAGES = [
    ('n8n workflow diagnosis', 'Your workflow stopped, or it does something strange. We find out why and write down what to fix.', 'from', '$125',
     PRODUCT + '2134253350057873172', 'n8n-workflow-diagnosis'),
    ('GoHighLevel follow-up', 'One or two emails to every new lead. They stop when the person answers.', '', '$195',
     PRODUCT + '2134257109046873067', 'gohighlevel-lead-follow-up'),
    ('REST API to Google Sheets', 'Data from one API goes into one sheet, without duplicates. If the sync fails, you get an alert.', '', '$225',
     PRODUCT + '2134257345396674324', None),
    ('Booking workflow prototype', 'We try out your booking flow in Beds24 or Google Calendar on made-up data, before it touches real guests.', '', '$295',
     PRODUCT + '2134257778900553715', None),
    ('Customer support chatbot', 'An n8n chatbot for the questions your customers keep asking.', 'from', '$150',
     CHATBOT, None),
]
CASES = [
    ('A phone agent for an appliance repair company in the US',
     'It answers live calls and books the visit in Housecall Pro while the customer is still on the line. It can move or cancel visits too. Afterwards a second agent calls and asks how it went. We can’t show you this client, but you can talk to our own demo.',
     ('Talk to Emma', 'services/housecall-pro-ai-voice-agent/#demo')),
    ('GoHighLevel for a law firm',
     'Website forms and phone calls now end up in one pipeline. If nobody picks up, the caller gets a text. People who fill in a form get follow-up texts, but only until they answer.',
     ('See the screenshots on Upwork', LAW_FIRM)),
    ('Influencer research in n8n',
     'The team starts a search from Telegram. n8n then goes through Instagram, TikTok and YouTube and fills a Google Sheet with creators and their engagement numbers. AI reads the comments under their posts.',
     ('See it on Upwork', CREATORS)),
]
FAQ = [
    ('Who pays for the AI and the other services?', 'You pay each company directly, for example for the n8n server and the AI model. We tell you the expected monthly cost before we start. For the apartments in Germany it’s about $25 a month.'),
    ('What happens to our passwords and data?', 'We agree on that before the work starts. Where it’s practical, everything runs in your own accounts, so you can take our access away at any time.'),
    ('Do we own what you build?', 'That’s in the contract. Before we start, we write down which files and documents you get and who has access to the accounts.'),
    ('Do we need to be on calls?', 'Rarely. Serhii replies within a day and sends short screen recordings, so most things get decided in writing.'),
    ('Can we hire you through Upwork?', 'Yes. Write to Serhii there, and the contract and payments stay on Upwork.'),
]

# Each service page is one sheet of text: headings, paragraphs and, where it really is a list, a list.
SERVICES = [
    dict(slug='beds24-whatsapp-ai-agent', title='WhatsApp AI Agent for Beds24', type='WhatsApp AI Agent for Beds24', price='295', offer='Test booking flow',
         full='WhatsApp AI Agent for Beds24', short='WhatsApp AI agent for Beds24',
         desc='An AI agent that answers guests on WhatsApp from live Beds24 bookings, in their own language. When a person is needed, your team gets the chat.',
         h1='A WhatsApp AI agent that checks Beds24 before it answers',
         intro='Guests write at all hours to ask about check-in or one more night. The agent looks up their booking in Beds24 first, and then it answers in their own language.',
         cta=('See the test flow on Upwork, from $295', PRODUCT + 'development-it-a-test-booking-flow-for-beds24-or-google-calendar-2134257778900553715'),
         micro='The test flow runs on made-up bookings. The full agent is priced separately.',
         text=[
             ('What happens when a guest writes', [
                 'It answers questions about check-in, checkout and the house rules from a document you’ve approved.',
                 'A longer stay is harder. Say a guest asks on WhatsApp for one more night. The agent finds them by phone number, booking number, name or email and looks at their room in Beds24. If it’s free that night, the agent says so. If it’s taken, the agent looks for another free room of the same type and can move the next booking there, so your guest doesn’t have to pack.',
                 'It never changes arrival or departure dates, prices or refunds. Those go to a person on your team, with the room number and the whole chat.']),
             ('Where it works now', [
                 'Serhii built it for a company with serviced apartments in Germany and still looks after it. Four agents work there: WhatsApp, the booking inbox, email and reviews. They share one document with approved answers, so guests hear the same thing everywhere. When a manager writes in a chat, the agent stays quiet for an hour.',
                 f'The server and AI cost about $25 a month. We keep the client’s name private, but <a href="{APARTMENTS}">the project is on Upwork</a>.']),
             ('What we need from you', [
                 ['API access to Beds24, with only the permissions the agent needs.',
                  'A WhatsApp Business number. Meta has to approve the templates for alerts and first messages.',
                  'One document with your house rules and the answers to what guests ask most.'],
                 'You pay WhatsApp and the other providers directly. We tell you the expected monthly cost before we start.'])],
         faq=[
             ('Does Beds24 have its own WhatsApp AI agent?', 'We didn’t find one when we checked in December 2026. Beds24 has an API, so n8n can connect it to WhatsApp and to an AI model. They may add their own later, so ask their support too.'),
             ('Can the agent change bookings?', 'Only the way you allow. In the German project it can move a future booking to another free room of the same type. Dates, refunds and prices are for people.'),
             ('Can we test it before guests see it?', 'Yes. First it works on test bookings. Then it only writes drafts, and your team checks them. It starts answering guests when you say so.'),
             ('Does it work with Booking.com and Airbnb messages?', 'Yes, if those messages arrive in Beds24. The agent reads them there and replies through Beds24.')]),
    dict(slug='housecall-pro-ai-voice-agent', title='AI Voice Agent for Housecall Pro', type='AI Voice Agent for Housecall Pro',
         full='AI Voice Agent for Housecall Pro', short='AI voice agent for Housecall Pro', demo=True,
         desc='An AI voice agent on Retell that answers calls, checks free times and books, moves or cancels jobs in Housecall Pro through n8n.',
         h1='An AI voice agent that books jobs in Housecall Pro',
         intro='A customer calls and says the fridge is warm. The agent offers a time that’s free in your calendar, and the job is in Housecall Pro before they hang up.',
         cta=('Talk to Emma, our demo agent', '#demo'), cta2=('Write to Serhii on Upwork', SERHII),
         micro='For your own agent we first look at how you book jobs now, then send you a fixed price.',
         text=[
             ('How a call goes', [
                 'The agent is built in Retell and talks to Housecall Pro through n8n. When the caller explains what’s broken, n8n asks Housecall Pro which technicians are free, and the agent offers the next times.',
                 'Before it books, it reads the details back and checks that nobody has taken the slot in the meantime. Your office then sees it like any other job.',
                 'It can also move or cancel a visit. It finds the job first and asks the caller to confirm. Emergencies, and questions it can’t answer, go to a person you choose. It doesn’t make up prices.']),
             ('Where it works now', [
                 'An appliance repair company in the US uses it for live calls. Everything it does goes through n8n, so we can check later what happened in a call. After the visit a second agent calls the customer and asks how it went.',
                 'We keep the client’s name and number private. That’s why we made Emma.']),
             ('What we need from you', [
                 ['API access in Housecall Pro. Check that your plan includes it. If it doesn’t, tell us, and we’ll look for another way first.',
                  'Your booking rules, for example working hours, the area you cover and what counts as an emergency.',
                  'A test number. We call it together before your real number is connected.'],
                 'You pay Retell and the other providers directly. We tell you the expected cost per call before we start.'])],
         faq=[
             ('Does Retell connect to Housecall Pro directly?', 'We didn’t find a ready connection when we checked in December 2026, so we put n8n between them. Retell asks n8n during the call, and n8n works with the Housecall Pro API.'),
             ('What if two people want the same time?', 'The workflow checks the time again right before it books. If it’s gone, the agent offers the next free one.'),
             ('What if Housecall Pro doesn’t answer?', 'Then the agent doesn’t promise a time. It writes down the details, and your team gets an alert to call back.'),
             ('Can it work with Jobber or ServiceTitan?', 'The voice part would stay the same, but the connection is new work. Our finished project is with Housecall Pro, so we’d test the other system first.')]),
    dict(slug='gohighlevel-lead-follow-up', title='GoHighLevel Lead Follow-Up Setup', type='CRM workflow automation', price='195', offer='Setup package',
         full='GoHighLevel Lead Follow-Up Setup', short='GoHighLevel follow-up',
         desc='Set up GoHighLevel email follow-up that stops when a lead replies. One trigger, up to two approved emails, and a test contact. $195 on Upwork.',
         ld='Configure one trigger and up to two approved emails. Test with one contact that a reply stops the reminder. Copywriting, bulk sending and SMS are excluded.',
         h1='GoHighLevel follow-up that stops when the lead replies',
         intro='A lead answers your email, and the next day your CRM still sends “Just checking in”. We set up GoHighLevel so that doesn’t happen.',
         cta=('Order the setup on Upwork, $195', PRODUCT + '2134257109046873067'),
         micro='Fixed price, ready 3 days after you send us what we need.',
         text=[
             ('What you get for $195', [
                 'One trigger, a first email and, if you want it, one reminder. You choose what starts the follow-up. We test it with one contact to make sure that a reply really stops the reminder.',
                 'You bring the GoHighLevel access and the approved texts for the emails. Copywriting, bulk sending and SMS aren’t part of this package.']),
             ('If your reminders already go out after a reply', [
                 'We’d look at how the workflow recognizes a reply. Then we’d check whether a reminder that is already waiting can still go out.',
                 'You can check it yourself. Add a test contact, answer the first email and wait. If the reminder still arrives, the stop condition isn’t working.']),
             ('If you need more than email', [
                 f'SMS, booking and pipelines are a bigger job with their own price. We did that for a law firm: six workflows that collect website forms and calls and text people back after a missed call. The texts stop when somebody answers. <a href="{LAW_FIRM}">You can see it on Upwork</a>.'])]),
    dict(slug='n8n-workflow-diagnosis', title='n8n Workflow Diagnosis', type='Workflow troubleshooting', price='125', offer='Starter package',
         full='n8n Workflow Diagnosis from $125', short='n8n workflow diagnosis',
         desc='Find out why your n8n workflow is failing. You get a written diagnosis with next steps and a retest checklist, from $125 on Upwork.',
         ld='Written diagnosis of one issue in one n8n workflow, with next steps and a retest checklist. The Starter package does not include edits, a rebuild or production deployment.',
         h1='Find out why your n8n workflow is failing',
         intro='It worked for months, and now it stops halfway or creates everything twice. We find the cause and write down what to change.',
         cta=('Order a diagnosis on Upwork, from $125', PRODUCT + '2134253350057873172'),
         micro='The Starter package is a written report. We don’t change your live workflow.',
         text=[
             ('What you get', [
                 'We start from a run that failed and what you expected to see instead. The report says where it broke and what to try first. At the end there’s a short checklist, so you can test it again after the fix.',
                 'Send us an execution log or a test run, but take the private data out first. No passwords, API keys or real customer records, please. The Starter package covers one problem in one workflow, and changing the workflow isn’t part of it.']),
             ('An example', [
                 'A workflow copies new orders into a sheet, and one day the rows stop coming. The log says HTTP 429, which means the other service is getting too many requests. Running it again and again only makes that worse.',
                 'Here we’d check the limits of that service, slow the requests down and make sure a second try can’t add the same row twice.']),
             ('What we look at', [
                 'When an API request fails, we look at the status code and at what was actually sent. That’s how you tell a login problem from a rate limit. With duplicates we check the trigger and the retries. Sometimes a record just needs a unique ID, so that it gets updated and not added again.',
                 f'If you want to see how we build in n8n ourselves, look at <a href="{CREATORS}">the influencer research project on Upwork</a>.'])]),
]
BY_SLUG = {s['slug']: s for s in SERVICES}


def e(text):
    return html.escape(text, quote=False)


def version(name):
    return hashlib.sha256((ROOT / 'assets' / name).read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]


TINY = json.loads((ROOT / '_src' / 'tiny.json').read_text(encoding='utf-8'))
MARK = (ROOT / '_src' / 'mark.svg').read_text(encoding='utf-8').replace('<svg ', '<svg aria-hidden="true" ')


def styles(scene):
    """The whole stylesheet goes into the page together with a tiny blurred copy of its first picture."""
    css = re.sub(r'/\*.*?\*/', '', (ROOT / '_src' / 'site.css').read_text(encoding='utf-8'), flags=re.S)
    css = re.sub(r'\s*([{};,>])\s*', r'\1', re.sub(r'\s+', ' ', css)).replace(': ', ':').replace(';}', '}')
    tall = TINY[scene + '-tall']
    return (css.replace('var(--tiny-wide)', f'url({TINY[scene + "-wide"]})').strip()
            + f'@media (max-aspect-ratio:4/5){{.stage{{background-image:url({tall})}}}}')


def head(title, desc, url, root, og, graph, scene, script='site.js', robots='index, follow, max-image-preview:large, max-snippet:-1'):
    data = f'''<script type="application/ld+json">
{json.dumps({'@context': 'https://schema.org', '@graph': graph}, indent=1, ensure_ascii=False)}
</script>
''' if graph else ''
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
<meta name="theme-color" content="#cddfea">
<style>{styles(scene)}</style>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{html.escape(FONTS)}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="{html.escape(FONTS)}"></noscript>
<link rel="icon" href="{root}assets/icon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="{root}assets/mark.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{root}assets/icon-192.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:image" content="{BASE}assets/{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script>document.documentElement.className='js'</script>
<script src="{root}assets/{script}?v={version(script)}" defer></script>
{data}</head>
'''


def film(root, scene):
    """The background: one still picture in the page, the rest is loaded by site.js."""
    pic = f'{root}assets/media/{scene}'
    return f'''<div class="stage" role="img" aria-label="{MACHINE}"><div class="scene on" data-scene="{scene}"><picture>
<source media="(max-aspect-ratio: 4/5)" type="image/avif" srcset="{pic}-tall.avif"><source media="(max-aspect-ratio: 4/5)" srcset="{pic}-tall.webp">
<source type="image/avif" srcset="{pic}-wide.avif"><img src="{pic}-wide.webp" alt="" fetchpriority="high" decoding="async"></picture></div></div>
<button class="still" type="button" aria-label="Pause the background film" aria-pressed="false" hidden><svg class="stop" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.500 2h4v14h-4zM10.500 2h4v14h-4z"/></svg><svg class="go" viewBox="0 0 18 18" aria-hidden="true"><path d="M4.500 1.800v14.400L16 9z"/></svg></button>
'''


def header(root, scene):
    here = root if root else ''
    links = [('Services', 'pillars'), ('Projects', 'work'), ('How we work', 'process'), ('Team', 'team'), ('Questions', 'faq')]
    nav = ''.join(f'<a href="{here}#{anchor}">{label}</a>' for label, anchor in links)
    return f'''<a class="skip" href="#main">Skip to content</a>
{film(root, scene)}<header class="top"><div class="wrap"><div class="bar">
<a class="brand" href="{root or './'}">{MARK}{BRAND}</a>
<nav class="nav" id="nav" aria-label="Main">{nav}</nav>
<a class="btn small" href="#contact">Write to us</a>
<button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
</div></div></header>
'''


def paragraphs(items):
    """Text of a sheet: a string is a paragraph (links are allowed in it), a list of strings is a list."""
    return ''.join('<ul class="need">\n' + ''.join(f'<li>{x}</li>\n' for x in item) + '</ul>\n' if isinstance(item, list) else f'<p>{item}</p>\n' for item in items)


def closing(root, page):
    services = ''.join(f'<li><a href="{root}services/{s["slug"]}/">{e(s["short"])}</a></li>' for s in SERVICES)
    return f'''<section class="band right" id="contact" data-scene="result" aria-labelledby="contact-title"><div class="wrap">
<div class="panel">
<h2 id="contact-title">Write to us</h2>
<p>A few sentences are enough. We’ll tell you where we’d start, or say so if it isn’t worth automating.</p>
<form class="form" id="form" data-page="{page}">
<div class="pair">
<p><label for="f-name">Your name</label><input id="f-name" name="name" type="text" autocomplete="name" maxlength="80" required></p>
<p><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" maxlength="120" required></p>
</div>
<p><label for="f-notes">What do you do by hand today?</label><textarea id="f-notes" name="notes" rows="4" maxlength="3000" required></textarea></p>
<p><label for="f-tools">Tools you use <span>(optional)</span></label><input id="f-tools" name="tools" type="text" maxlength="200"></p>
<p class="trap" aria-hidden="true"><label for="f-honey">Leave this empty</label><input id="f-honey" name="_honey" type="text" tabindex="-1" autocomplete="off"></p>
<button class="btn" type="submit">Send</button>
<p class="form-status" id="form-status" role="status"></p>
<p class="form-note">The form goes to Serhii’s email through FormSubmit. We use your address only to answer you.</p>
<noscript><p class="form-note">The form needs JavaScript. You can also <a href="{SERHII}">write to Serhii on Upwork</a>.</p></noscript>
</form>
<p class="direct">You can also write to Serhii on <a href="{SERHII}">Upwork</a>, <a href="{TELEGRAM}">Telegram</a> or <a href="{WHATSAPP}">WhatsApp</a>.</p>
</div>
</div></section>
</main>
<footer class="foot"><div class="wrap">
<div><a class="brand" href="{root or './'}">{MARK.replace('#17324b', '#f3f6f8')}{BRAND}</a><p>Serhii and Andrii, automation engineers from Ukraine</p></div>
<nav aria-label="Services"><ul>{services}</ul></nav>
<nav aria-label="Contacts"><ul><li><a href="{SERHII}">Serhii on Upwork</a></li><li><a href="{ANDRII}">Andrii on Upwork</a></li><li><a href="{LINKEDIN}">Serhii on LinkedIn</a></li></ul></nav>
</div></footer>
</body>
</html>
'''


def questions(items):
    return ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>\n' for q, a in items)


def service_node(s):
    url = f'{BASE}services/{s["slug"]}/'
    node = {'@type': 'Service', '@id': url + '#service', 'name': s['title'], 'description': s.get('ld', s['desc']), 'serviceType': s['type'],
            'url': url, 'provider': {'@id': BASE + '#organization'}}
    if s.get('price'):
        node['offers'] = {'@type': 'Offer', 'name': s['offer'], 'price': s['price'], 'priceCurrency': 'USD', 'url': s['cta'][1]}
    return node


def home():
    org, site = BASE + '#organization', BASE + '#website'
    graph = [
        {'@type': 'Organization', '@id': org, 'name': BRAND, 'url': BASE, 'logo': BASE + 'assets/icon-512.png',
         'description': 'Two automation engineers from Ukraine who build AI agents, n8n workflows and GoHighLevel follow-up.',
         'address': {'@type': 'PostalAddress', 'addressLocality': 'Dubno', 'addressCountry': 'UA'},
         'founder': {'@id': BASE + '#serhii'}, 'member': [{'@id': BASE + '#serhii'}, {'@id': BASE + '#andrii'}]},
        {'@type': 'Person', '@id': BASE + '#serhii', 'name': 'Serhii Syrotynskyi', 'jobTitle': 'Founder, automation engineer',
         'image': BASE + 'assets/serhii.jpg', 'worksFor': {'@id': org}, 'sameAs': [LINKEDIN, SERHII, TELEGRAM]},
        {'@type': 'Person', '@id': BASE + '#andrii', 'name': 'Andrii Syrotynskyi', 'alternateName': 'Andriy Syrotynskyi',
         'jobTitle': 'CRM and data engineer', 'worksFor': {'@id': org}, 'sameAs': [ANDRII]},
        {'@type': 'WebSite', '@id': site, 'url': BASE, 'name': BRAND, 'publisher': {'@id': org}},
        {'@type': 'WebPage', '@id': BASE + '#webpage', 'url': BASE, 'name': HOME_TITLE, 'isPartOf': {'@id': site}, 'about': {'@id': org}},
        *[service_node(s) for s in SERVICES],
        {'@type': 'FAQPage', '@id': BASE + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]},
    ]
    agents = ''
    for a in AGENTS:
        url = f'services/{a["page"]}/'
        links = ''.join(f'<a href="{url}{anchor}">{e(name)}{"" if anchor else f"""<span class="hide">: {e(a["title"])}</span>"""}</a>' for name, anchor in a['links'])
        agents += (f'<li><h3><a href="{url}">{e(a["title"])}</a></h3><p class="price"><small>{a["price"][0]}</small> {a["price"][1]}</p>'
                   f'<p>{e(a["text"])}</p><p>{e(a["note"])}</p><p class="more">{links}</p></li>\n')
    packs = ''
    for name, text, prefix, price, url, page in PACKAGES:
        more = f'<a href="services/{page}/">What’s included<span class="hide">: {e(name)}</span></a>' if page else ''
        packs += (f'<li><h4>{e(name)}</h4><p class="price">{f"<small>{prefix}</small> " if prefix else ""}{price}</p><p>{e(text)}</p>'
                  f'<p class="more"><a href="{url}">Order on Upwork<span class="hide">: {e(name)}</span></a>{more}</p></li>\n')
    cases = ''.join(f'<article><h3>{e(t)}</h3><p>{e(x)}</p><p class="more"><a href="{l[1]}">{e(l[0])}</a></p></article>\n' for t, x, l in CASES)
    body = f'''<body>
{header('', 'system')}<main id="main">
<section class="hero" data-scene="system">
<div class="wrap">
<div class="hero-copy">
<h1>We automate the work your team still does by hand</h1>
<p class="lead">We’re Serhii and Andrii, two automation engineers from western Ukraine. We work mostly with n8n and GoHighLevel, and we build AI agents that answer guests on WhatsApp and book repair visits over the phone.</p>
<p class="actions"><a class="btn" href="#contact">Write to us</a><a class="btn quiet" href="services/housecall-pro-ai-voice-agent/#demo">Talk to our demo voice agent</a></p>
</div>
<p class="proof"><a href="{SERHII}"><img src="assets/serhii-small.jpg" alt="" width="44" height="44"><span>Serhii is Top Rated on Upwork, 4.9 from 35 reviews</span></a></p>
</div>
</section>

<section class="band" id="pillars" data-scene="agent"><div class="wrap">
<div class="panel">
<h2>What we build</h2>
<p>Two AI agents that our clients already use, and a few smaller jobs you can order on Upwork right away.</p>
<ul class="offers big">
{agents}</ul>
<h3 class="sub">Smaller jobs</h3>
<ul class="offers">
{packs}</ul>
<p class="after">If you need something else, for example another CRM or an email authentication audit, <a href="#contact">just write to us</a>.</p>
</div>
</div></section>

<section class="band right" id="work" data-scene="gears"><div class="wrap">
<div class="panel">
<h2>Projects</h2>
<p>We keep client names private. Most of these you can open in Serhii’s Upwork portfolio.</p>
<div class="cases">
<article><h3>Four AI agents for serviced apartments in Germany</h3>
<p>One answers on WhatsApp, one in the booking inbox, one by email, and the fourth replies to reviews. They all read the same document with approved answers and the same live bookings in Beds24.</p>
<p>Extra nights were the hard part. If a guest wants to stay longer and the room is already taken, the agent can move the next booking to another free room of the same type. It never changes anyone’s dates, because one mistake there means a guest without a room.</p>
<p>The system runs 20 to 30 times a day and costs about $25 a month for the server and AI. At one point some runs failed without any error, because the server was out of memory. We rewrote those steps and added monitoring. Next time the monitoring goes in first.</p>
<p class="more"><a href="{APARTMENTS}">See it on Upwork</a><a href="services/beds24-whatsapp-ai-agent/">More about the Beds24 agent</a></p></article>
{cases}</div>
</div>
</div></section>

<section class="band" id="process" data-scene="force"><div class="wrap">
<div class="panel">
<h2>How we work</h2>
<p>Send us one real example, like an email somebody copied into the CRM by hand or a call nobody returned. We look at it and tell you whether it’s worth automating. Sometimes you don’t need AI for it, and we’ll say so.</p>
<p>After that you get the steps and the price in writing, plus what you’ll pay each month for things like WhatsApp and the AI model. We start when you agree.</p>
<p>Then we build it and test it with bad data on purpose, for example with an empty phone field or a date in the wrong format. When it’s ready, you get the workflow and a screen recording that explains it.</p>
</div>
</div></section>

<section class="band right" data-scene="gauge" aria-labelledby="wrong"><div class="wrap">
<div class="panel">
<h2 id="wrong">When something breaks</h2>
<p>Sooner or later something will. WhatsApp goes down for an hour, or the same order arrives twice. Before we build, we agree with you what should happen then.</p>
<p>Usually it looks like this. If a service doesn’t answer, the workflow tries again, and if that doesn’t help, your team gets a message. The second copy of an order is skipped. When an AI agent isn’t sure, a person takes over the chat. And once a customer has replied, the reminders stop.</p>
</div>
</div></section>

<section class="band" id="team" data-scene="plate"><div class="wrap">
<div class="stack">
<div class="panel">
<h2>Who we are</h2>
<p>There are only two of us, so you talk to the person who does the work. We both have a master’s degree in automation, the industrial kind. That’s where the machine in the background comes from.</p>
<div class="team">
<img class="portrait" src="assets/serhii.jpg" alt="Serhii Syrotynskyi" width="640" height="778" loading="lazy">
<div class="bio">
<h3>Serhii Syrotynskyi</h3><p class="role">Founder, automation engineer</p>
<p>I build the n8n workflows, AI agents and integrations, and I look after our own n8n server. I’ve done 64 projects on Upwork. I’m Top Rated there, with 100% Job Success and 4.9 from 35 reviews.</p>
<p>I reply within a day, and I’d rather send you a short screen recording than book a long call. You can write to me in English, Ukrainian or Polish.</p>
<p class="more"><a href="{SERHII}">Read the reviews on Upwork</a><a href="{LINKEDIN}">LinkedIn</a></p>
</div>
</div>
<figure class="quote"><blockquote>“Terrific experience with Serhii over multiple projects. Would highly recommend.”</blockquote><figcaption>Client review on Upwork, March 2026</figcaption></figure>
<div class="mate">
<img src="assets/andrii.jpg" alt="Andrii Syrotynskyi" width="76" height="76" loading="lazy">
<div><h3>Andrii Syrotynskyi</h3><p class="role">CRM and data engineer</p>
<p>Andrii takes the CRM side: GoHighLevel, and moving data between tools so that nobody has to type it twice. Recent work includes a sync from GoHighLevel to Supabase, and Ecwid orders that turn into QuickBooks invoices.</p>
<p class="more"><a href="{ANDRII}">Andrii on Upwork</a></p></div>
</div>
</div>
<div class="panel" id="faq">
<h2>Common questions</h2>
<div class="faq">
{questions(FAQ)}</div>
</div>
</div>
</div></section>

'''
    return head(HOME_TITLE, HOME_DESC, BASE, '', 'og-home.jpg', graph, 'system') + body + closing('', 'Home')


def service(s):
    root, url = '../../', f'{BASE}services/{s["slug"]}/'
    title = f'{s["full"]} | {BRAND}'
    scene, side = SCENE[s['slug']]
    graph = [
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'isPartOf': {'@id': BASE + '#website'}, 'mainEntity': {'@id': url + '#service'},
         'breadcrumb': {'@id': url + '#path'}},
        {'@type': 'BreadcrumbList', '@id': url + '#path', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': BRAND, 'item': BASE},
            {'@type': 'ListItem', 'position': 2, 'name': s['title'], 'item': url}]},
        service_node(s),
        {'@type': 'Organization', '@id': BASE + '#organization', 'name': BRAND, 'url': BASE}]
    second = f'<a class="btn quiet" href="{s["cta2"][1]}">{e(s["cta2"][0])}</a>' if s.get('cta2') else ''
    demo = ''
    if s.get('demo'):
        demo = f'''<section class="panel demo" id="demo" aria-labelledby="demo-title">
<h2 id="demo-title">Emma, our demo agent</h2>
<p>Emma answers for a repair company that doesn’t exist. Say “My fridge is warm” and book a visit. The booking goes into a test calendar and not into Housecall Pro. Please use a made-up name and address.</p>
<p><button class="btn" type="button" id="talk">Call Emma from your browser</button></p>
<p class="talk-status" id="talk-status" role="status"></p>
<div id="emma" hidden data-key="{DEMO['key']}" data-agent="{DEMO['agent']}" data-version="{DEMO['version']}"></div>
<p class="fine">Emma is an AI. Your browser will ask to use your microphone. The call goes through Retell, which keeps the recording and transcript for up to 30 days. One call can last up to 5 minutes.</p>
<noscript><p class="fine">The demo needs JavaScript.</p></noscript>
</section>
'''
    sheet = ''.join(f'<section><h2>{e(name)}</h2>\n{paragraphs(items)}</section>\n' for name, items in s['text'])
    faq = f'<section class="panel" id="faq" aria-labelledby="faq-title">\n<h2 id="faq-title">Common questions</h2>\n<div class="faq">\n{questions(s["faq"])}</div>\n</section>\n' if s.get('faq') else ''
    others = ''.join(f'<li><a href="../{o["slug"]}/">{e(o["short"])}</a></li>' for o in SERVICES if o is not s)
    body = f'''<body>
{header(root, scene)}<main id="main">
<section class="hero slim {side}" data-scene="{scene}">
<div class="wrap">
<div class="hero-copy panel">
<h1>{e(s['h1'])}</h1>
<p class="lead">{e(s['intro'])}</p>
<p class="actions"><a class="btn" href="{s['cta'][1]}">{e(s['cta'][0])}</a>{second}</p>
<p class="micro">{e(s['micro'])}</p>
</div>
</div>
</section>
<div class="band next {side}"><div class="wrap">
<div class="stack">
{demo}<div class="panel sheet">
{sheet}</div>
</div>
</div></div>
<div class="band" data-scene="plate"><div class="wrap">
<div class="stack">
<section class="panel" aria-labelledby="who"><div class="who">
<img class="portrait" src="{root}assets/serhii.jpg" alt="Serhii Syrotynskyi" width="640" height="778" loading="lazy">
<div><h2 id="who">Who does the work</h2>
<p>I’m Serhii, an automation engineer from Ukraine. I’m Top Rated on Upwork, with 100% Job Success and 4.9 from 35 reviews. I do the work myself. When it’s about the CRM or data, Andrii joins in. There are only two of us here.</p>
<p class="more"><a href="{SERHII}">Read the reviews on Upwork</a><a href="{root}#team">More about us</a></p></div></div>
<nav class="others" aria-labelledby="other"><h3 id="other">What else we do</h3><ul>{others}</ul></nav>
</section>
{faq}</div>
</div></div>
'''
    return head(title, s['desc'], url, root, f'og-{s["slug"]}.jpg', graph, scene) + body + closing(root, s['short'])


DEMO_TEXT = [
    ('What happens during the call', [
        'When you say what’s broken, Emma asks n8n for free times and offers them to you. Before booking, Emma reads the details back and checks that the time is still free.',
        'At the end you get a reference number. With it you can call again and move or cancel the visit.']),
    ('What would change for your company', [
        'The agent would work with your calendar or CRM. For a repair company in the US I connected one to Housecall Pro. If you use something else, I’d test that connection first.',
        'It only says what you’ve approved, and emergencies go to a person. We’d make test calls together before it answers real customers.',
        f'If you found this page on Upwork, please <a href="{SERHII}">reply to me there</a>. Serhii'])]


def demo():
    """The voice demo without any contact details. Upwork does not allow links to sites that show contacts,
    so this is the only page of the site that may be linked in proposals and in the portfolio there."""
    text = (ROOT / 'assets' / 'site.js').read_text(encoding='utf-8')
    for name in ('Menu', 'Contact form'):
        text = re.sub(r'\n  // -+ ' + name + r' -+\n.*?(?=\n  // -{6,} )', '', text, flags=re.S)
    text = text.replace('// The film in the background, the menu, the contact form and the voice demo.', '// The film in the background and the voice demo. Made from site.js by _src/build.py.')
    assert '@' not in text and 'formsubmit' not in text, 'the demo script must not hold contact details'
    (ROOT / 'assets' / 'demo.js').write_text(text, encoding='utf-8', newline='\n')
    root, scene = '../../', 'result'
    sheet = ''.join(f'<section><h2>{e(name)}</h2>\n{paragraphs(items)}</section>\n' for name, items in DEMO_TEXT)
    body = f'''<body class="solo">
<a class="skip" href="#main">Skip to content</a>
{film(root, scene)}<header class="top"><div class="wrap"><div class="bar"><span class="brand">{MARK}{BRAND}</span></div></div></header>
<main id="main">
<section class="hero slim right" data-scene="{scene}">
<div class="wrap">
<div class="hero-copy panel demo">
<h1>Talk to Emma, a demo voice agent</h1>
<p class="lead">Emma answers the phone for a repair company that doesn’t exist. Say “My fridge is warm” and book a visit, then ask to move it to another day.</p>
<p><button class="btn" type="button" id="talk">Call Emma from your browser</button></p>
<p class="talk-status" id="talk-status" role="status"></p>
<div id="emma" hidden data-key="{DEMO['key']}" data-agent="{DEMO['agent']}" data-version="{DEMO['version']}"></div>
<p class="fine">Emma is an AI. The booking goes into a test calendar, so please use a made-up name and address. Your browser will ask to use your microphone. The call goes through Retell, which keeps the recording and transcript for up to 30 days. One call can last up to 5 minutes.</p>
<noscript><p class="fine">The demo needs JavaScript.</p></noscript>
</div>
</div>
</section>
<div class="band next right"><div class="wrap"><div class="stack">
<div class="panel sheet">
{sheet}</div>
</div></div></div>
</main>
</body>
</html>
'''
    return head('Talk to Emma, a demo voice agent', 'Emma is a demo phone assistant for a made-up repair company. Call Emma from your browser and book a visit.',
                BASE + 'demo/voice-agent/', root, 'og-voice-agent-demo.jpg', None, scene, 'demo.js', 'noindex') + body


def keep_whole(page):
    """The word follow-up never breaks at its hyphen."""
    out, code = [], False
    for part in re.split(r'(<[^>]+>)', page):
        if part.startswith('<'):
            code = bool(re.match(r'<(script|style|title)\b', part)) or (code and not re.match(r'</(script|style|title)', part))
        elif not code:
            part = re.sub(r'\bfollow-up\b', '<span class="nb">follow-up</span>', part)
        out.append(part)
    return ''.join(out)


def main():
    out = {'index.html': home(), **{f'services/{s["slug"]}/index.html': service(s) for s in SERVICES}, 'demo/voice-agent/index.html': demo()}
    for name, text in out.items():
        text = keep_whole(text)
        path = ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8', newline='\n')
        print(f'{name}: {len(text.encode()) // 1024} KB, {len(gzip.compress(text.encode())) // 1024} KB compressed')


if __name__ == '__main__':
    main()
