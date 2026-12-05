# Latoya – reply editor

A phone-friendly page where Latoya edits the mail bot's replies without touching code. Each kind of question is a card showing its trigger words, its Swedish and English reply, and the links in it. She can add, edit or delete cards. Saving writes `answers.json` in the private `latoya-mail-bot` repo, and the bot uses the new text on its next run.

## What she sees

- **"Boten är på / av" at the very top:** two big options, "Boten är på" and "Boten är av", with "Just nu" on the chosen one. Switching either way saves straight away (no question, since "off" never contacts a customer) as `"on": true/false` in `settings.json`, keeping every other setting exactly as it was. While off, a note says the settings below wait, and "Testa boten" shows that a real email would get no reply, draft or flag. The bot then does nothing at all on its next run, not even log in.
- **"Jag är ledig" just below it:** one big option. Tapping it opens "Vilken dag är du tillbaka?" with the phone's own calendar (tomorrow at the earliest, at most a year ahead), then **Slå på ledigt** / **Avbryt**. While she's away it shows "Du är ledig · Tillbaka den 27 december · På nu", the away reply exactly as customers get it (both languages, booking link as "Bokningssidan"), and **Jag är tillbaka nu** / **Ändra dagen**. She can leave the date empty; the reply then says she's back "snart" and she switches it off herself. It saves `holiday: {on, until}` in `settings.json`, keeping everything else in the file. The bot ends the holiday by itself on the return day, and the page shows it as off from that day too. While she's away, "Testa boten" shows the away reply instead of the normal answer.
- **The draft/send switch below it:** "Boten skriver utkast" or "Boten skickar svar själv", with "På nu" on the one that's on. Turning on sending first asks "Ja, skicka själv" / "Avbryt" and explains that complaints and anything the bot doesn't understand still always come to her; going back to drafts needs no question. It saves to `settings.json` in the bot repo, which the bot reads on every run.
- **Start page:** a "Testa boten" box at the top. She types a pretend customer email and sees the answer as a short text-message conversation: the customer in a white bubble, the bot in a soft blush one. Nothing is sent or saved. Below it is one big row per kind of question, each with a line icon and a one-line summary.
- **Service links in the test:** when the pretend email names a treatment (colouring, box braids, a children's cut…), the bot's reply shows that treatment's own Bokadirekt link as e.g. "Boka Boxbraid stor", exactly as the bot would send it. The page only reads `services.json` from the bot repo; she can't change it.
- **"Behandlingar som inte går att boka", at the bottom of the start page:** the treatments the bot never answers on its own (balayage, naglar…), as bubbles with a thin cross. A question about one of them is only saved as a draft and flagged, so it shows in her evening summary. She adds treatments in the "Ny behandling" box (**Lägg till**, several at once with commas) and removes one with its cross; each change saves straight away to `unlisted` in `answers.json`, with a green line saying what happened and a **Lägg tillbaka** button after a removal. Everyday words, very short words, treatments that can be booked on Bokadirekt and doubles are refused with a plain explanation. Her own answers win: if one of her questions uses the same word, that answer is sent as usual. The green line says so when she adds such a word, and step 2 of editing that question says so too.
- **An open question:** "När kunden skriver…" shows the words that trigger it, and "…svarar boten:" shows the Swedish reply. Links appear as named, underlined links such as "Prislistan", never as long addresses. The English reply is behind "Visa engelska svaret".
- **Editing in four steps:** name and icon → the customer's words → the reply → the English reply. One big box at a time, with a green **Spara** pinned to the bottom of the screen and a "Sparat!" pop-up with a tick afterwards. If something is missing, Spara jumps to that step and explains why.
- **Help:** each section has a small "?" that explains it in one sentence.
- The phone's back button works. If she has unsaved changes, it asks before throwing them away.
- **Look:** calm and elegant, in the spirit of ceciliebahnsen.com without copying its layout. It has a warm white page with soft blush and warm neutral tones, plenty of white space, hairline dividers instead of boxes, and thin line icons (no emoji anywhere). The salon's name sits at the top as a widely spaced serif wordmark. Text is 19px with dark, high-contrast ink, and buttons are at least 58px tall. Fonts are served from `fonts/` under their free OFL licences: Atkinson Hyperlegible Next for everything she reads (built for low vision) and Cormorant Garamond for the wordmark only. Every colour pair passes WCAG AA contrast, and animations switch off if her phone asks for less motion.

## How it works, in plain words

- **The page is just three files and a font** (`index.html`, `style.css`, `app.js`, `fonts/`). There's no server or database, and no password inside the page. GitHub Pages hosts it for free.
- **The page talks straight to GitHub.** It reads `answers.json`, shows it as cards, and when she taps *Spara* it saves a new version of the file. Every save shows up in the repo's history with a note like "Ändrat svar: Priser", so any change can be undone.
- **The login is a key (a GitHub "fine-grained token").** Only that key can change anything. It's locked to the one bot repo, and it can only read and write files: it can't touch settings, passwords (Secrets) or any other repo. The key stays on her phone and is only ever sent to GitHub.
- **Anyone can open the page, but nobody can do anything without the key.** That's why the page itself can be public.
- **It's hard to break the bot from here.** The page always writes a valid file. It won't save a card without a name, trigger words of at least 3 letters, and both a Swedish and an English reply. It also blocks everyday trigger words found in almost every email (hej, tack, tid, hi, thanks…) and explains why in Swedish, because one of those would make the bot answer nearly everything. Phrases that contain them, like "ledig tid", are fine. Complaints and "I want the manager" emails are handled in `rules.py`, which the page can't change, so they always reach her.

## Setup (one time, about 15 minutes)

1. **Put the editor online.** Create a *public* repo called `latoya-bot-editor` with these files, then go to repo → Settings → Pages → *Deploy from a branch* → `main` / `(root)` → Save. After a minute the page is at **https://austinham.github.io/latoya-bot-editor/**.
2. **Make the key** (on Austin's GitHub account, since the bot repo is his):
   GitHub → profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Name: `Mamma – svar-redigerare`
   - Expiration: **No expiration**. This is allowed because the repo is on your personal account; only organisations force a limit. Even so, GitHub deletes a key automatically if it isn't used for a whole year. Each time she opens the page counts as using it. If you'd rather it expire, the longest fixed date is 366 days.
   - Repository access: **Only select repositories** → `latoya-mail-bot`
   - Permissions → Repository permissions → **Contents: Read and write**. Leave everything else at "No access".
   - Generate, then copy the key. GitHub shows it only once.
3. **Put the key on her phone.** Open the page on her phone, paste the key, tap *Logga in*. Do this in person if you can. If you have to send it, use a message you delete straight afterwards. Don't email it.
4. **Add it to her home screen.** iPhone: Share → *Add to Home Screen*. Android: ⋮ → *Add to Home screen*. From then on it opens like an app and stays logged in.

## If something goes wrong

- **Phone lost or key leaked:** GitHub → Settings → Developer settings → Fine-grained tokens → delete the key. It stops working immediately. Make a new one for her new phone.
- **"Din nyckel har gått ut eller fungerar inte längre":** the key expired, was deleted, or wasn't pasted in full. The page logs her out and asks her to get a new key from you. Make a new one (step 2) and paste it in. Her saved replies are safe in the repo.
- **A change broke something:** open `answers.json` in the repo on github.com → History → pick the last good version and restore it, or ask Claude to.
- **Austin editing the bot on his PC:** run `git pull` first, because her changes land in the repo, not on the PC.

## Tests

`tests/test_editor.py` opens the page in a real browser (Chromium through Playwright) against a fake GitHub, so nothing real is read or saved. It goes through every screen at phone size, both switches, saving, conflicts and logging in and out. It checks that "Testa boten" gives exactly the same answer as `bot.py` on 76 sample emails, normally and while she's on holiday. It also runs the axe accessibility scan on every screen and checks that nothing is wider than the phone.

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

`app.js` has the repo name at the top (`CONFIG`), the one-tap links (`LINKS`), and every Swedish and English text (`TEXT`). The page is Swedish by default and has an *In English* link at the bottom.

When you change `style.css` or `app.js`, also change the `?v=` date on their two lines in `index.html`. Browsers keep their saved copy of these files for up to 10 minutes; a new date makes them fetch the new files straight away.
