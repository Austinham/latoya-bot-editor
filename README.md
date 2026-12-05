# Latoya – reply editor

A phone-friendly page where Latoya edits the mail bot's replies without touching code. Each kind of question is a card showing its trigger words, its Swedish and English reply, and the links in it. She can add, edit or delete cards. Since 2026-12-05 the bot and this page both run on **Latoya's own Windows laptop**: the laptop serves this page to her phone over the same Wi-Fi, behind a PIN, and saving writes `answers.json` and `settings.json` in `C:\LatoyaBot\data`. The bot uses the new text on its next run. Nothing goes through GitHub any more. The server is `editor_server.py` in the `latoya-mail-bot` repo, and that repo's installer copies these files onto the laptop.

## What she sees

- **"Boten är på / av" at the very top:** two big options, "Boten är på" and "Boten är av", with "Just nu" on the chosen one. Switching either way saves straight away (no question, since "off" never contacts a customer) as `"on": true/false` in `settings.json`, keeping every other setting exactly as it was. While off, a note says the settings below wait, and "Testa boten" shows that a real email would get no reply, draft or flag. The bot then does nothing at all on its next run, not even log in.
- **"Jag är ledig" just below it:** one big option. Tapping it opens "Vilken dag är du tillbaka?" with the phone's own calendar (tomorrow at the earliest, at most a year ahead), then **Slå på ledigt** / **Avbryt**. While she's away it shows "Du är ledig · Tillbaka den 27 december · På nu", the away reply exactly as customers get it (both languages, booking link as "Bokningssidan"), and **Jag är tillbaka nu** / **Ändra dagen**. She can leave the date empty; the reply then says she's back "snart" and she switches it off herself. It saves `holiday: {on, until}` in `settings.json`, keeping everything else in the file. The bot ends the holiday by itself on the return day, and the page shows it as off from that day too. While she's away, "Testa boten" shows the away reply instead of the normal answer.
- **The draft/send switch below it:** "Boten skriver utkast" or "Boten skickar svar själv", with "På nu" on the one that's on. Turning on sending first asks "Ja, skicka själv" / "Avbryt" and explains that complaints and anything the bot doesn't understand still always come to her; going back to drafts needs no question. It saves to `settings.json` in the bot repo, which the bot reads on every run.
- **Status line under "Boten är på":** when the bot last checked her email ("i dag 14:30"), or in red what went wrong (wrong password: double-click "Byt e-postlösenord"; no password saved; no internet) and whether Austin has been emailed. It comes from `status.json`, which each run writes.
- **Start page:** a "Testa boten" box at the top. She types a pretend customer email and sees the answer as a short text-message conversation: the customer in a white bubble, the bot in a soft blush one. Nothing is sent or saved. Below it is one big row per kind of question, each with a line icon and a one-line summary.
- **Service links in the test:** when the pretend email names a treatment (colouring, box braids, a children's cut…), the bot's reply shows that treatment's own Bokadirekt link as e.g. "Boka Boxbraid stor", exactly as the bot would send it. The page only reads `services.json` from the bot repo; she can't change it.
- **"Behandlingar som inte går att boka", at the bottom of the start page:** the treatments the bot never answers on its own (balayage, naglar…), as bubbles with a thin cross. A question about one of them is only saved as a draft and flagged, so it shows in her evening summary. She adds treatments in the "Ny behandling" box (**Lägg till**, several at once with commas) and removes one with its cross; each change saves straight away to `unlisted` in `answers.json`, with a green line saying what happened and a **Lägg tillbaka** button after a removal. Everyday words, very short words, treatments that can be booked on Bokadirekt and doubles are refused with a plain explanation. Her own answers win: if one of her questions uses the same word, that answer is sent as usual. The green line says so when she adds such a word, and step 2 of editing that question says so too.
- **An open question:** "När kunden skriver…" shows the words that trigger it, and "…svarar boten:" shows the Swedish reply. Links appear as named, underlined links such as "Prislistan", never as long addresses. The English reply is behind "Visa engelska svaret".
- **Editing in four steps:** name and icon → the customer's words → the reply → the English reply. One big box at a time, with a green **Spara** pinned to the bottom of the screen and a "Sparat!" pop-up with a tick afterwards. If something is missing, Spara jumps to that step and explains why.
- **Help:** each section has a small "?" that explains it in one sentence.
- The phone's back button works. If she has unsaved changes, it asks before throwing them away.
- **Look:** calm and elegant, in the spirit of ceciliebahnsen.com without copying its layout. It has a warm white page with soft blush and warm neutral tones, plenty of white space, hairline dividers instead of boxes, and thin line icons (no emoji anywhere). The salon's name sits at the top as a widely spaced serif wordmark. Text is 19px with dark, high-contrast ink, and buttons are at least 58px tall. Fonts are served from `fonts/` under their free OFL licences: Atkinson Hyperlegible Next for everything she reads (built for low vision) and Cormorant Garamond for the wordmark only. Every colour pair passes WCAG AA contrast, and animations switch off if her phone asks for less motion.

## How it works, in plain words

- **The page is just three files and two fonts** (`index.html`, `style.css`, `app.js`, `fonts/`), served by the small server on her laptop (`editor_server.py` in the bot repo). There's no password inside the page.
- **The page only talks to the laptop it came from.** Its security policy (`connect-src 'self'`) forbids any other address. It reads the files with `GET /api/files/<name>` and saves with `PUT`, sending the version it started from; if the file changed meanwhile the laptop answers "conflict" and nothing is overwritten. Every save keeps the old version in `data\history` and a note like "Ändrat svar: Priser" in `data\history.log`.
- **The login is her PIN** (6 to 12 digits, chosen at install). The laptop keeps only a PBKDF2 hash of it. A correct PIN gives the phone a login cookie for six months that scripts can't read (`HttpOnly`) and other sites can't use (`SameSite=Strict`). Five wrong PINs from one device lock it out for 15 minutes; 30 wrong overall in an hour pause logins from every other device for an hour.
- **Only `answers.json` and `settings.json` can be saved.** `fixed.json` and `services.json` are read-only; config, sessions, status and logs can't be read through the page at all. Saves must carry the editor's own header and come from the page's own address, so another website can't save anything with her login.
- **It's plain HTTP on the local Wi-Fi.** The PIN protects it from others on the same Wi-Fi, but the traffic isn't encrypted, so it's meant for home and salon Wi-Fi, not cafés.
- **It's hard to break the bot from here.** The page always writes a valid file (the laptop also refuses anything that isn't a JSON object). It won't save a card without a name, trigger words of at least 3 letters, and both a Swedish and an English reply. It also blocks everyday trigger words found in almost every email (hej, tack, tid, hi, thanks…) and explains why in Swedish, because one of those would make the bot answer nearly everything. Phrases that contain them, like "ledig tid", are fine. Complaints and "I want the manager" emails are handled by the bot's fixed rules, which the page can't change, so they always reach her.

## Setup

Done by the bot repo's installer (`Installera.cmd`, see `HANDOVER.md` there): it copies these files to `C:\LatoyaBot\app\editor`, asks for her PIN, starts the server at every boot and opens a page on the laptop with the address and a QR code for her phone. To update the page later, rebuild the package (`python tools/build_package.py` in the bot repo) and run the installer again; her data is kept.

The old GitHub Pages copy (austinham.github.io/latoya-bot-editor) no longer works, since it has no laptop to talk to. Turn Pages off in this repo's settings if you like.

## If something goes wrong

- **Phone lost:** on the laptop, double-click "Byt PIN-kod". Every phone is logged out and the old PIN stops working.
- **"Telefonen når inte datorn just nu":** the phone isn't on the same Wi-Fi, the laptop is off or asleep, or the laptop got a new address (open "Adress till telefonen" on the laptop again).
- **"Du har blivit utloggad":** the six months ran out or the PIN was changed. She types the PIN again; nothing is lost.
- **A change broke something:** the previous versions are in `C:\LatoyaBot\data\history` on the laptop, named by time. Copy the right one back over `data\answers.json`.

## Tests

`tests/test_editor.py` opens the page in a real browser (Chromium through Playwright) against the real laptop server (`editor_server.py` from the bot repo) with a throwaway data folder, so nothing real is read or saved. It goes through every screen at phone size, every switch, the status line, saving, conflicts, PIN login, logging out and the lockout after five wrong PINs. It also checks that the page asked for nothing but the laptop and that no connection left the computer. It checks that "Testa boten" gives exactly the same answer as `bot.py` on 76 sample emails, normally and while she's on holiday. It also runs the axe accessibility scan on every screen and checks that nothing is wider than the phone.

```
pip install playwright
python -m playwright install chromium
python tests/test_editor.py
```

- It needs the bot repo next to this one (`../latoya-mail-bot`); otherwise pass its folder: `python tests/test_editor.py path/to/latoya-mail-bot` (or set `LATOYA_BOT_DIR`).
- It prints PASS/FAIL per check, ends with `ALL PASSED`, and exits with 1 if anything failed. Screenshots land in `tests/output/` (not committed).
- The answers come from `tests/fixtures/answers.json`, a frozen copy, so Latoya's phone edits never break the test. `fixed.json` and `services.json` are read from the bot repo, so the comparison with `bot.py` always uses the real ones. Refresh the fixture only if you change the test on purpose.
- `tests/axe.min.js` is axe-core 4.10.2 by Deque Systems (MPL-2.0), copied unchanged.

Run it after any change to `app.js`, `style.css`, or the bot's matching. If you change matching in `bot.py`, change `simulate()` in `app.js` too; this test will tell you if they differ.

## Changing the page

`app.js` has the file names at the top (`CONFIG`), the one-tap links (`LINKS`), and every Swedish and English text (`TEXT`). The page is Swedish by default and has an *In English* link at the bottom.

When you change `style.css` or `app.js`, also change the `?v=` date on their two lines in `index.html`. The laptop tells browsers to check for a new copy every time, but a new date makes certain of it.
