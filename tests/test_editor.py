"""End-to-end test of the reply editor in a real browser (Playwright, Chromium) against the real laptop server (editor_server.py from the bot repo) with a throwaway data folder: PIN login and lockout, every screen at phone size, the on/off, holiday and draft/send switches, the status line, the test box matching bot.py exactly, accessibility (axe), screenshots, and a check that neither the page nor the server ever contacts anything but the laptop.

Run from anywhere:  python tests/test_editor.py [path-to-latoya-mail-bot]
Needs: pip install playwright  and  python -m playwright install chromium
The bot repo is found next to this repo (../latoya-mail-bot) unless a path or LATOYA_BOT_DIR is given.
Exit code 0 means everything passed; 1 means something failed (listed at the end)."""  # What does this file do, and how is it run?

import collections.abc  # Lets a file on disk look like the old {"text", "sha"} dictionary: how do the checks read a file?
import datetime  # Today's date and dates around it, for the holiday tests: what day is it?
import ipaddress  # Tells local addresses from outside ones: did anything leave the computer?
import json  # Reads and writes the JSON files the editor saves: what's in them?
import os  # Builds paths to the files and folders: where is everything?
import re  # Pattern matching for a few text checks: is there an emoji or a straight quote?
import sys  # Command-line argument, imports from the bot repo, and the exit code: what did we get, and did it pass?
import shutil  # Removes the throwaway data folder at the end.
import socket  # Watched for outgoing connections: does anything contact the internet?
import tempfile  # A throwaway data folder, so her real files are never touched.
import threading  # Runs the web server in the background while the test drives the browser: how do both run at once?

from playwright.sync_api import sync_playwright  # Drives a real Chromium browser: how does the test tap and read the page?

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))  # This tests folder: where are we?
EDITOR_DIR = os.path.dirname(TESTS_DIR)  # The editor repo, one level up: which page do we test?
BOT_DIR = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("LATOYA_BOT_DIR") or os.path.join(EDITOR_DIR, "..", "latoya-mail-bot"))  # The bot repo: from the command line, the LATOYA_BOT_DIR setting, or next to this repo.
OUT_DIR = os.path.join(TESTS_DIR, "output")  # Screenshots and scratch files go here (ignored by git): where do results go?
FIXTURES = os.path.join(TESTS_DIR, "fixtures")  # A frozen copy of answers.json, so her phone edits never break the test: which answers do we test with?
os.makedirs(OUT_DIR, exist_ok=True)  # Make the output folder if it isn't there yet.
if not os.path.isfile(os.path.join(BOT_DIR, "bot.py")):  # The bot repo isn't where we looked.
    sys.exit(f"Can't find bot.py in {BOT_DIR}. Pass the bot repo's folder: python tests/test_editor.py path/to/latoya-mail-bot")  # Say how to fix it and stop.

with open(os.path.join(TESTS_DIR, "axe.min.js"), encoding="utf-8") as axe_file:  # The axe accessibility checker (MPL-2.0, copied unchanged).
    AXE = axe_file.read()  # Its code, injected into the page later.
DATA = tempfile.mkdtemp(prefix="latoya-editor-test-")  # A throwaway data folder, like C:\LatoyaBot\data on her laptop.
os.environ["LATOYA_DATA_DIR"] = DATA  # The bot and the server use it instead of any real data.
shutil.copyfile(os.path.join(FIXTURES, "answers.json"), os.path.join(DATA, "answers.json"))  # Her answers (frozen copy), there before the bot loads them.
outside = []  # Connections from this Python process to anything but this computer.


def watch(event, args):  # Python reports every socket connection here: does anything leave the computer?
    if event == "socket.connect":  # A connection attempt.
        address = args[1]  # Where to.
        host = address[0] if isinstance(address, tuple) else str(address)  # The host part.
        try:  # A plain address?
            local = ipaddress.ip_address(host).is_loopback  # 127.0.0.1 or ::1.
        except ValueError:  # A name.
            local = host == "localhost"  # Only "localhost" counts as local.
        if not local:  # Somewhere else.
            outside.append(str(address))  # Remember it.


sys.addaudithook(watch)  # Start watching.
sys.path.insert(0, BOT_DIR)  # Let Python import bot.py, rules.py and the server from the bot repo: where is the real bot?
import bot  # noqa: E402  The real bot, so the test box can be compared with it.
import editor_server  # noqa: E402  The real laptop server the phone talks to.
import laptop  # noqa: E402  PIN scrambling and safe writing, as on the laptop.
import rules  # noqa: E402  The bot's loaded texts and rules.

ANSWERS_FIXTURE = os.path.join(FIXTURES, "answers.json")  # The frozen answers file.
rules.TOPICS = rules.load_topics(ANSWERS_FIXTURE)  # Make the real bot use the same frozen answers as the page, so they can be compared fairly.
rules.UNLISTED_WORDS = rules.load_unlisted_words(ANSWERS_FIXTURE)  # And the same "can't be booked" list, which also lives in answers.json.


def read_text(path):  # Reads a text file as UTF-8: what's in it?
    with open(path, encoding="utf-8") as file:  # Open it.
        return file.read()  # Its text.


START_SETTINGS = {"mode": "draft", "holiday": {"on": False, "until": ""}, "summary": {"on": True, "to": "latoya@latoya.se"}}  # The settings the data folder starts with: drafts, working, summary on.
TEST_PIN = "246810"  # The PIN for this test; only its scrambled form goes in the throwaway config.json.
laptop.write_json(os.path.join(DATA, "config.json"), {"email": "test@example.se", **laptop.hash_pin(TEST_PIN, iterations=1000)})  # A config like the installer writes (fewer rounds, to keep the test quick).
laptop.write_json(os.path.join(DATA, "settings.json"), START_SETTINGS)  # Starting settings.
server = editor_server.make_server(DATA, BOT_DIR, EDITOR_DIR, "127.0.0.1", 0)  # The real server: her data from the throwaway folder, fixed.json and services.json from the bot repo, the page from this repo; on a free port, this computer only.
threading.Thread(target=server.serve_forever, daemon=True).start()  # Run it in the background.
BASE = f"http://127.0.0.1:{server.server_port}"  # The server's address.
URL = BASE + "/"  # The page's address.


class FileView(collections.abc.Mapping):  # One file in the data folder, read fresh each time as {"text", "sha"}: what does the file say now?
    def __init__(self, name):  # Which file.
        self.name = name  # E.g. "settings.json".

    def __getitem__(self, key):  # "text" or "sha".
        with open(server.file_path(self.name), "rb") as file:  # Read it from disk.
            data = file.read()  # Its bytes.
        if key == "text":  # Its text.
            return data.decode("utf-8")  # As text.
        if key == "sha":  # Its version fingerprint, as the server computes it.
            return editor_server.fingerprint(data)  # The fingerprint.
        raise KeyError(key)  # Anything else.

    def __iter__(self):  # Its two keys.
        return iter(("text", "sha"))  # Text and version.

    def __len__(self):  # Two keys.
        return 2  # Text and version.

    def __setitem__(self, key, value):  # Changing the text, as if saved somewhere else.
        assert key == "text"  # Only the text can change; the version follows from it.
        laptop.write_text_atomic(server.file_path(self.name), value)  # Write it.


class Files:  # The data folder's files, used like the old dictionary: files["settings.json"]["text"].
    def __getitem__(self, name):  # One file.
        if not os.path.exists(server.file_path(name)):  # Not there.
            raise KeyError(name)  # Like a missing key.
        return FileView(name)  # Read fresh each time.

    def __setitem__(self, name, value):  # Replacing a file, e.g. {"text": ..., "sha": ...}; the version follows from the text.
        laptop.write_text_atomic(server.file_path(name), value["text"])  # Write it.

    def pop(self, name):  # Removing a file.
        os.remove(server.file_path(name))  # Delete it.


def history():  # The change history the server keeps in history.log: what was saved, with which note?
    try:  # It may not exist yet.
        with open(os.path.join(DATA, "history.log"), encoding="utf-8") as file:  # Read it.
            return [json.loads(line) for line in file if line.strip()]  # One entry per save.
    except FileNotFoundError:  # No saves yet.
        return []  # Nothing.


class Repo:  # The old fake repo's counters, now read from the server: repo["n"], repo["commits"], repo["mode"].
    def __getitem__(self, key):  # One of the three.
        if key == "n":  # How many saves.
            return len(history())  # One history line per save.
        if key == "commits":  # The save notes.
            return [entry["message"] for entry in history()]  # Oldest first.
        if key == "mode":  # "conflict" while the server pretends someone else saved first.
            return "conflict" if server.force_conflict else "ok"  # The test-only switch.
        raise KeyError(key)  # Anything else.

    def __setitem__(self, key, value):  # Only the mode can be set.
        assert key == "mode"  # Nothing else.
        server.force_conflict = value == "conflict"  # In-process only; nothing on the network can set it.


files, repo = Files(), Repo()  # Used throughout the checks below.
FIXED_SHA, SERVICES_SHA = files["fixed.json"]["sha"], files["services.json"]["sha"]  # The read-only files' versions at the start.
N = len(json.loads(files["answers.json"]["text"])["topics"])  # How many questions the answers file has.
requests_seen = []  # Every address the browser asked for.

failed = []  # The checks that failed.


def check(cond, label):  # Records one check and prints PASS or FAIL: did this work?
    print(("PASS " if cond else "FAIL ") + label, flush=True)  # Show it straight away.
    if not cond:  # It failed.
        failed.append(label)  # Remember it for the end.


def py_sim(body, holiday=None):  # What the real bot.py does with a pretend email, in the same shape as the page's simulate(): what would the bot answer?
    text = bot.strip_quoted("\n" + body)  # Same steps as bot.handle: empty subject, a line break, the text.
    lang = "sv" if bot.is_swedish(text) else "en"  # Reply language.
    kind, topics = bot.classify(text)  # The decision.
    if holiday is not None:  # She's away: same as bot.handle's holiday branch.
        until = datetime.date.fromisoformat(holiday) if holiday else None  # Her return day, or none ("snart").
        return {"kind": "holiday", "lang": lang, "ids": [], "reply": bot.holiday_reply(lang, until)}  # The away reply.
    reply = bot.build_answer(topics, text, lang) if kind == "answer" else bot.unlisted_draft(topics, text, lang) if kind == "unlisted" else rules.HANDOFF_REPLY[lang] if kind == "handoff" else ""  # The reply text, if any (unlisted: the draft Latoya checks).
    return {"kind": kind, "lang": lang, "ids": [t["id"] for t in topics], "reply": reply}  # Everything the page also returns.


SAMPLES = [  # Pretend customer emails the page and bot.py must treat identically.
    "Hej! Vad kostar en klippning och kan jag boka tid hos Cintia?", "Hi, how much are tape extensions and where are you located?",  # Several questions, a stylist.
    "Jag är missnöjd med min färgning och vill ha pengarna tillbaka", "Hej Latoya, jag vill boka en tid", "Hi Latoya! Do you sell gift cards?",  # Complaint, greeting with a name, unknown.
    "I need to cancel my appointment tomorrow", "Är ni öppet på lördag?", "Kan jag omboka min tid hos Cintia?", "BOKA TID HOS ROSEMARY TACK",  # Cancel, hours, capitals.
    "Hej Latoya och Rosemary! Kan jag boka?", "What a nice surprise, thanks!", "Priser?", "Vad kostar löshår? Och flätor?",  # Two names, "surprise" isn't "pris".
    "Can I book with Rosemary next week? What does it cost?", "Ring mig gärna", "I want a refund", "Is there a human I can talk to?",  # English, hand-offs.
    "Hej\n\nJag vill boka.\n\nDen 3 dec. 2026 skrev Latoya:\n> Vad kostar det?", "Thanks!\n\nOn Mon, Dec 1, 2026 at 10:00 Latoya wrote:\n> price list",  # Quoted old messages.
    "> boka\n> priser\nHej, var ligger ni?", "Hej! Jag undrar om ni har kurser i hårförlängning", "I'd like to take a training class",  # Quoted lines, courses.
    "Where are you? Need directions.", "Hello, what time do you open on Sunday?", "hej hej", "", "🙂🙂 boka 🙂", "Adress: ?",  # Address, hours, empty, emoji.
    "Jag vill avboka min bokning", "Har ni lediga tider hos Latoya i morgon?", "can i book an appointment with cintia please", "Kostnad för tape extensions?",  # Cancel, stylists.
    "-----Original Message-----\nboka", "Hej!\n-----Ursprungligt meddelande-----\nVad kostar det?", "Hejsan, finns det en chef jag kan prata med?",  # Forwarded mail, manager.
    "booking@example.com wrote about prices", "Pris: 500kr? Bokning via Bokadirekt?", "Jag är besviken på min klippning, kan jag boka om?",  # Addresses, complaint wins.
    "  BOKNING  \r\n  hos cintia  ", "I want to reschedule and also ask about prices", "Hur hittar jag till er?", "Can you do braids?",  # Spaces, Windows line breaks.
    "Är du ansvarig för salongen?", "Hej, kan jag få en tid hos Rosemary nästa vecka?", "Hi!! I wanna book!!!",  # Owner question, booking.
    "Kan jag boka färgning?", "Kan jag boka färgning? Jag har långt hår", "Hi, I'd like to book box braids, small ones please", "Big box braids please, can I book?",  # Service links: lengths and sizes.
    "Kan jag boka klippning för mitt barn?", "Can I book a children's haircut?", "Vad kostar tape extensions?", "Hej, jag vill boka hårförlängning",  # Children's cut, extensions.
    "Kan jag boka färgning hos Cintia?", "Jag vill avboka min färgning", "How long does colouring take? I want to book", "Vad kostar en färgning?",  # Stylist wins, cancel, "how long".
    "Boka färga ögonbrynen", "Har ni öppet på lördag för slingor? Jag har kort hår", "Kan jag boka olaplex för långt hår och korta?", "Säljer ni presentkort? Vill boka",  # Eyebrows, added link, "presentkort".
    "Vill boka uppsättning till studentbalen", "Boka konsultation om hårförlängning", "Färgning: min dotter har kort hår och jag har långt hår, boka?",  # Updo, consultation, two lengths.
    "Kan jag boka balayage? Jag har långt hår", "Hi, can I book feed-in braids, three braids?", "Vill boka inbakade flätor", "Can I book beaded rows, 2 rows?",  # Balayage, feed-in braids, beaded rows.
    "Boka pärlrader, fyra rader", "Kan jag boka k-tips? 75 strands", "Can I book keratin extensions?", "Kan jag boka en keratinbehandling?",  # Beaded rows, K-tips, keratin treatment.
    "Vad kostar en balayage?", "Hej, gör ni naglar?", "Can I book a manicure and a haircut for my child?", "Jag är missnöjd med min balayage",  # Not on Bokadirekt: draft and flag; a complaint still wins.
]  # End of the samples.

PW = sync_playwright().start()  # Start Playwright.


def run(viewport, mobile, reduced=False):  # Opens the page in a fresh browser: phone or computer size, with or without "less motion": how is each run set up?
    browser = PW.chromium.launch()  # A new Chromium.
    ctx = browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1, bypass_csp=True, reduced_motion="reduce" if reduced else "no-preference")  # Screen size, touch, sharpness; CSP bypassed so axe can be injected.
    page = ctx.new_page()  # A tab.
    errors = []  # Script errors seen on the page.
    page.on("pageerror", lambda e: errors.append(str(e)))  # Uncaught errors.
    page.on("console", lambda m: m.type == "error" and "status of 4" not in m.text and errors.append(m.text))  # Console errors, except the expected 401/404/409/429 answers.
    page.on("request", lambda r: requests_seen.append(r.url))  # Every address the page asks for.
    page.goto(URL)  # Open the page.
    return browser, page, errors  # Hand them back.


axe_findings = {}  # Accessibility problems per screen.
EMOJI = re.compile(r"[🌀-🫿☀-➿←-⇿‹›✓✕️]")  # Emoji and symbol characters the page must not show: are there any?
emoji_found = []  # Screens that showed one.


def axe(page, where):  # Runs axe (WCAG A/AA and best practice) on the current screen and looks for emoji: is this screen accessible?
    found = EMOJI.findall(page.evaluate("document.body.innerText + [...document.querySelectorAll('[aria-label]')].map(n => n.getAttribute('aria-label')).join(' ')"))  # Visible text and screen-reader labels.
    if found:  # Any emoji or symbol.
        emoji_found.append(f"{where}: {found}")  # Remember where.
    page.evaluate("() => Promise.all(document.getAnimations().map(a => a.finished))")  # Let fade-ins finish first, so colours are final.
    if not page.evaluate("typeof axe !== 'undefined'"):  # axe not on this page yet.
        page.add_script_tag(content=AXE)  # Inject it.
    res = page.evaluate("async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }); return r.violations.map(v => v.id + ' (' + v.impact + '): ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')); }")  # Run it; one line per problem.
    if res:  # Problems found.
        axe_findings[where] = res  # Remember them.


overflow = []  # Screens wider than the phone.


def fits(page, where, width=375):  # Checks nothing sticks out sideways: does the screen fit the phone?
    w = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")  # Content width and window width.
    if w[0] > width or w[1] != width:  # Too wide.
        overflow.append(f"{where}: {w}")  # Remember where.


def rows(page):  # The question rows on the start page.
    return page.locator("a.row")  # Every row link.


def open_topic(page, name):  # Taps the question with this exact name and waits for it to open.
    page.locator("a.row", has=page.locator(".row-title", has_text=re.compile("^" + name + "$"))).click()  # Tap its row.
    page.wait_for_selector(".detail-title")  # Wait for the question screen.


def btn(page, name):  # The button with exactly this name.
    return page.get_by_role("button", name=name, exact=True)  # Found the way a screen reader would.


def lnk(page, name):  # The link with exactly this name.
    return page.get_by_role("link", name=name, exact=True)  # Found the way a screen reader would.


def toast(page, want):  # Waits for the green pop-up and returns its text: did it say "Sparat!"?
    page.wait_for_selector("#toast:not([hidden])")  # It appears.
    try:  # Give it a moment to show the expected words.
        page.wait_for_function("w => document.querySelector('#toast').textContent === w", arg=want, timeout=5000)  # Up to 5 seconds.
    except Exception:  # Never got there.
        pass  # The check below reports what it did say.
    return page.inner_text("#toast")  # Its text.


def test_ask(page, text):  # Types a pretend email into "Testa boten" and returns the result: what does the test box show?
    page.fill("#test-input", text)  # Type it.
    btn(page, "Testa").click()  # Tap Testa.
    page.wait_for_function("() => !document.querySelector('.typing')", timeout=5000)  # Wait for the "writing" dots to go.
    return page.inner_text(".test-result")  # The result text.


def settings():  # The fake repo's settings.json right now.
    return json.loads(files["settings.json"]["text"])  # As Python data.


def opt(page, name):  # The draft/send option with this title.
    return page.locator(".mode-option", has=page.locator(".mode-title", has_text=name))  # Found by its words.


def compare_all(page, holiday=None):  # Runs every sample through the page and bot.py: how many differ?
    mismatch = 0  # Differences so far.
    for sample in SAMPLES:  # Each pretend email.
        js = page.evaluate("b => { const r = simulate(b); return {kind: r.kind, lang: r.lang, ids: r.topics.map(t => t.id), reply: r.reply}; }", sample)  # The page's answer.
        if js != py_sim(sample, holiday):  # Not identical to the bot.
            mismatch += 1  # Count it.
            print("   MISMATCH:", repr(sample))  # Show which.
    return mismatch  # The count.


def login(page):  # Logs in with the right PIN and waits for the start page.
    page.fill("#pin-input", TEST_PIN)  # The PIN.
    btn(page, "Logga in").click()  # Log in.
    page.wait_for_selector("a.row")  # The start page.


SHOT = OUT_DIR  # Where screenshots go.

# ---------- Phone: login ----------
browser, page, errors = run({"width": 375, "height": 812}, True)  # An iPhone-sized phone.
check(page.is_visible("#pin-input") and page.get_attribute("#pin-input", "inputmode") == "numeric" and page.get_attribute("#pin-input", "type") == "password" and not page.is_visible("#footer"), "PIN login shown first, number pad, hidden digits, no bottom links")  # Login first.
axe(page, "login")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_0_login.png")  # Picture.
fits(page, "login")  # Fits?
btn(page, "Logga in").click()  # Log in with an empty box.
check("Rutan är tom" in page.inner_text("#app") and page.evaluate("document.activeElement.classList.contains('error')"), "empty PIN: explains what to do, focus on the message")  # Explained.
page.fill("#pin-input", "111111")  # A wrong PIN.
btn(page, "Logga in").click()  # Try it.
page.wait_for_function("() => document.querySelector('#app').innerText.includes('PIN-koden stämmer inte')", timeout=5000)  # Wait for the message.
check("PIN-koden stämmer inte" in page.inner_text("#app") and page.is_visible("#pin-input"), "wrong PIN: Swedish message, still on the PIN screen")  # Explained in Swedish.
cookie = [c for c in page.context.cookies() if c["name"] == "latoya_session"]  # No session yet.
check(not cookie, "wrong PIN: no login cookie")  # Not logged in.
login(page)  # The right PIN.
cookie = [c for c in page.context.cookies() if c["name"] == "latoya_session"]  # The login cookie.
check(len(cookie) == 1 and cookie[0]["httpOnly"] and cookie[0]["sameSite"] == "Strict" and page.evaluate("document.cookie") == "", "right PIN: login cookie the page's scripts can't read, never sent by other sites")  # Safe cookie.
sessions_text = open(os.path.join(DATA, "sessions.json"), encoding="utf-8").read()  # What the server stored.
check(cookie[0]["value"] not in sessions_text and TEST_PIN not in open(os.path.join(DATA, "config.json"), encoding="utf-8").read(), "the laptop stores neither the session key nor the PIN, only scrambled forms")  # Only hashes.
check(page.locator("#bot-status").inner_text() == "Boten har inte kollat din e-post än. Det sker inom en halvtimme.", "status line: no run yet")  # No status yet.
check(rows(page).count() == N, f"{N} question rows on start page")  # Every question listed.
check(page.inner_text("a.row >> nth=0").replace("\n", " ").startswith("Bokning skickar bokningslänken") and page.locator("a.row >> nth=0").locator("svg.icon").count() == 2, "row: line icon, name, summary, thin arrow")  # Row layout.
check(page.get_attribute("a.row >> nth=0", "href") == "#fraga/booking", "rows are real links with their own address")  # Real links.
check(page.evaluate("[...document.querySelectorAll('.row-icon, .row-chevron')].every(n => n.getAttribute('aria-hidden') === 'true')"), "decorative pictures hidden from screen readers")  # Icons hidden.

# ---------- Status line from the laptop ----------
run_time = datetime.datetime.now().replace(second=0, microsecond=0)  # A run just now.
laptop.write_json(os.path.join(DATA, "status.json"), {"time": run_time.isoformat(), "ok": True, "kind": "", "alerted": False})  # As run_bot.py writes it after a good run.
page.reload()  # Load it.
page.wait_for_selector("#bot-status")  # The line.
check(page.inner_text("#bot-status") == f"Boten kollade din e-post senast i dag {run_time:%H:%M}.", "status line: last good run, in plain words")  # Plain words.
laptop.write_json(os.path.join(DATA, "status.json"), {"time": run_time.isoformat(), "ok": False, "kind": "login", "alerted": True})  # A failed login.
page.reload()  # Load it.
page.wait_for_selector("#bot-status")  # The line.
status_text = page.inner_text("#bot-status")  # Its words.
check("kom inte in i din e-post" in status_text and "Byt e-postlösenord" in status_text and "Austin har fått ett mejl" in status_text and "error" in page.get_attribute("#bot-status", "class"), "status line: wrong password explained, what to do, and that Austin knows")  # Clear.
axe(page, "start with failed run")  # Accessible?
laptop.write_json(os.path.join(DATA, "status.json"), {"time": run_time.isoformat(), "ok": False, "kind": "network", "alerted": False})  # No internet.
page.reload()  # Load it.
page.wait_for_selector("#bot-status")  # The line.
check("Kolla att datorn har internet" in page.inner_text("#bot-status") and "Austin" not in page.inner_text("#bot-status"), "status line: no internet explained")  # Clear.
laptop.write_json(os.path.join(DATA, "status.json"), {"time": run_time.isoformat(), "ok": False, "kind": "nopassword", "alerted": False})  # No password saved.
page.reload()  # Load it.
page.wait_for_selector("#bot-status")  # The line.
check("inget lösenord" in page.inner_text("#bot-status") and "Byt e-postlösenord" in page.inner_text("#bot-status"), "status line: missing password names the shortcut to use")  # Clear.
os.remove(os.path.join(DATA, "status.json"))  # Back to no status for the rest.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.

# ---------- Draft/send switch ----------
check([page.locator("main section").nth(i).locator("h2").inner_text() for i in range(3)] == ["Boten är på eller av", "Ledighet", "Hur boten svarar"], "on/off switch first, then holiday, then draft/send on the start page")  # Order.
check(opt(page, "Boten skriver utkast").get_attribute("aria-pressed") == "true" and opt(page, "Boten skickar svar själv").get_attribute("aria-pressed") == "false" and "På nu" in opt(page, "Boten skriver utkast").inner_text(), "switch shows drafts is on now")  # Starts on drafts.
check(min(page.evaluate("[...document.querySelectorAll('.mode-option')].map(b => b.getBoundingClientRect().height)")) >= 80, "switch options are big (80px+)")  # Big targets.
n0 = repo["n"]  # Saves so far.
opt(page, "Boten skickar svar själv").click()  # Tap "send".
check("utan att du läser dem först" in page.inner_text(".confirm") and "aldrig automatiskt" in page.inner_text(".confirm") and page.evaluate("document.activeElement.className") == "confirm-question", "turning on sending asks first, says complaints stay safe, focus on the question")  # Asks first.
check(repo["n"] == n0 and settings()["mode"] == "draft", "nothing saved before she confirms")  # Nothing saved yet.
axe(page, "send confirm")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_7_send_confirm.png")  # Picture.
fits(page, "send confirm")  # Fits?
btn(page, "Avbryt").click()  # Cancel.
check(page.locator(".confirm").count() == 0 and settings()["mode"] == "draft" and repo["n"] == n0, "Avbryt: nothing changes")  # Nothing changed.
opt(page, "Boten skickar svar själv").click()  # Tap "send" again.
btn(page, "Ja, skicka själv").click()  # Confirm.
page.wait_for_selector("#mode-saved.good")  # The green line.
check(page.inner_text("#mode-saved") == "Boten skickar nu svar själv" and page.locator("#toast:not([hidden])").count() == 0, "green 'Boten skickar nu svar själv' right under the switch, nothing covering it")  # Confirmed in place.
check(settings()["mode"] == "send" and settings()["holiday"] == {"on": False, "until": ""} and settings()["summary"]["on"] is True and repo["commits"][-1] == "Läge: boten skickar svar själv", "settings.json saved as send with a clear note, holiday and summary kept")  # Saved right.
check(opt(page, "Boten skickar svar själv").get_attribute("aria-pressed") == "true" and "På nu" in opt(page, "Boten skickar svar själv").inner_text(), "switch now shows sending is on")  # Switch moved.
page.screenshot(path=f"{SHOT}/phone_8_send_on.png")  # Picture.
fits(page, "send on")  # Fits?
check("skickas direkt" in test_ask(page, "Vad kostar en klippning?"), "test box says the answer is sent straight away in send mode")  # Test box knows the mode.
check("aldrig på själv" in test_ask(page, "Jag är missnöjd och vill prata med chefen"), "test box: complaints are never answered automatically")  # Complaints safe.
n1 = repo["n"]  # Saves so far.
opt(page, "Boten skriver utkast").click()  # Back to drafts.
page.wait_for_function("() => document.querySelector('#mode-saved')?.textContent === 'Boten skriver nu utkast'", timeout=5000)  # Wait for the new green line.
check(page.locator(".confirm").count() == 0 and page.inner_text("#mode-saved") == "Boten skriver nu utkast" and settings()["mode"] == "draft" and "summary" in settings() and repo["n"] == n1 + 1, "back to drafts: no question, saved at once")  # No question.
check("hamnar i Utkast" in test_ask(page, "Vad kostar en klippning?"), "test box says the answer goes to Drafts in draft mode")  # Test box knows.
repo["mode"] = "conflict"  # Pretend someone else saves first.
opt(page, "Boten skickar svar själv").click()  # Try "send".
btn(page, "Ja, skicka själv").click()  # Confirm.
page.wait_for_selector(".error")  # The problem message.
check("Läget ändrades på ett annat ställe" in page.inner_text(".error") and settings()["mode"] == "draft" and opt(page, "Boten skriver utkast").get_attribute("aria-pressed") == "true", "conflict: clear message, mode unchanged")  # Nothing overwritten.
repo["mode"] = "ok"  # Normal again.
page.reload()  # Reload the page.
page.wait_for_selector("a.row")  # Start page.
check(page.locator(".error").count() == 0, "message gone after reload")  # Clean.

# ---------- On/off switch ----------
def power(page, name):  # The on/off option with this title.
    return page.locator(".power-option", has=page.locator(".mode-title", has_text=name))  # Found by its words.


before_power = settings()  # Every setting before switching off.
check(power(page, "Boten är på").get_attribute("aria-pressed") == "true" and "Just nu" in power(page, "Boten är på").inner_text() and "on" not in before_power, "no 'on' in settings.json yet: the switch shows the bot as on")  # On by default.
check(min(page.locator(".power-option").evaluate_all("bs => bs.map(b => b.getBoundingClientRect().height)")) >= 80, "on/off options are big (80px+)")  # Big targets.
n0 = repo["n"]  # Saves so far.
power(page, "Boten är av").click()  # Switch off.
page.wait_for_selector("#power-saved.good")  # The green line.
check(page.locator(".confirm").count() == 0 and repo["n"] == n0 + 1 and repo["commits"][-1] == "Boten av", "switching off: no question, saved at once with the note 'Boten av'")  # Saved.
check(settings() == {**before_power, "on": False}, "settings.json: only 'on' changed; mode, holiday and summary exactly as before")  # Other settings unchanged.
check(page.inner_text("#power-saved") == "Boten är av. Den rör inte din e-post förrän du slår på den igen." and "används först när du slår på den igen" in page.inner_text("main section >> nth=0"), "green line under the switch, and a note that the settings below wait")  # Explained.
check(power(page, "Boten är av").get_attribute("aria-pressed") == "true" and "Just nu" in power(page, "Boten är av").inner_text() and power(page, "Boten är på").get_attribute("aria-pressed") == "false", "switch now shows the bot as off, marked 'Just nu'")  # Switch moved.
with open(settings_check := os.path.join(OUT_DIR, "settings_check.json"), "w", encoding="utf-8") as out:  # A copy of the saved settings for bot.py.
    out.write(files["settings.json"]["text"])  # The saved text.
check(bot.read_settings(settings_check)["on"] is False, "bot.py reads the saved switch as off")  # The bot agrees.
page.evaluate("scrollTo(0, 0)")  # Back to the top.
page.screenshot(path=f"{SHOT}/phone_12_bot_off_top.png")  # Picture of the switch while off.
r = test_ask(page, "Vad kostar en klippning?")  # A normal question.
check("Boten är av" in r and "inget svar, inget utkast och ingen flagga" in r and page.locator(".bubble-bot").count() == 0 and page.evaluate("b => simulate(b).kind", "Jag är missnöjd") == "off", "test box while off: no reply at all, even for complaints, and says why")  # Nothing.
axe(page, "bot off")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_12_bot_off.png")  # Picture.
fits(page, "bot off")  # Fits?
power(page, "Boten är av").click()  # Tap the option that's already on.
check(repo["n"] == n0 + 1, "tapping the chosen option again saves nothing")  # No double save.
repo["mode"] = "conflict"  # Pretend someone else saves first.
power(page, "Boten är på").click()  # Try to switch on.
page.wait_for_selector(".error")  # The problem message.
check("Inställningen ändrades på ett annat ställe" in page.inner_text(".error") and settings()["on"] is False and power(page, "Boten är av").get_attribute("aria-pressed") == "true", "conflict: clear message, still off, nothing overwritten")  # Safe.
repo["mode"] = "ok"  # Normal again.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.
power(page, "Boten är på").click()  # Switch on.
page.wait_for_selector("#power-saved.good")  # Saved.
check(settings() == {**before_power, "on": True} and repo["commits"][-1] == "Boten på" and page.locator(".note", has_text="Boten är av just nu").count() == 0, "switching on: saved with 'Boten på', other settings unchanged, off note gone")  # On again.
check("hamnar i Utkast" in test_ask(page, "Vad kostar en klippning?"), "test box answers normally again")  # Normal.

# ---------- Holiday switch ----------
today = datetime.date.today()  # Today.


def iso(day):  # A date as "2026-12-27".
    return day.isoformat()  # As text.


def hol():  # The holiday part of the fake settings.json.
    return settings()["holiday"]  # E.g. {"on": true, "until": "2026-12-15"}.


holiday_option = page.locator(".mode-option.holiday-open")  # The big "Jag är ledig" option.
check(holiday_option.is_visible() and page.locator(".holiday-status").count() == 0 and page.locator("#holiday-date").count() == 0, "holiday off: one big 'Jag är ledig' option, no date box yet")  # Off at first.
check(holiday_option.bounding_box()["height"] >= 80, "holiday option is big (80px+)")  # Big target.
n0 = repo["n"]  # Saves so far.
holiday_option.click()  # Tap it.
check(page.evaluate("document.activeElement.className") == "holiday-form" and page.evaluate("document.activeElement.getAttribute('aria-labelledby')") == "holiday-date-label" and page.get_attribute("#holiday-date", "type") == "date" and page.get_attribute("#holiday-date", "min") == iso(today + datetime.timedelta(days=1)), "tapping it opens a calendar date box (phone: focus on the box, no picker popping up), tomorrow at the earliest")  # Date box.
check(page.locator("label[for=holiday-date]").inner_text() == "Vilken dag är du tillbaka?" and repo["n"] == n0, "date box asks 'Vilken dag är du tillbaka?', nothing saved yet")  # The question.
axe(page, "holiday form")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_9_holiday_form.png")  # Picture.
fits(page, "holiday form")  # Fits?
btn(page, "Avbryt").click()  # Cancel.
check(page.locator("#holiday-date").count() == 0 and "holiday-open" in page.evaluate("document.activeElement.className") and repo["n"] == n0 and hol()["on"] is False, "Avbryt: box closes, focus back on the option, nothing saved")  # Nothing changed.
holiday_option.click()  # Open again.
page.fill("#holiday-date", iso(today))  # Today as return day.
btn(page, "Slå på ledigt").click()  # Try it.
check("Välj en dag efter i dag" in page.inner_text(".holiday-form .error") and page.evaluate("document.activeElement.id") == "holiday-date-error" and page.get_attribute("#holiday-date", "aria-invalid") == "true" and repo["n"] == n0, "today as return day: explained, focus on the message, nothing saved")  # Refused.
page.fill("#holiday-date", iso(today + datetime.timedelta(days=800)))  # Years ahead.
btn(page, "Slå på ledigt").click()  # Try it.
check("inom ett år" in page.inner_text(".holiday-form .error") and repo["n"] == n0, "return day years ahead: asks to check the year")  # Refused.
back = today + datetime.timedelta(days=10)  # A sensible return day.
page.fill("#holiday-date", iso(back))  # Pick it.
btn(page, "Slå på ledigt").click()  # Turn on.
page.wait_for_selector("#holiday-saved.good")  # The green line.
sv_date = bot.holiday_date_text(back, "sv")  # The bot's own words for that day.
check(hol() == {"on": True, "until": iso(back)} and settings()["mode"] == "draft" and settings()["summary"]["on"] is True, "holiday saved to settings.json, mode and summary kept")  # Saved right.
check(repo["commits"][-1] == "Ledig, tillbaka " + sv_date, f"clear save note 'Ledig, tillbaka {sv_date}'")  # Clear note.
settings_check = os.path.join(OUT_DIR, "settings_check.json")  # A copy of the saved settings for bot.py.
with open(settings_check, "w", encoding="utf-8") as out:  # Write it.
    out.write(files["settings.json"]["text"])  # The saved text.
check(bot.read_settings(settings_check, today)["holiday"] == {"until": back}, "bot.py reads the saved holiday as on, back on that day")  # The bot agrees.
status = page.inner_text(".holiday-status")  # The status box.
check("Du är ledig" in status and "Tillbaka " + sv_date in status and "På nu" in status and page.locator(".holiday-status").evaluate("n => n.tagName") == "DIV", "switch shows 'Du är ledig', the return day and 'På nu' (a status, not a button)")  # Status.
check(page.inner_text("#holiday-saved") == "Du är ledig nu. Kunderna får frånvarosvaret." and page.evaluate("document.activeElement.id") == "holiday-saved", "green line under the switch, focus on it")  # Confirmed.
prev = page.inner_text(".holiday-preview")  # The away reply preview.
check("Latoya är ledig och är tillbaka " + sv_date in prev and "Bokningssidan" in prev and "https://" not in prev and "will be back" in prev, "away reply shown as the bot's bubble, both languages, named booking link")  # Preview.
check("flaggas" in page.inner_text("#app") and btn(page, "Jag är tillbaka nu").is_visible() and btn(page, "Ändra dagen").is_visible(), "says everything is flagged; 'Jag är tillbaka nu' and 'Ändra dagen' shown")  # Buttons.
axe(page, "holiday on")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_10_holiday_on.png", full_page=True)  # Picture.
fits(page, "holiday on")  # Fits?
r = test_ask(page, "Vad kostar en klippning?")  # Test while away.
check("Latoya är ledig" in r and "hamnar i Utkast" in r and "flaggas" in r, "test box while away: away reply, goes to Drafts, flagged")  # Away reply.
check("klagomål" in test_ask(page, "Jag är missnöjd och vill prata med chefen"), "test box while away: complaint only a draft")  # Complaints safe.
check("”naglar”" in test_ask(page, "Gör ni naglar?") and "bara i Utkast" in page.inner_text(".test-result"), "test box while away: unlisted treatment only a draft")  # Treatments we can't book stay drafts too.
check(compare_all(page, iso(back)) == 0, f"away reply matches bot.py exactly on all {len(SAMPLES)} sample emails")  # Same as the bot.
btn(page, "Ändra dagen").click()  # Change the day.
check(page.input_value("#holiday-date") == iso(back) and btn(page, "Spara dagen").is_visible(), "'Ändra dagen' opens the box with the current day filled in")  # Prefilled.
next_year = datetime.date(today.year + 1, 1, 5)  # A day next year.
page.fill("#holiday-date", iso(next_year))  # Pick it.
btn(page, "Spara dagen").click()  # Save.
page.wait_for_function("() => document.querySelector('#holiday-saved')?.textContent === 'Den nya dagen är sparad.'", timeout=5000)  # Wait for the new green line.
ny_sv = bot.holiday_date_text(next_year, "sv")  # The bot's words, with the year.
check(hol()["until"] == iso(next_year) and ny_sv.endswith(str(next_year.year)) and "Tillbaka " + ny_sv in page.inner_text(".holiday-status"), f"new day saved; next year's date says the year ({ny_sv})")  # Year shown.
check(page.evaluate("b => simulate(b).reply", "Hi, can I book?") == bot.holiday_reply("en", next_year), "English away reply with a year matches bot.py")  # Same as the bot.
btn(page, "Ändra dagen").click()  # Change again.
page.fill("#holiday-date", "")  # No day.
btn(page, "Spara dagen").click()  # Save.
page.wait_for_function("() => document.querySelector('.holiday-status')?.textContent.includes('snart')", timeout=5000)  # Wait for "snart".
check(hol() == {"on": True, "until": ""} and "Tillbaka snart" in page.inner_text(".holiday-status") and repo["commits"][-1] == "Ledig, tillbaka snart", "empty day allowed: 'Tillbaka snart'")  # Allowed.
check(page.evaluate("b => simulate(b).reply", "Hej, kan jag boka?") == bot.holiday_reply("sv", None), "'snart' away reply matches bot.py")  # Same as the bot.
n2 = repo["n"]  # Saves so far.
btn(page, "Jag är tillbaka nu").click()  # Back from holiday.
page.wait_for_function("() => document.querySelector('#holiday-saved')?.textContent.startsWith('Välkommen')", timeout=5000)  # Wait for "Välkommen tillbaka".
check(hol() == {"on": False, "until": ""} and repo["n"] == n2 + 1 and repo["commits"][-1] == "Tillbaka från ledigheten", "'Jag är tillbaka nu': off at once, no question, welcome back")  # Off.
check(holiday_option.is_visible() and "hamnar i Utkast" in test_ask(page, "Vad kostar en klippning?") and "Latoya är ledig" not in page.inner_text(".test-result"), "after coming back: normal answers again")  # Normal again.
files["settings.json"]["text"] = json.dumps({**settings(), "holiday": {"on": True, "until": iso(today - datetime.timedelta(days=1))}})  # A holiday whose return day has passed.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.
check(holiday_option.is_visible() and page.locator(".holiday-status").count() == 0, "return day passed: shown as working, like the bot")  # Over.
files["settings.json"]["text"] = json.dumps({**settings(), "holiday": {"on": True, "until": iso(today)}})  # Return day is today.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.
check(page.locator(".holiday-status").count() == 0, "return day is today: working again")  # Over.
repo["mode"] = "conflict"  # Pretend someone else saves first.
holiday_option.click()  # Open the box.
page.fill("#holiday-date", iso(back))  # Pick a day.
btn(page, "Slå på ledigt").click()  # Try to save.
page.wait_for_selector(".error")  # The problem message.
check("Ledigheten ändrades på ett annat ställe" in page.inner_text(".error") and hol()["until"] == iso(today), "holiday conflict: clear message, nothing overwritten")  # Nothing overwritten.
repo["mode"] = "ok"  # Normal again.
files["settings.json"]["text"] = json.dumps({**settings(), "holiday": {"on": False, "until": ""}})  # Holiday off for the rest.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.

# ---------- Test box: same as bot.py ----------
check(compare_all(page) == 0, f"test box matches bot.py exactly on all {len(SAMPLES)} sample emails")  # Same as the bot.
check(page.evaluate("parseFloat(getComputedStyle(document.body).fontSize)") >= 18, "base text >= 18px")  # Big text.
check(page.evaluate("getComputedStyle(document.body).fontFamily").startswith('"Atkinson Hyperlegible Next"') and page.evaluate("document.fonts.check('19px \"Atkinson Hyperlegible Next\"')"), "easy-to-read font loaded from the page itself")  # The font.
sizes = page.evaluate("[...document.querySelectorAll('.btn, a.row, .text-button')].filter(b => b.offsetParent).map(b => Math.round(b.getBoundingClientRect().height))")  # Heights of every visible button and row.
check(min(sizes) >= 48, f"every button and row >= 48px tall (smallest {min(sizes)}px)")  # Big targets.
check(page.evaluate("Math.min(...[...document.querySelectorAll('.help-button')].map(b => b.getBoundingClientRect().height))") >= 44, "'?' buttons >= 44px")  # Help buttons too.
n_before_tests = repo["n"]  # Saves before testing.
btn(page, "Testa").click()  # Test with an empty box.
check("Rutan är tom" in page.inner_text(".test-result"), "empty test explains what to do")  # Explained.
page.fill("#test-input", "Hej! Vad kostar en klippning och kan jag boka tid hos Cintia?")  # A real question.
btn(page, "Testa").click()  # Test.
check(page.locator(".typing").count() == 1, "'bot is writing' dots show first")  # Dots.
page.wait_for_selector(".bubble-bot")  # The answer.
res = page.inner_text(".test-result")  # Its text.
check("Kunden" in res and "Boten svarar" in res and "Bokning" in res and "Priser" in res and "Cintias bokningssida" in res and "Prislistan" in res and page.locator(".bubble-bot a.link-button svg.icon").count() >= 2 and "https://" not in res, "test shows a conversation with named links, no raw addresses")  # Conversation.
check("Inget skickades" in res, "test says nothing was sent")  # Reassurance.
r = test_ask(page, "Hej! Kan jag boka box braids, stora?")  # A named service.
check("Boka Boxbraid stor" in r and "”Boxbraid stor”" in r and "https://" not in r and page.get_attribute(".bubble-bot a.link-button >> nth=0", "href").endswith("boxbraid-stor-3143486?ss=3143486"), "test box: a named service gets its own booking link, shown as 'Boka Boxbraid stor'")  # Service link.
r = test_ask(page, "Kan jag boka färgning?")  # A service with lengths, no length given.
check("Boka Färgning (mellankort)" in r and "flera längder" in r and "Bokningssidan" in r, "test box: guessed length also offers the general booking page")  # Note with general page.
r = test_ask(page, "Kan jag boka balayage? Jag har långt hår")  # A treatment that isn't on Bokadirekt.
check("”balayage”" in r and "inte går att boka" in r and "kvällssammanfattningen" in r and "Boka Flerfärg" not in r and "boka-tjanst" not in page.inner_html(".test-result"), "test box: balayage gets no service link, says it's only a draft, flagged for the evening summary")  # Unlisted.
check("Bokningssidan" in test_ask(page, "Hej, jag vill boka en tid") and "Boka " not in page.inner_text(".bubble-bot"), "test box: no service named, general booking page")  # Fallback.
axe(page, "start page with test")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_1_start_test.png", full_page=True)  # Picture.
fits(page, "start")  # Fits?
check("klagomål" in test_ask(page, "I want to speak to the manager, I want a refund"), "test: complaint shows hand-off")  # Hand-off.
check("känner inte igen" in test_ask(page, "Säljer ni presentkort?"), "test: unknown question explained")  # Unknown.
check(repo["n"] == n_before_tests, "testing saved nothing")  # Nothing saved.
page.locator(".help-button").first.click()  # Tap the first "?".
check(page.locator(".help-text").first.is_visible() and page.get_attribute(".help-button >> nth=0", "aria-expanded") == "true", "'?' unfolds help and tells screen readers")  # Help opens.

# ---------- Treatments that can't be booked (the list in answers.json) ----------
def unlisted_box(page):  # The "Behandlingar som inte går att boka" part of the start page.
    return page.locator("section.block", has=page.locator("h2", has_text="Behandlingar som inte går att boka"))  # Found by its heading.


def saved_list():  # The list in the fake repo's answers.json right now.
    return json.loads(files["answers.json"]["text"]).get("unlisted")  # E.g. ["balayage", ...].


def sync_bot_with_repo():  # Makes the real bot use the page's latest saved answers and list, so they can be compared.
    after = os.path.join(OUT_DIR, "answers_now.json")  # A scratch copy.
    with open(after, "w", encoding="utf-8") as out:  # Write it.
        out.write(files["answers.json"]["text"])  # The text the page saved.
    rules.TOPICS = rules.load_topics(after)  # Her answers, as the bot would load them.
    rules.UNLISTED_WORDS = rules.load_unlisted_words(after)  # Her list, as the bot would load it.


box = unlisted_box(page)  # The list part.
first_list = saved_list()  # The list we started with.
check(box.is_visible() and box.locator("li.chip").count() == len(first_list) and box.locator("ul.chips").get_attribute("aria-labelledby"), "start page shows 'Behandlingar som inte går att boka' as a named list of bubbles")  # Shown.
check(box.locator("li.chip", has_text="balayage").locator("button").get_attribute("aria-label") == "Ta bort balayage från listan", "each bubble's cross says what it removes")  # Labelled crosses.
check(min(box.locator("button").evaluate_all("bs => bs.map(b => b.getBoundingClientRect().height)")) >= 40, "the crosses and 'Lägg till' are big enough to tap (40px+)")  # Big targets.
n0 = repo["n"]  # Saves so far.
box.get_by_role("button", name="Lägg till", exact=True).click()  # Add with an empty box.
check("Rutan är tom" in box.inner_text() and page.evaluate("document.activeElement.id") == "unlisted-error" and page.get_attribute("#unlisted-word", "aria-invalid") == "true", "empty box: explained, focus on the message, box marked")  # Explained.
for typed, words, label in [("tack", "nästan alla mejl", "everyday word refused"), ("färgning", "går att boka på Bokadirekt", "bookable service refused"), ("balayage", "finns redan i listan", "duplicate refused"), ("ok", "för kort", "too short refused")]:  # Words that can't go on the list.
    page.fill("#unlisted-word", typed)  # Type it.
    page.press("#unlisted-word", "Enter")  # Add with Enter.
    check(words in box.locator(".error").inner_text() and repo["n"] == n0, f"list: {label} ('{typed}'), nothing saved")  # Refused.
check(page.input_value("#unlisted-word") == "ok", "a refused word stays in the box to fix")  # Her typing kept.
axe(page, "unlisted list error")  # Accessible?
page.fill("#unlisted-word", "Piercing, tatuering")  # Two new treatments, with a capital.
box.get_by_role("button", name="Lägg till", exact=True).click()  # Add them.
page.wait_for_selector("#unlisted-saved.good")  # The green line.
check(saved_list() == first_list + ["piercing", "tatuering"] and repo["commits"][-1] == "Går inte att boka: piercing, tatuering", "both saved to answers.json, lowercase, with a clear note")  # Saved.
check(len(json.loads(files["answers.json"]["text"])["topics"]) == N, "her answers untouched by the list change")  # Topics kept.
check(page.inner_text("#unlisted-saved") == "Tillagt: ”piercing”, ”tatuering”. Frågor om det hamnar nu i Utkast och flaggas." and page.input_value("#unlisted-word") == "" and box.locator(".error").count() == 0, "green line says what was added; box emptied; old problem gone")  # Confirmed.
check(page.evaluate("document.activeElement.id") == ("unlisted-word" if page.evaluate("FINE_POINTER.matches") else "unlisted-saved"), "after adding: cursor back in the box with a mouse, focus on the green line on a touch phone (no keyboard popping up)")  # Focus follows the pointer, as the page decides.
axe(page, "unlisted list saved")  # Accessible?
box.scroll_into_view_if_needed()  # Bring it into view for the picture.
page.screenshot(path=f"{SHOT}/phone_11_unlisted.png")  # Picture.
fits(page, "unlisted list")  # Fits?
r = test_ask(page, "Hej! Gör ni piercing?")  # The new word in the test box.
check("”piercing”" in r and "inte går att boka" in r, "test box uses the new word straight away")  # Used at once.
sync_bot_with_repo()  # The bot reads the newly saved list.
check(bot.classify("hej! gör ni piercing?")[0] == "unlisted" and compare_all(page) == 0, "bot.py reads the saved list the same way; test box still matches bot.py on every sample")  # Same as the bot.
box.locator("li.chip", has_text="piercing").get_by_role("button").click()  # Remove "piercing".
page.wait_for_function("() => document.querySelector('#unlisted-saved')?.textContent.startsWith('Borttaget')", timeout=5000)  # Wait for the green line.
check("piercing" not in saved_list() and "tatuering" in saved_list() and repo["commits"][-1] == "Går att svara på igen: piercing", "the cross removes it at once, with a clear note")  # Removed.
check(page.evaluate("document.activeElement.id") == "unlisted-saved" and "svarar nu på frågor om det som vanligt" in page.inner_text("#unlisted-saved"), "after removing: focus on the green line, which says the bot answers it again")  # Confirmed.
undo = box.get_by_role("button", name="Lägg tillbaka ”piercing”", exact=True)  # The undo button.
check(undo.is_visible(), "after removing: 'Lägg tillbaka ”piercing”' offered right under the green line")  # Undo offered.
page.keyboard.press("Tab")  # From the focused green line, one Tab.
check(page.evaluate("document.activeElement.textContent") == "Lägg tillbaka ”piercing”", "keyboard: the undo button is the next stop after the green line")  # Reachable.
undo.click()  # Undo.
page.wait_for_function("() => document.querySelector('#unlisted-saved')?.textContent.startsWith('Tillagt')", timeout=5000)  # Wait for the green line.
check("piercing" in saved_list() and repo["commits"][-1] == "Går inte att boka: piercing" and box.get_by_role("button", name=re.compile("^Lägg tillbaka")).count() == 0, "undo puts it back and saves; the undo button goes away")  # Back.
box.locator("li.chip", has_text="piercing").get_by_role("button").click()  # Remove it again for the next checks.
page.wait_for_function("() => document.querySelector('#unlisted-saved')?.textContent.startsWith('Borttaget')", timeout=5000)  # Removed.
check("inte går att boka" not in test_ask(page, "Hej! Gör ni piercing?"), "removed word: test box no longer drafts it")  # Gone.
repo["mode"] = "conflict"  # Pretend someone else saves first.
page.fill("#unlisted-word", "smycken")  # A new word.
page.press("#unlisted-word", "Enter")  # Add it.
page.wait_for_selector("#unlisted-error")  # The problem message.
check("ändrades på ett annat ställe" in page.inner_text("#unlisted-error") and box.locator("li.chip", has_text="smycken").count() == 0 and "smycken" not in saved_list() and page.input_value("#unlisted-word") == "smycken", "conflict: clear message, list as before, her typing kept")  # Nothing overwritten.
repo["mode"] = "ok"  # Normal again.

# ---------- Her own answer wins over the list ----------
answers_before = dict(files["answers.json"])  # The answers file as it is now, to put back afterwards.
own = json.loads(files["answers.json"]["text"])  # Her answers.
own["topics"].append({"id": "nails", "title": "Naglar", "icon": "chat", "summary": "", "keywords": ["naglar", "nagelvård"], "answer": {"sv": "Ja, vi gör naglar. Boka på https://www.bokadirekt.se/places/latoya-har-skonhet-59717", "en": "Yes, we do nails."}})  # Her own nails answer, with a word that's on the list.
files["answers.json"] = {"text": json.dumps(own, ensure_ascii=False, indent=2), "sha": "own-1"}  # Saved somewhere else, e.g. on her phone.
page.reload()  # Load it.
page.wait_for_selector("a.row")  # Start page.
r = test_ask(page, "Hej! Gör ni naglar?")  # Her word.
check("Ja, vi gör naglar" in r and "inte går att boka" not in r and "hamnar i Utkast" in r, "her own 'Naglar' answer wins over the list: answered normally (drafts mode)")  # Her answer.
check("”fransar”" in test_ask(page, "Gör ni naglar och fransar?"), "a listed word her answer doesn't use still goes to her")  # Not covered.
sync_bot_with_repo()  # The bot reads her answer too.
check(bot.classify("hej! gör ni naglar?")[0] == "answer" and compare_all(page) == 0 and page.evaluate("b => simulate(b).kind", "Gör ni naglar och fransar?") == bot.classify("gör ni naglar och fransar?")[0], "bot.py agrees: her answer wins, other words still drafted; every sample matches")  # Same as the bot.
page.fill("#unlisted-word", "nagelvård")  # A word her answer uses.
page.press("#unlisted-word", "Enter")  # Add it.
page.wait_for_selector("#unlisted-saved.good")  # Saved.
check("eget svar med samma ord (”Naglar”)" in page.inner_text("#unlisted-saved"), "adding a word her answer uses: allowed, and the green line says her answer still wins")  # Explained.
open_topic(page, "Naglar")  # Open her answer.
lnk(page, "Ändra svaret").click()  # Edit.
page.wait_for_selector(".steps")  # The editor.
btn(page, "Nästa").click()  # Step 2, the words.
check("står bland behandlingarna som inte går att boka" in page.inner_text("#app") and "gäller ditt svar" in page.inner_text("#app"), "editing her answer's words: a note says her answer wins over the list")  # Note.
axe(page, "edit words with unlisted note")  # Accessible?
btn(page, "Avbryt utan att spara").click()  # Leave without changes.
page.wait_for_selector(".detail-title")  # The question screen.
files["answers.json"] = {**answers_before, "sha": "own-2"}  # Put the answers back as they were, as a newer version.
sync_bot_with_repo()  # The bot reads them again.
page.goto(URL)  # Start page.
page.wait_for_selector("a.row")  # Loaded.
check(rows(page).count() == N and "nagelvård" not in saved_list(), "answers back as before for the rest of the test")  # Restored.

# ---------- One question ----------
open_topic(page, "Priser")  # Open "Priser".
check(page.evaluate("location.hash") == "#fraga/prices", "question screen has its own address")  # Own address.
det = page.inner_text("#app")  # Its text.
check("När kunden skriver…" in det and "…svarar boten:" in det and "Prislistan" in det and "https://" not in det, "question: plain words, link as named link")  # Plain words.
check("You can find" not in det, "English hidden by default")  # English folded.
btn(page, "Visa engelska svaret").click()  # Unfold English.
check("You can find all our prices" in page.inner_text("#app") and btn(page, "Dölj engelska svaret").get_attribute("aria-expanded") == "true", "English unfolds on tap")  # Shown.
axe(page, "question")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_2_question.png", full_page=True)  # Picture.
fits(page, "question")  # Fits?
page.go_back()  # Phone back button.
page.wait_for_selector("a.row")  # Start page.
check(rows(page).count() == N, "phone back button returns to list")  # Back works.
open_topic(page, "Priser")  # Open it again.
check(page.inner_text(".detail-title h2") == "Priser", "tapping the same question again after going back opens it")  # Opens.
n = page.evaluate("history.length")  # Browser history length.
lnk(page, "Alla frågor").click()  # "Alla frågor".
page.wait_for_selector("a.row")  # Start page.
check(page.evaluate("history.length") == n and page.evaluate("location.hash") in ("", "#"), "'Alla frågor' steps back instead of piling up screens")  # No pile-up.

# ---------- Editing ----------
open_topic(page, "Priser")  # Open "Priser".
lnk(page, "Ändra svaret").click()  # Edit.
page.wait_for_selector(".steps")  # The editor.
check(page.evaluate("location.hash") == "#andra/prices" and "Steg 1 av 4" in page.inner_text("#app") and page.input_value("#edit-title") == "Priser", "edit opens at step 1 of 4 with its own address")  # Step 1.
bar = page.locator(".save-bar .btn-save").bounding_box()  # The Spara bar.
check(bar and bar["y"] + bar["height"] >= 812 - 40 and bar["height"] >= 56, "green Spara pinned to bottom")  # At the bottom.
fits(page, "edit step 1")  # Fits?
axe(page, "edit step 1")  # Accessible?
btn(page, "Nästa").click()  # Step 2.
check(page.evaluate("document.activeElement.tagName") not in ("INPUT", "TEXTAREA"), "changing step doesn't pop up the keyboard")  # No keyboard.
page.fill("#edit-word", "tack")  # An everyday word.
btn(page, "Lägg till").click()  # Add it.
check("nästan alla mejl" in page.inner_text(".error") and page.evaluate("document.activeElement.classList.contains('error')"), "blocked word explained, focus moves to the message")  # Refused.
page.fill("#edit-word", "vad kostar, prislapp")  # Two good words.
page.press("#edit-word", "Enter")  # Add with Enter.
check(page.locator(".chip", has_text="prislapp").count() == 1 and page.locator(".error").count() == 0, "words added as bubbles")  # Added.
page.locator(".chip", has_text="prislapp").locator(".chip-remove").click()  # Remove one.
check(page.locator(".chip", has_text="prislapp").count() == 0, "the cross removes a word")  # Removed.
axe(page, "edit step 2")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_3_edit_words.png")  # Picture.
fits(page, "edit step 2")  # Fits?
btn(page, "Nästa").click()  # Step 3.
val = page.input_value("#edit-sv")  # The Swedish reply box.
check("[Prislistan]" in val and "https://" not in val, "edit box shows [Prislistan], not the address")  # Tags, not addresses.
check(page.evaluate("document.getElementById('edit-sv').getAttribute('aria-labelledby')") and page.locator("h2", has_text="…svarar boten:").is_visible(), "reply box labelled by its heading, shown once")  # Labelled.
page.fill("#edit-sv", "Våra priser hittar du här:")  # New text.
btn(page, "Prislistan").click()  # Insert a link.
check(page.input_value("#edit-sv") == "Våra priser hittar du här: [Prislistan]", "link button inserts a tag")  # Tag inserted.
axe(page, "edit step 3")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_4_edit_reply.png")  # Picture.
fits(page, "edit step 3")  # Fits?
page.click(".btn-save")  # Save.
check(toast(page, "Sparat!") == "Sparat!", "big 'Sparat!' after saving")  # Pop-up.
page.wait_for_timeout(300)  # Let the save finish.
saved = [t for t in json.loads(files["answers.json"]["text"])["topics"] if t["id"] == "prices"][0]  # The saved question.
check(saved["icon"] == "tag", "old emoji picture saved back as the line icon 'tag'")  # Icon tidied.
check(saved["answer"]["sv"] == "Våra priser hittar du här: https://latoya.se/priser/" and "vad kostar" in saved["keywords"] and repo["commits"][-1] == "Ändrat svar: Priser", "saved file has the real address and a clear note")  # Saved right.
check(page.evaluate("location.hash") == "#fraga/prices" and page.evaluate("scrollY") == 0 and "Våra priser" in page.inner_text("#app"), "after save: back on the question, at the top")  # Back on the question.
page.screenshot(path=f"{SHOT}/phone_5_saved.png")  # Picture.
fits(page, "saved")  # Fits?
page.go_back()  # Phone back button.
page.wait_for_selector("a.row")  # Start page.
check(page.evaluate("location.hash") in ("", "#"), "back after saving goes to the list (no repeated screens)")  # No repeats.

# ---------- A new question ----------
lnk(page, "Lägg till en ny fråga").click()  # Add a question.
page.wait_for_selector(".steps")  # The editor.
fits(page, "new step 1")  # Fits?
page.click(".btn-save")  # Save with nothing filled in.
check("Steg 1 av 4" in page.inner_text("#app") and "behöver ett namn" in page.inner_text(".error"), "no name: stays on step 1, explains")  # Needs a name.
page.fill("#edit-title", "Presentkort")  # A name.
btn(page, "Present").click()  # An icon.
page.fill("#edit-summary", "berättar om presentkort")  # A summary.
check(page.get_attribute(".icon-option[aria-label=Present]", "aria-pressed") == "true" and page.locator(".icon-option").count() == 12, "chosen picture is marked")  # Icon chosen.
page.click(".btn-save")  # Save.
check("Steg 2 av 4" in page.inner_text("#app"), "missing words: jumps to step 2")  # Needs words.
page.fill("#edit-word", "presentkort, gift card")  # Words.
btn(page, "Lägg till").click()  # Add them.
page.click(".btn-save")  # Save.
check("Steg 3 av 4" in page.inner_text("#app"), "missing Swedish: jumps to step 3")  # Needs Swedish.
page.fill("#edit-sv", "Ja, vi säljer presentkort i salongen. [Prislista")  # A broken link tag.
page.click(".btn-save")  # Save.
check("trasig" in page.inner_text(".error"), "broken link tag caught")  # Caught.
page.fill("#edit-sv", "Ja, vi säljer presentkort i salongen. Boka gärna på [Bokningssidan].")  # Good Swedish.
page.click(".btn-save")  # Save.
check("Steg 4 av 4" in page.inner_text("#app") and "engelska svaret är tomt" in page.inner_text(".error"), "missing English: jumps to step 4")  # Needs English.
fits(page, "new step 4")  # Fits?
page.fill("#edit-en", "Yes, we sell gift cards in the salon.")  # English.
page.click(".btn-save")  # Save.
check(toast(page, "Sparat!") == "Sparat!", "new question saved")  # Saved.
new = json.loads(files["answers.json"]["text"])["topics"][-1]  # The new question.
check(new["icon"] == "gift" and new["answer"]["sv"].endswith("https://www.bokadirekt.se/places/latoya-har-skonhet-59717.") and repo["commits"][-1] == "Ny fråga: Presentkort", "new question stored with picture and real link")  # Stored right.
page.wait_for_selector(".detail-title")  # The question screen.
lnk(page, "Alla frågor").click()  # Back to the list.
page.wait_for_selector("a.row")  # Start page.
check(rows(page).count() == N + 1, "one more row after adding")  # One more.
check("Presentkort" in test_ask(page, "Hej! Säljer ni presentkort?"), "test box uses the new question straight away")  # Used at once.

# ---------- Leaving without saving ----------
open_topic(page, "Adress")  # Open "Adress".
lnk(page, "Ändra svaret").click()  # Edit.
page.wait_for_selector(".steps")  # The editor.
page.fill("#edit-title", "Adress ÄNDRAD")  # Change the name.
btn(page, "Avbryt utan att spara").click()  # Cancel.
check("Vill du sluta utan att spara" in page.inner_text("#app"), "cancel with changes asks first")  # Asks.
btn(page, "Nej, fortsätt ändra").click()  # Keep editing.
check(page.input_value("#edit-title") == "Adress ÄNDRAD", "'Nej' keeps her typing")  # Kept.
page.go_back()  # Phone back button.
page.wait_for_timeout(200)  # A moment.
check("Vill du sluta utan att spara" in page.inner_text("#app"), "phone back button while editing asks first")  # Asks too.
btn(page, "Ja, sluta utan att spara").click()  # Leave.
page.wait_for_selector(".detail-title")  # The question screen.
check(page.inner_text(".detail-title h2") == "Adress" and "ÄNDRAD" not in files["answers.json"]["text"], "discarded changes not saved")  # Nothing saved.

# ---------- Conflict while editing ----------
repo["mode"] = "conflict"  # Pretend someone else saves first.
lnk(page, "Ändra svaret").click()  # Edit.
page.wait_for_selector(".steps")  # The editor.
btn(page, "Nästa").click()  # Step 2.
btn(page, "Nästa").click()  # Step 3.
page.fill("#edit-sv", "Ny adresstext")  # New text.
page.click(".btn-save")  # Save.
page.wait_for_selector(".error")  # The problem message.
check("ändrades på ett annat ställe" in page.inner_text(".error") and page.input_value("#edit-sv") == "Ny adresstext" and "Ny adresstext" not in files["answers.json"]["text"] and page.inner_text(".btn-save") == "Spara", "conflict: clear message, typing kept, nothing overwritten, button reset")  # Safe.
repo["mode"] = "ok"  # Normal again.
btn(page, "Avbryt utan att spara").click()  # Cancel.
btn(page, "Ja, sluta utan att spara").click()  # Leave.
page.wait_for_selector(".detail-title")  # The question screen.
check("Davidshallsgatan" in page.inner_text("#app"), "failed edit undone")  # Old text back.

# ---------- Deleting ----------
lnk(page, "Alla frågor").click()  # Back to the list.
page.wait_for_selector("a.row")  # Start page.
open_topic(page, "Utbildning")  # Open "Utbildning".
btn(page, "Ta bort frågan").click()  # Delete.
check("Vill du ta bort" in page.inner_text("#app"), "delete asks first")  # Asks.
axe(page, "delete confirm")  # Accessible?
page.screenshot(path=f"{SHOT}/phone_6_delete_confirm.png")  # Picture.
fits(page, "delete")  # Fits?
btn(page, "Nej, behåll den").click()  # Keep it.
check(btn(page, "Ta bort frågan").is_visible(), "'Nej' keeps it")  # Kept.
btn(page, "Ta bort frågan").click()  # Delete again.
btn(page, "Ja, ta bort").click()  # Confirm.
check(toast(page, "Borttaget") == "Borttaget", "'Borttaget' after deleting")  # Pop-up.
page.wait_for_selector("a.row")  # Start page.
check(rows(page).count() == N and "Utbildning" not in files["answers.json"]["text"], "deleted and saved")  # Gone.

# ---------- Whole-page checks ----------
visible = page.inner_text("body").lower()  # Everything on screen, lowercase.
check(not any(w in visible for w in ["github", "json", "token", "keyword", "commit", "api", "http"]), "no technical words on screen")  # Plain words only.
check(not re.search(r'(?<![\w])"|\.\.\.', page.inner_text("body")), "proper quotation marks and … in the text")  # Typography.
check(not overflow, "no phone screen wider than 375px" + ("" if not overflow else ": " + "; ".join(overflow)))  # Every screen fits.
page.reload()  # Reload.
page.wait_for_selector("a.row")  # Start page.
page.keyboard.press("Tab")  # First Tab.
check(page.evaluate("document.activeElement.className") == "skip-link" and page.locator(".skip-link").bounding_box()["y"] >= 0, "keyboard: first Tab shows 'Hoppa till innehållet'")  # Skip link.
btn(page, "In English").click()  # English page.
check("Questions the bot can answer" in page.inner_text("#app"), "English page option still works")  # English.
btn(page, "På svenska").click()  # Back to Swedish.
page.context.clear_cookies()  # The login has run out (or the PIN was changed on the laptop).
before = files["settings.json"]["text"]  # The settings now.
page.locator(".power-option", has_text="Boten är av").click()  # Try to save something.
page.wait_for_selector("#pin-input")  # Sent to the PIN screen.
check("Du har blivit utloggad" in page.inner_text("#app") and files["settings.json"]["text"] == before, "logged out meanwhile: clear Swedish message, PIN screen, nothing saved")  # Explained, nothing changed.
page.reload()  # Reload with no login.
page.wait_for_selector("#pin-input")  # The PIN screen.
check(page.locator("#app .error").count() == 0, "opening the page logged out: just the PIN screen, no alarming message")  # Calm.
login(page)  # Log in again.
sessions_before = len(json.load(open(os.path.join(DATA, "sessions.json"), encoding="utf-8")))  # Logins the laptop knows, including this one.
btn(page, "Logga ut").click()  # Log out.
page.wait_for_selector("#pin-input")  # The PIN screen.
check(len(json.load(open(os.path.join(DATA, "sessions.json"), encoding="utf-8"))) == sessions_before - 1 and not [c for c in page.context.cookies() if c["name"] == "latoya_session"], "logout: the laptop forgets this phone's login and the cookie is gone")  # Forgotten on the server.
page.reload()  # Reload.
page.wait_for_selector("#pin-input")  # Still the PIN screen.
check(page.is_visible("#pin-input"), "after logout, reloading asks for the PIN")  # Forgotten.
check(not errors, "no script errors" + ("" if not errors else ": " + "; ".join(errors)))  # No errors.
check(files["fixed.json"]["sha"] == FIXED_SHA and files["services.json"]["sha"] == SERVICES_SHA and {e["file"] for e in history()} <= {"answers.json", "settings.json"}, "fixed.json and services.json never written")  # Read only.
browser.close()  # Done with this browser.

# ---------- Less motion ----------
browser, page, errors = run({"width": 375, "height": 812}, True, reduced=True)  # A phone asking for less motion.
login(page)  # Log in.
page.fill("#test-input", "Vad kostar det?")  # A question.
btn(page, "Testa").click()  # Test.
check(page.locator(".typing").count() == 0 and page.locator(".bubble-bot").count() == 1 and page.evaluate("getComputedStyle(document.querySelector('.bubble-bot')).animationName") == "none", "reduced motion: answer appears at once, no animation")  # No animation.
browser.close()  # Done.

# ---------- Computer ----------
browser, page, errors = run({"width": 1280, "height": 900}, False)  # A computer screen with a mouse.
login(page)  # Log in.
test_ask(page, "Hi! Can I book with Rosemary, and how much is a balayage?")  # A test.
axe(page, "desktop start")  # Accessible?
page.screenshot(path=f"{SHOT}/desktop_1_start_test.png", full_page=True)  # Picture.
open_topic(page, "Bokning")  # Open "Bokning".
btn(page, "Visa engelska svaret").click()  # Unfold English.
page.screenshot(path=f"{SHOT}/desktop_2_question.png", full_page=True)  # Picture.
lnk(page, "Ändra svaret").click()  # Edit.
page.wait_for_selector(".steps")  # The editor.
btn(page, "Nästa").click()  # Step 2.
btn(page, "Nästa").click()  # Step 3.
page.screenshot(path=f"{SHOT}/desktop_3_edit_reply.png")  # Picture.
fits(page, "desktop", 1280)  # Fits?
page.goto(URL)  # Start page again.
page.wait_for_selector("a.row")  # Loaded.
page.locator(".mode-option.holiday-open").click()  # "Jag är ledig".
check(page.evaluate("document.activeElement.id") == "holiday-date", "desktop: 'Jag är ledig' puts the cursor straight in the date box")  # Cursor in the date.
check(not errors, "desktop: no errors" + ("" if not errors else ": " + "; ".join(errors)))  # No errors.
browser.close()  # Done.

# ---------- No settings.json ----------
files.pop("settings.json")  # The file doesn't exist.
browser, page, errors = run({"width": 375, "height": 812}, True)  # A phone.
login(page)  # Log in.
check(page.locator(".mode-option:not(.power-option)[aria-pressed=true]").count() == 0 and page.locator(".power-option[aria-pressed=true]").inner_text().startswith("Boten är på"), "no settings.json: neither draft nor send shown as on; the bot shown as on, like bot.py")  # Unknown mode.
check(page.locator(".mode-option.holiday-open").is_visible(), "no settings.json: holiday shown as off")  # Working.
page.locator(".mode-option:not(.power-option)[aria-pressed]").first.click()  # Choose drafts.
page.wait_for_selector("#mode-saved.good")  # Saved.
check(json.loads(files["settings.json"]["text"]) == {"mode": "draft"}, "choosing drafts creates settings.json")  # Created.
browser.close()  # Done.
files.pop("settings.json")  # Gone again.
browser, page, errors = run({"width": 375, "height": 812}, True)  # A phone.
login(page)  # Log in.
page.locator(".power-option", has_text="Boten är av").click()  # Switch off with no settings.json.
page.wait_for_selector("#power-saved.good")  # Saved.
check(json.loads(files["settings.json"]["text"]) == {"mode": "draft", "on": False}, "switching off with no settings.json creates it, with the safe draft mode")  # Created safely.
browser.close()  # Done.
files.pop("settings.json")  # Gone again.
browser, page, errors = run({"width": 375, "height": 812}, True)  # A phone.
login(page)  # Log in.
in_three = iso(datetime.date.today() + datetime.timedelta(days=3))  # A return day.
page.locator(".mode-option.holiday-open").click()  # "Jag är ledig".
page.fill("#holiday-date", in_three)  # Pick it.
btn(page, "Slå på ledigt").click()  # Turn on.
page.wait_for_selector("#holiday-saved.good")  # Saved.
check(json.loads(files["settings.json"]["text"]) == {"mode": "draft", "holiday": {"on": True, "until": in_three}}, "holiday with no settings.json creates it, with the safe draft mode")  # Created safely.
check(not errors, "missing settings: no errors" + ("" if not errors else ": " + "; ".join(errors)))  # No errors.
browser.close()  # Done.

# ---------- Too many wrong PINs ----------
browser, page, errors = run({"width": 375, "height": 812}, True)  # A phone, logged out.
page.wait_for_selector("#pin-input")  # The PIN screen.
for attempt in range(editor_server.PER_ADDRESS_TRIES):  # Five wrong PINs.
    page.fill("#pin-input", "99999" + str(attempt))  # A wrong one.
    btn(page, "Logga in").click()  # Try it.
    page.wait_for_function("() => document.querySelector('#app').innerText.includes('PIN-koden stämmer inte')", timeout=5000)  # Refused.
    page.evaluate("document.querySelector('#app .error')?.remove()")  # Clear the message, so the next one is fresh.
page.fill("#pin-input", TEST_PIN)  # Now even the right PIN.
btn(page, "Logga in").click()  # Try it.
page.wait_for_function("() => document.querySelector('#app').innerText.includes('För många fel försök')", timeout=5000)  # Locked.
check("Vänta 15 minuter" in page.inner_text("#app") and not page.locator("a.row").count(), "five wrong PINs: locked for 15 minutes, even the right PIN waits")  # Locked.
axe(page, "pin locked")  # Accessible?
check(not errors, "lockout: no script errors" + ("" if not errors else ": " + "; ".join(errors)))  # No errors.
browser.close()  # Done.

# ---------- Summary ----------
check(requests_seen and all(u.startswith(BASE + "/") for u in requests_seen), f"the page only ever talked to the laptop ({len(requests_seen)} requests, none elsewhere)" + ("" if all(u.startswith(BASE + "/") for u in requests_seen) else ": " + "; ".join(sorted({u for u in requests_seen if not u.startswith(BASE + "/")}))))  # Laptop only.
check(not outside, "the server and the bot made no connection outside this computer" + ("" if not outside else ": " + "; ".join(outside)))  # Nothing left the computer.
check(not emoji_found, "no emoji or symbol characters on any screen" + ("" if not emoji_found else ": " + "; ".join(emoji_found)))  # No emoji.
check(not axe_findings, "axe accessibility scan: no problems on any screen" + ("" if not axe_findings else "".join(f"\n   [{k}] " + "\n   ".join(v) for k, v in axe_findings.items())))  # Accessible.
answers_after = os.path.join(OUT_DIR, "answers_after.json")  # Where the page's saved answers go.
with open(answers_after, "w", encoding="utf-8") as out:  # Write them.
    out.write(files["answers.json"]["text"])  # The text the page saved.
topics = rules.load_topics(answers_after)  # Load it the way the bot does.
check(len(topics) == N and topics[-1]["title"] == "Presentkort", "bot.py loads the file the editor saved")  # The bot can use it.
server.shutdown()  # Stop the web server.
shutil.rmtree(DATA, ignore_errors=True)  # Remove the throwaway data folder.
PW.stop()  # Stop Playwright.
print("ALL PASSED" if not failed else f"{len(failed)} FAILED: {failed}")  # The verdict.
print(f"Screenshots: {OUT_DIR}")  # Where to look.
sys.exit(1 if failed else 0)  # Exit code for scripts and CI: 0 passed, 1 failed.
