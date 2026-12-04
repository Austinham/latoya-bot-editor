# Latoya – reply editor

A phone-friendly page where Latoya edits the mail bot's replies without touching code. Each kind of question is a card showing its trigger words, its Swedish and English reply, and the links in it. She can add, edit or delete cards. Saving writes `answers.json` in the private `latoya-mail-bot` repo, and the bot uses the new text on its next run.

## What she sees

- **Start page:** a "🔍 Testa boten" box at the top. She types a pretend customer email and sees exactly what the bot would answer. Nothing is sent or saved. Below it is one big row per kind of question, each with an icon and a one-line summary.
- **An open question:** "När kunden skriver…" shows the words that trigger it, and "…svarar boten:" shows the Swedish reply. Links appear as named buttons such as "Prislistan", never as long addresses. The English reply is behind "Visa engelska svaret".
- **Editing in four steps:** name and picture → the customer's words → the reply → the English reply. One big box at a time, with a green **Spara** pinned to the bottom of the screen and a "Sparat! ✓" pop-up afterwards. If something is missing, Spara jumps to that step and explains why.
- **Help:** each section has a small "?" that explains it in one sentence.
- The phone's back button works. If she has unsaved changes, it asks before throwing them away.

## How it works, in plain words

- **The page is just three files** (`index.html`, `style.css`, `app.js`). There's no server or database, and no password inside the page. GitHub Pages hosts it for free.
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

## Changing the page

`app.js` has the repo name at the top (`CONFIG`), the one-tap links (`QUICK_LINKS`), and every Swedish and English text (`TEXT`). The page is Swedish by default and has an *English* button in the top bar.
