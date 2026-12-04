// Reply editor for Latoya's mail bot: shows each kind of question as a big row, lets her test the bot, and saves her changes to answers.json in the private GitHub repo. What does this file do?
"use strict"; // Makes the browser stricter about mistakes in this code: will typos show up as errors instead of silently misbehaving?

const CONFIG = { owner: "Austinham", repo: "latoya-mail-bot", branch: "main", answersPath: "answers.json", fixedPath: "fixed.json" }; // Which repo, branch and files hold the bot's texts: where are the replies stored?
const API = "https://api.github.com"; // GitHub's address for programs: where do we send our requests?
const TOKEN_KEY = "latoyaEditor.token"; // Name under which the key is remembered on this phone: where is the key kept?
const LANG_KEY = "latoyaEditor.lang"; // Name under which the chosen page language is remembered: which language did she pick last time?
const MIN_KEYWORD_LENGTH = 3; // Shortest allowed trigger word; shorter ones match far too many emails: how short is too short?
const STEP_COUNT = 4; // Editing has four steps: name, words, Swedish reply, English reply: how many steps are there?
const BLOCKED_WORDS = [ // Everyday words found in almost every email; as a trigger word the bot would reply to nearly everything: which words are too common to use alone?
  "hej", "hejsan", "hallå", "tack", "tackar", "tid", "tider", "mvh", "hälsningar", "hälsning", // Swedish greetings, thanks, sign-offs and "time".
  "och", "jag", "du", "ni", "vi", "är", "har", "kan", "vill", "mejl", "mail", "fråga", "undrar", // Swedish filler words found in any question.
  "hi", "hey", "hello", "thanks", "thank", "regards", "time", "email", "question", // English greetings, thanks, sign-offs and "time".
  "the", "and", "you", "can", "please", "want", "have", // English filler words found in any question.
]; // End of the blocked words. Longer phrases that contain them, like "ledig tid", are still allowed.
const LINKS = [ // Links she uses often, shown as named buttons instead of long web addresses: which links have friendly names?
  { label: "Bokningssidan", url: "https://www.bokadirekt.se/places/latoya-har-skonhet-59717" }, // The salon's booking page.
  { label: "Prislistan", url: "https://latoya.se/priser/" }, // The price list.
  { label: "Utbildningssidan", url: "https://latoya.se/utbildning/" }, // The courses page.
]; // End of the named links.
const ICONS = ["📅", "💰", "🔄", "📍", "🕐", "💇‍♀️", "🎓", "🎁", "💅", "✂️", "📞", "💬"]; // Pictures she can choose for a question: which icons are offered?
const DEFAULT_ICON = "💬"; // Picture used when none is chosen: what does a new question show?
const URL_PATTERN = /https?:\/\/[^\s<>"[\]]+/g; // Finds web addresses in a reply: where are the links in the text?

const TEXT = { // Every word the page shows, in everyday Swedish and English: what does each button and message say?
  sv: { // Swedish texts.
    appTitle: "Latoyas mejlbot", // Page heading.
    loading: "Hämtar svaren …", // Shown while loading.
    logout: "Logga ut", // Log-out link.
    otherLang: "In English", // Language link shows the other language.
    welcome: "Välkommen!", // Login heading.
    loginHelp: "Klistra in nyckeln du fick av Austin. Du behöver bara göra det en gång på den här telefonen.", // Login explanation.
    keyLabel: "Nyckel", // Label above the key box.
    loginButton: "Logga in", // Login button.
    enterKey: "Klistra in nyckeln först.", // Empty key box.
    badToken: "Din nyckel har gått ut eller fungerar inte längre. Be Austin om en ny nyckel och klistra in den här nedanför. Inget av det du sparat tidigare har försvunnit.", // Expired, deleted or wrongly pasted key.
    noAccess: "Nyckeln kommer inte åt svaren. Be Austin titta på den.", // Key can't see the files.
    noWrite: "Nyckeln får titta men inte spara. Be Austin ändra den så att den får spara.", // Read-only key.
    conflict: "Svaren ändrades på ett annat ställe samtidigt. Kopiera gärna din text, ladda om sidan och försök igen.", // Someone else saved first.
    loadFailed: "Det gick inte att hämta svaren just nu.", // Loading failed.
    tryAgain: "Försök igen", // Retry button.
    saveFailed: "Det gick inte att spara. Försök igen om en liten stund.", // Saving failed.
    offline: "Ingen internetkontakt just nu. Kolla wifi eller mobildata och försök igen.", // No internet.
    testTitle: "🔍 Testa boten", // Test box heading.
    testHelp: "Skriv ett påhittat kundmejl och se exakt vad boten skulle svara. Inget skickas och inget sparas.", // Test box "?" explanation.
    testHint: "Skriv som en kund skulle skriva. Inget skickas.", // Hint above the test box.
    testPlaceholder: "T.ex. Hej! Vad kostar en klippning?", // Grey example text in the empty test box.
    testButton: "Testa", // Test button.
    testEmpty: "Skriv något i rutan först.", // Empty test box.
    testUnavailable: "Testet fungerar inte just nu. Allt annat fungerar som vanligt.", // Fixed texts couldn't load.
    testAnswerSv: "Boten skulle svara så här (på svenska):", // Result heading, Swedish reply.
    testAnswerEn: "Boten skulle svara så här (på engelska, eftersom mejlet verkar vara på engelska):", // Result heading, English reply.
    testMatched: "Boten kände igen:", // Label before the matched questions.
    testHandoff: "Det här låter som ett klagomål eller att kunden vill prata med dig. Boten skickar bara det här korta svaret och markerar mejlet så att du ser det:", // Hand-off result.
    testUnknown: "Boten känner inte igen frågan. Den svarar inte, utan markerar mejlet så att du ser det och kan svara själv.", // No match result.
    testNothingSent: "Inget skickades. Det här var bara ett test.", // Reassurance under every result.
    listTitle: "Frågor boten kan svara på", // List heading.
    listHelp: "Varje rad är en sorts fråga från kunder. Tryck på en rad för att se eller ändra svaret.", // List "?" explanation.
    addTopic: "+ Lägg till en ny fråga", // Add button.
    noTopics: "Inga frågor ännu. Tryck på knappen nedanför för att lägga till en.", // Empty list.
    back: "‹ Alla frågor", // Back button on an open question.
    whenTitle: "När kunden skriver…", // Trigger words heading.
    whenHelp: "Om ett mejl innehåller något av de här orden svarar boten med svaret nedanför.", // Trigger words "?" explanation.
    whenHint: "Det räcker att ett av orden finns med i mejlet.", // Hint under the words.
    replyTitle: "…svarar boten:", // Reply heading.
    replyHelp: "Det här är texten kunden får. \"Hej! Tack för ditt mejl.\" och signaturen läggs till automatiskt.", // Reply "?" explanation.
    showEnglish: "Visa engelska svaret", // English toggle, closed.
    hideEnglish: "Dölj engelska svaret", // English toggle, open.
    englishTitle: "Svar till kunder som skriver på engelska", // English reply heading.
    englishHelp: "Boten skickar det här i stället när kunden har skrivit på engelska.", // English reply "?" explanation.
    edit: "✏️ Ändra", // Edit button.
    deleteTopic: "Ta bort frågan", // Delete button.
    confirmDelete: "Vill du ta bort \"{title}\"? Boten slutar då svara på den sortens frågor.", // Delete question.
    yesDelete: "Ja, ta bort", // Confirm delete.
    noKeep: "Nej, behåll den", // Cancel delete.
    deleted: "Borttaget ✓", // After deleting.
    saved: "Sparat! ✓", // After saving.
    bookingNote: "Om kunden nämner Latoya, Cintia eller Rosemary skickar boten den personens egen bokningssida i stället.", // Special booking rule.
    cancelNote: "När någon vill avboka eller flytta en tid skickas bara det här svaret, inte bokningssvaret.", // Special cancel rule.
    cancelEdit: "✕ Avbryt utan att spara", // Leave editing.
    confirmCancel: "Vill du sluta utan att spara? Det du har ändrat försvinner.", // Leave with changes question.
    yesDiscard: "Ja, sluta utan att spara", // Confirm leaving.
    noContinue: "Nej, fortsätt ändra", // Keep editing.
    stepOf: "Steg {n} av {total}: {name}", // Step label.
    stepNames: ["Namn", "Kundens ord", "Svaret", "Engelska svaret"], // Step names.
    previous: "‹ Föregående", // Previous step.
    next: "Nästa ›", // Next step.
    save: "Spara", // Save button.
    saving: "Sparar …", // While saving.
    nameLabel: "Vad ska frågan heta?", // Name box label.
    namePlaceholder: "T.ex. Presentkort", // Example name.
    iconLabel: "Välj en bild", // Icon picker label.
    summaryLabel: "Kort beskrivning (visas i listan)", // Summary box label.
    summaryHint: "T.ex. \"skickar prislistan\". Får vara tom.", // Summary hint.
    wordsHint: "Lägg till ord som kunder använder när de frågar om det här. Det räcker att ett av orden finns med i mejlet. \"pris\" hittar även \"priser\".", // Words step hint.
    wordPlaceholder: "Skriv ett ord", // Word box example.
    addWord: "Lägg till", // Add word button.
    removeWord: "Ta bort ordet {word}", // Screen-reader label for ✕.
    replyHint: "Skriv svaret som kunden ska få. Hälsningen och signaturen läggs till automatiskt.", // Swedish reply hint.
    englishHint: "Skriv samma svar på engelska. Det skickas till kunder som skriver på engelska.", // English reply hint.
    insertLink: "Lägg in en länk:", // Link buttons label.
    needTitle: "Skriv ett namn på frågan.", // Missing name.
    needWords: "Lägg till minst ett ord som kunden kan skriva.", // Missing words.
    shortWords: "Det här ordet är för kort och skulle hittas i för många mejl: {words}. Skriv minst 3 bokstäver.", // Too-short words.
    commonWords: "Det här går inte att använda som ord för boten: {words}. Sådana ord finns i nästan alla mejl (folk skriver \"Hej\", \"Tack\" och \"tid\" hela tiden), så boten skulle svara på nästan allt med det här svaret. Välj ord som bara används när någon frågar just om det här, t.ex. \"presentkort\" i stället för \"tack\". Längre uttryck som \"ledig tid\" går bra.", // Everyday words.
    needSv: "Skriv svaret på svenska.", // Missing Swedish.
    needEn: "Skriv svaret på engelska också. Boten behöver båda.", // Missing English.
    brokenLink: "En länk i texten ser trasig ut (en hakparentes [ ] saknas). Ta bort den och lägg in länken igen med knapparna.", // Broken link tag.
    commitNew: "Ny fråga: ", // Save note, new.
    commitEdit: "Ändrat svar: ", // Save note, edit.
    commitDelete: "Tog bort fråga: ", // Save note, delete.
    untitled: "(utan namn)", // No name.
    staffLink: "{name}s bokningssida", // Staff link label.
    otherLink: "Länk till {host}", // Unknown link label.
  }, // End of Swedish.
  en: { // English texts, same keys.
    appTitle: "Latoya's mail bot", // Page heading.
    loading: "Loading the replies …", // Shown while loading.
    logout: "Log out", // Log-out link.
    otherLang: "På svenska", // Language link shows the other language.
    welcome: "Welcome!", // Login heading.
    loginHelp: "Paste the key you got from Austin. You only need to do this once on this phone.", // Login explanation.
    keyLabel: "Key", // Label above the key box.
    loginButton: "Log in", // Login button.
    enterKey: "Paste the key first.", // Empty key box.
    badToken: "Your key has expired or no longer works. Ask Austin for a new key and paste it below. Nothing you saved before has been lost.", // Expired, deleted or wrongly pasted key.
    noAccess: "The key can't reach the replies. Ask Austin to look at it.", // Key can't see the files.
    noWrite: "The key can look but not save. Ask Austin to change it so it can save.", // Read-only key.
    conflict: "The replies were changed somewhere else at the same time. Copy your text, reload the page and try again.", // Someone else saved first.
    loadFailed: "Couldn't load the replies right now.", // Loading failed.
    tryAgain: "Try again", // Retry button.
    saveFailed: "Couldn't save. Please try again in a moment.", // Saving failed.
    offline: "No internet right now. Check wifi or mobile data and try again.", // No internet.
    testTitle: "🔍 Test the bot", // Test box heading.
    testHelp: "Write a pretend customer email and see exactly what the bot would reply. Nothing is sent or saved.", // Test box "?" explanation.
    testHint: "Write like a customer would. Nothing is sent.", // Hint above the test box.
    testPlaceholder: "E.g. Hi! How much is a haircut?", // Grey example text.
    testButton: "Test", // Test button.
    testEmpty: "Write something in the box first.", // Empty test box.
    testUnavailable: "The test isn't working right now. Everything else works as usual.", // Fixed texts couldn't load.
    testAnswerSv: "The bot would reply like this (in Swedish):", // Result heading, Swedish reply.
    testAnswerEn: "The bot would reply like this (in English, since the email looks English):", // Result heading, English reply.
    testMatched: "The bot recognised:", // Label before the matched questions.
    testHandoff: "This sounds like a complaint or the customer wants to talk to you. The bot only sends this short reply and marks the email so you see it:", // Hand-off result.
    testUnknown: "The bot doesn't recognise the question. It won't reply, but marks the email so you see it and can answer yourself.", // No match result.
    testNothingSent: "Nothing was sent. This was only a test.", // Reassurance.
    listTitle: "Questions the bot can answer", // List heading.
    listHelp: "Each row is one kind of customer question. Tap a row to see or change the reply.", // List "?" explanation.
    addTopic: "+ Add a new question", // Add button.
    noTopics: "No questions yet. Tap the button below to add one.", // Empty list.
    back: "‹ All questions", // Back button.
    whenTitle: "When the customer writes…", // Trigger words heading.
    whenHelp: "If an email contains any of these words, the bot replies with the answer below.", // Trigger words "?" explanation.
    whenHint: "One of the words in the email is enough.", // Hint under the words.
    replyTitle: "…the bot replies:", // Reply heading.
    replyHelp: "This is the text the customer gets. \"Hi! Thanks for your email.\" and the signature are added automatically.", // Reply "?" explanation.
    showEnglish: "Show the English reply", // English toggle, closed.
    hideEnglish: "Hide the English reply", // English toggle, open.
    englishTitle: "Reply to customers who write in English", // English reply heading.
    englishHelp: "The bot sends this instead when the customer wrote in English.", // English reply "?" explanation.
    edit: "✏️ Edit", // Edit button.
    deleteTopic: "Delete this question", // Delete button.
    confirmDelete: "Delete \"{title}\"? The bot will stop answering that kind of question.", // Delete question.
    yesDelete: "Yes, delete", // Confirm delete.
    noKeep: "No, keep it", // Cancel delete.
    deleted: "Deleted ✓", // After deleting.
    saved: "Saved! ✓", // After saving.
    bookingNote: "If the customer names Latoya, Cintia or Rosemary, the bot sends that person's own booking page instead.", // Special booking rule.
    cancelNote: "When someone wants to cancel or move a time, only this reply is sent, not the booking reply.", // Special cancel rule.
    cancelEdit: "✕ Cancel without saving", // Leave editing.
    confirmCancel: "Stop without saving? Your changes will be lost.", // Leave with changes question.
    yesDiscard: "Yes, stop without saving", // Confirm leaving.
    noContinue: "No, keep editing", // Keep editing.
    stepOf: "Step {n} of {total}: {name}", // Step label.
    stepNames: ["Name", "Customer's words", "The reply", "English reply"], // Step names.
    previous: "‹ Previous", // Previous step.
    next: "Next ›", // Next step.
    save: "Save", // Save button.
    saving: "Saving …", // While saving.
    nameLabel: "What should the question be called?", // Name box label.
    namePlaceholder: "E.g. Gift cards", // Example name.
    iconLabel: "Choose a picture", // Icon picker label.
    summaryLabel: "Short description (shown in the list)", // Summary box label.
    summaryHint: "E.g. \"sends the price list\". Can be left empty.", // Summary hint.
    wordsHint: "Add words customers use when they ask about this. One of the words in the email is enough. \"pris\" also finds \"priser\".", // Words step hint.
    wordPlaceholder: "Type a word", // Word box example.
    addWord: "Add", // Add word button.
    removeWord: "Remove the word {word}", // Screen-reader label for ✕.
    replyHint: "Write the reply in Swedish. The greeting and signature are added automatically.", // Swedish reply hint.
    englishHint: "Write the same reply in English. It goes to customers who write in English.", // English reply hint.
    insertLink: "Insert a link:", // Link buttons label.
    needTitle: "Give the question a name.", // Missing name.
    needWords: "Add at least one word the customer might write.", // Missing words.
    shortWords: "This word is too short and would be found in too many emails: {words}. Use at least 3 letters.", // Too-short words.
    commonWords: "These can't be used as words for the bot: {words}. Words like these are in almost every email (people write \"Hi\", \"Thanks\" and \"time\" all the time), so the bot would send this reply to nearly everything. Pick words only used when someone asks about this exact thing, e.g. \"gift card\" instead of \"thanks\". Longer phrases like \"available time\" are fine.", // Everyday words.
    needSv: "Write the reply in Swedish.", // Missing Swedish.
    needEn: "Write the reply in English too. The bot needs both.", // Missing English.
    brokenLink: "A link in the text looks broken (a bracket [ ] is missing). Delete it and insert the link again with the buttons.", // Broken link tag.
    commitNew: "Ny fråga: ", // Save note, new (kept Swedish in the history).
    commitEdit: "Ändrat svar: ", // Save note, edit.
    commitDelete: "Tog bort fråga: ", // Save note, delete.
    untitled: "(no name)", // No name.
    staffLink: "{name}'s booking page", // Staff link label.
    otherLink: "Link to {host}", // Unknown link label.
  }, // End of English.
}; // End of the texts.

const state = { // Everything the page remembers while it's open: what's the current situation?
  token: localStorage.getItem(TOKEN_KEY) || "", // The key saved on this phone, if any: is she already logged in?
  lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "sv", // Page language, Swedish unless she chose English: which language should the page use?
  data: null, // The whole answers.json once loaded: what are the current answers?
  sha: "", // GitHub's fingerprint of the answers file we loaded; saving needs it so we never overwrite a newer change: which version did we start from?
  fixed: null, // The fixed texts from fixed.json, for the test box: what are the greeting, signature and safety words?
  view: { name: "list" }, // The screen being shown: list, detail (one question) or edit: where is she?
  draft: null, // The question being edited, as she types it: what has she changed so far?
  draftStart: "", // The draft as it was when editing began, to spot unsaved changes: has she changed anything?
  step: 0, // Which editing step is showing, 0 to 3: which part is she editing?
  error: "", // A problem to show on the editing screen: what must she fix?
  notice: null, // A message for the list or question screen, e.g. a failed delete: what should she know?
  confirmDelete: false, // True while the "Are you sure?" delete box is showing: is she about to delete?
  confirmCancel: false, // True while the "Stop without saving?" box is showing: is she about to lose changes?
  englishOpen: false, // True when the English reply is unfolded: does she want to see it?
  testText: "", // What she typed in the test box: what pretend email is she testing?
  testResult: null, // What the bot would do with it: what did the test show?
  leaving: null, // Where to go after leaving the editor by the browser's back step: where next?
  busy: false, // True while talking to GitHub: should buttons wait?
}; // End of the remembered state.

const $ = (id) => document.getElementById(id); // Short helper to find an element by its id: where is that part of the page?

function t(key, vars) { // Gets a text in the current language and fills in {placeholders}: what does this label say?
  let text = TEXT[state.lang][key]; // The text for this key.
  for (const [name, value] of Object.entries(vars || {})) text = text.split("{" + name + "}").join(value); // Replace every {name} with its value.
  return text; // Hand back the finished text.
} // End of t.

function el(tag, className, text) { // Builds one page element safely: how do we make a new piece of the page?
  const node = document.createElement(tag); // Create the element.
  if (className) node.className = className; // Give it a style if asked.
  if (text !== undefined) node.textContent = text; // Text goes in as plain text, never as code, so nothing typed can run as a script.
  return node; // Hand it back.
} // End of el.

function button(className, text, onClick) { // Builds a button that does something when tapped: how do we make a button?
  const node = el("button", className, text); // The button with its text.
  node.type = "button"; // A plain button, not a form submit.
  node.addEventListener("click", onClick); // What happens on tap.
  return node; // Hand it back.
} // End of button.

function section(parent, title, helpText, headingTag) { // Adds a heading with a small "?" that unfolds one short explanation: how is each section introduced?
  const head = el("div", "section-head"); // Row for heading and "?".
  head.append(el(headingTag || "h2", null, title)); // The heading.
  const help = el("p", "help-text", helpText); // The explanation, hidden at first.
  help.hidden = true; // Start folded.
  const ask = button("help-button", "?", () => { help.hidden = !help.hidden; ask.setAttribute("aria-expanded", String(!help.hidden)); }); // Tap "?" to show or hide it.
  ask.setAttribute("aria-expanded", "false"); // Tell screen readers it's folded.
  ask.setAttribute("aria-label", "?" + " " + title); // Screen readers say which section the help is for.
  head.append(ask); // Put "?" next to the heading.
  parent.append(head, help); // Add both to the page.
} // End of section.

function showToast(message) { // Shows the big green "Sparat! ✓" pop-up for a few seconds: did it work?
  const toast = $("toast"); // The pop-up.
  toast.textContent = message; // Its text.
  toast.hidden = false; // Show it.
  clearTimeout(showToast.timer); // Restart the timer if one is already running.
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3500); // Hide it after 3.5 seconds.
} // End of showToast.

// ---------- Talking to GitHub ----------

function utf8ToBase64(text) { // GitHub wants file contents in base64; this keeps å, ä, ö intact: how do we pack the text?
  const bytes = new TextEncoder().encode(text); // Text to UTF-8 bytes.
  let binary = ""; // One character per byte.
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); }); // Add each byte.
  return btoa(binary); // To base64.
} // End of utf8ToBase64.

function base64ToUtf8(base64) { // Unpacks GitHub's base64 into readable text: what does the file say?
  const binary = atob(base64.replace(/\s/g, "")); // Drop GitHub's line breaks, decode to bytes-as-characters.
  return new TextDecoder("utf-8").decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))); // Bytes to UTF-8 text.
} // End of base64ToUtf8.

function github(path, options = {}) { // Sends one request to GitHub with the key: how do we talk to GitHub?
  const headers = { Accept: "application/vnd.github+json", Authorization: "Bearer " + state.token, "X-GitHub-Api-Version": "2022-11-28" }; // Normal format, the key, a fixed API version.
  if (options.body) headers["Content-Type"] = "application/json"; // When sending data, say it's JSON.
  return fetch(API + path, { ...options, headers, cache: "no-store" }); // Send it, never using an old cached copy.
} // End of github.

const fileUrl = (path) => `/repos/${CONFIG.owner}/${CONFIG.repo}/contents/${path}`; // The API address of a file in the repo: which file?

async function readFile(path) { // Downloads one JSON file from the repo: what's in it?
  const response = await github(fileUrl(path) + "?ref=" + encodeURIComponent(CONFIG.branch)); // Ask for it on the main branch.
  if (!response.ok) return { status: response.status }; // Problem: hand back the code.
  const file = await response.json(); // GitHub's answer, with the file inside.
  return { status: 200, data: JSON.parse(base64ToUtf8(file.content)), sha: file.sha }; // The file's data and version.
} // End of readFile.

async function loadAll() { // Loads the answers (needed) and the fixed texts (only for testing): is everything ready?
  const [answers, fixed] = await Promise.all([readFile(CONFIG.answersPath), readFile(CONFIG.fixedPath).catch(() => ({ status: 0 }))]); // Fetch both at once.
  if (answers.status === 401) { logout(t("badToken")); return false; } // Key expired or wrong: back to login with a clear message.
  if (answers.status === 403 || answers.status === 404) { logout(t("noAccess")); return false; } // Key can't see the file.
  if (answers.status !== 200) { renderLoadError(); return false; } // Anything else: offer to try again.
  state.data = answers.data; // Keep the answers.
  if (!Array.isArray(state.data.topics)) state.data.topics = []; // Make sure there's a list.
  state.sha = answers.sha; // Remember the version.
  state.fixed = fixed.status === 200 ? fixed.data : null; // Keep the fixed texts if they loaded; the test box explains if not.
  return true; // Ready.
} // End of loadAll.

async function saveAnswers(message) { // Uploads the changed answers.json as a new version: how do her changes reach the bot?
  const content = JSON.stringify(state.data, null, 2) + "\n"; // Tidy JSON, always valid since the browser builds it.
  const body = JSON.stringify({ message, content: utf8ToBase64(content), sha: state.sha, branch: CONFIG.branch }); // A note, the file, the version we started from, the branch.
  const response = await github(fileUrl(CONFIG.answersPath), { method: "PUT", body }); // Send it.
  if (response.ok) { state.sha = (await response.json()).content.sha; return "ok"; } // Saved: remember the new version.
  if (response.status === 409) return "conflict"; // Someone saved a newer version first: never overwrite it.
  if (response.status === 401) return "badToken"; // Key stopped working.
  if (response.status === 403 || response.status === 404) return "noWrite"; // Key may look but not save.
  return "saveFailed"; // Any other problem.
} // End of saveAnswers.

async function runBusy(task) { // Runs a GitHub job with buttons paused, catching lost internet: how do we stop double taps?
  if (state.busy) return; // Already working: ignore extra taps.
  state.busy = true; // Mark as busy.
  document.querySelectorAll("button").forEach((node) => { node.disabled = true; }); // Grey out every button.
  try { await task(); } // Do the job.
  catch (error) { console.error(error); showProblem(t("offline")); } // Usually no internet: say so plainly, keep the detail for Austin in the console.
  finally { state.busy = false; document.querySelectorAll("button").forEach((node) => { node.disabled = false; }); } // Buttons work again, whatever happened.
} // End of runBusy.

function showProblem(message) { // Shows a problem on whichever screen is open: what went wrong?
  if (state.view.name === "edit") state.error = message; // On the editing screen, in the red box above the step.
  else state.notice = { text: message, isError: true }; // Elsewhere, at the top of the screen.
  render(); // Redraw to show it.
  window.scrollTo({ top: 0, behavior: "smooth" }); // Scroll up so she sees it.
} // End of showProblem.

// ---------- Links: friendly names instead of long addresses ----------

function splitUrl(match) { // Separates punctuation stuck to the end of a link, like a full stop: what is the real address?
  const url = match.replace(/[.,;:!?)]+$/, ""); // The address without trailing punctuation.
  return { url, tail: match.slice(url.length) }; // The address and the punctuation after it.
} // End of splitUrl.

function linkLabel(url) { // Gives a link a friendly name: what should the button say?
  const known = LINKS.find((link) => link.url === url); // One of the salon's named links?
  if (known) return known.label; // Yes: its name, e.g. "Prislistan".
  const fixed = state.fixed; // The fixed texts, which list the staff.
  if (fixed && url.startsWith(fixed.staff_link_base)) { // A stylist's own booking link?
    const person = fixed.staff.find((p) => url === fixed.staff_link_base + p.id); // Whose link is it?
    if (person) return t("staffLink", { name: person.name }); // E.g. "Cintias bokningssida".
  } // End of the staff check.
  try { return t("otherLink", { host: new URL(url).hostname.replace(/^www\./, "") }); } // Any other link: "Länk till example.se".
  catch { return url; } // Not a proper address: show it as it is.
} // End of linkLabel.

function richText(text, className) { // Shows text with links turned into small named buttons: how does a reply look on screen?
  const box = el("div", className || "email"); // The box, styled like an email.
  let last = 0; // Where the previous link ended.
  for (const match of text.matchAll(URL_PATTERN)) { // Each link in the text.
    const { url, tail } = splitUrl(match[0]); // The address and any punctuation after it.
    box.append(text.slice(last, match.index)); // The plain text before the link.
    const link = el("a", "link-button", "🔗 " + linkLabel(url)); // The named button.
    link.href = url; // Where it goes; only http(s) addresses reach here.
    link.target = "_blank"; // Open in a new tab so the editor stays open.
    link.rel = "noopener noreferrer"; // The opened site can't control or see this page.
    box.append(link, tail); // The button, then any punctuation.
    last = match.index + match[0].length; // Continue after the link.
  } // End of the links.
  box.append(text.slice(last)); // The text after the last link.
  return box; // Hand back the finished box.
} // End of richText.

function toTags(text) { // While editing, shows known links as short tags like [Prislistan]: how do links look in the edit box?
  return text.replace(URL_PATTERN, (match) => { // Each link in the text.
    const { url, tail } = splitUrl(match); // The address and trailing punctuation.
    const known = LINKS.find((link) => link.url === url); // A named link?
    return known ? "[" + known.label + "]" + tail : match; // Named: use the tag. Unknown: leave the address.
  }); // End of the replacing.
} // End of toTags.

function fromTags(text) { // When saving, turns tags like [Prislistan] back into real addresses: what does the bot actually send?
  return text.replace(/\[([^[\]\n]+)\]/g, (match, label) => { // Each [tag].
    const known = LINKS.find((link) => link.label.toLowerCase() === label.trim().toLowerCase()); // Which link it names, ignoring capitals.
    return known ? known.url : match; // Known: the real address. Unknown: leave it, and the check below catches it.
  }); // End of the replacing.
} // End of fromTags.

// ---------- Bot logic: an exact copy of bot.py's matching, for the test box ----------

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&"); // Makes a keyword safe to search for literally, like Python's re.escape: does "?" stay a question mark?

function mentions(text, keywords) { // Same as bot.py: does any keyword start a word in the text?
  return keywords.some((word) => new RegExp("(?<![a-zåäö0-9])" + escapeRegex(word)).test(text)); // Keyword must start a word, so "pris" hits "priser" but not "surprise".
} // End of mentions.

function stripQuoted(text) { // Same as bot.py: drops quoted old messages below a reply: what is new in this email?
  const kept = []; // Lines we keep.
  for (const line of text.split(/\r\n|\r|\n/)) { // Line by line.
    if (line.trim().startsWith(">")) continue; // Quoted line: skip it.
    if (/^\s*(on .+ wrote:|den .+ skrev:|-+ ?original message ?-+|-+ ?ursprungligt meddelande ?-+)/i.test(line)) break; // Start of the old conversation: stop.
    kept.push(line); // New text: keep it.
  } // End of the lines.
  return kept.join("\n"); // Glue them back together.
} // End of stripQuoted.

function isSwedish(text) { // Same as bot.py: Swedish or English reply?
  const words = text.toLowerCase().match(/[a-zåäö]+/g) || []; // The words, lowercase.
  const sv = words.filter((word) => state.fixed.swedish_hints.includes(word)).length; // How many common Swedish words.
  const en = words.filter((word) => state.fixed.english_hints.includes(word)).length; // How many common English words.
  return sv >= en; // Swedish wins a tie, since the salon is in Malmö.
} // End of isSwedish.

function usableTopics() { // Same as rules.py's load_topics: the topics the bot would actually use: which questions count?
  return state.data.topics.map((item) => ({ // Clean each topic the same way.
    id: item.id, // Its fixed id.
    title: item.title, // Its name.
    icon: item.icon, // Its picture, for the test result.
    keywords: (item.keywords || []).map((word) => String(word).trim().toLowerCase()).filter(Boolean), // Trimmed, lowercase, no blanks.
    answer: { sv: String(item.answer?.sv ?? "").trim(), en: String(item.answer?.en ?? "").trim() }, // Trimmed replies.
  })).filter((item) => item.id && item.keywords.length && item.answer.sv && item.answer.en); // Skip incomplete ones, as the bot does.
} // End of usableTopics.

function classify(text, topics) { // Same as bot.py: answer, hand off, or leave for Latoya?
  const lowered = text.toLowerCase(); // Ignore capitals.
  if (mentions(lowered, state.fixed.escalate_keywords)) return { kind: "handoff", topics: [] }; // Complaint or wants a person: hand off.
  let found = topics.filter((topic) => mentions(lowered, topic.keywords)); // Every topic whose words appear.
  if (found.some((topic) => topic.id === "cancel")) found = found.filter((topic) => topic.id !== "booking"); // Cancelling: don't also send the booking answer.
  return found.length ? { kind: "answer", topics: found } : { kind: "unknown", topics: [] }; // Answer if anything matched.
} // End of classify.

function namedStaff(text) { // Same as bot.py: did they name a stylist?
  const lowered = text.toLowerCase(); // Ignore capitals.
  const found = state.fixed.staff.filter((person) => mentions(lowered, [person.name.toLowerCase()])); // Everyone named.
  const others = found.filter((person) => !person.owner); // Not Latoya, since "Hej Latoya" is often just a greeting.
  const person = (others.length ? others : found)[0]; // Prefer someone else, otherwise Latoya.
  return person ? { name: person.name, link: state.fixed.staff_link_base + person.id } : null; // Their name and booking link, or nobody.
} // End of namedStaff.

function simulate(body) { // Runs a pretend email through the same steps as bot.py's handle(): what would the bot do?
  const fixed = state.fixed; // The fixed texts.
  const text = stripQuoted("\n" + body); // Same as the bot: empty subject, a line break, then the text.
  const lang = isSwedish(text) ? "sv" : "en"; // Reply language.
  const result = classify(text, usableTopics()); // The decision.
  const signature = "\n\n" + fixed.signature[lang]; // The sign-off.
  if (result.kind === "handoff") return { ...result, lang, reply: fixed.handoff[lang] + signature }; // Hand-off reply.
  if (result.kind === "unknown") return { ...result, lang, reply: "" }; // No reply.
  const person = namedStaff(text); // A named stylist, if any.
  const parts = [fixed.greeting[lang]]; // Start with the greeting.
  for (const topic of result.topics) { // One paragraph per matched question.
    if (topic.id === "booking" && person) parts.push(fixed.staff_booking_answer[lang].split("{name}").join(person.name).split("{link}").join(person.link)); // That stylist's own link.
    else parts.push(topic.answer[lang]); // The normal answer.
  } // End of the paragraphs.
  parts.push(fixed.closing[lang] + signature); // "Reply if you need more" and the signature.
  return { ...result, lang, reply: parts.join("\n\n") }; // The whole reply, paragraphs separated by blank lines.
} // End of simulate.

// ---------- Moving between screens ----------

function topicById(id) { return state.data.topics.find((topic) => topic.id === id); } // Finds a question by its id: which question is this?

function go(view, options = {}) { // Switches to another screen, and lets the phone's back button work: where should she be now?
  if (view.name === "detail" && !topicById(view.id)) view = { name: "list" }; // Question no longer exists: show the list.
  if (view.name === "edit" && !state.draft) view = { name: "list" }; // Nothing being edited: show the list.
  if (options.push !== false) history.pushState(view, ""); // Add a back step, unless we're answering the back button.
  state.view = view; // Remember the screen.
  Object.assign(state, { confirmDelete: false, confirmCancel: false, englishOpen: false, error: options.keepError ? state.error : "" }); // Fresh screen: close any open boxes.
  if (!options.keepNotice) state.notice = null; // Clear old messages unless asked to keep one.
  render(); // Draw it.
  window.scrollTo(0, 0); // Start at the top.
} // End of go.

function leaveEdit(after) { // Leaves the editor and goes on to another screen: where next after editing?
  state.draft = null; // Nothing being edited any more.
  state.leaving = after; // Remember where to go.
  history.back(); // Remove the editing step from the back history; the popstate handler then goes on.
} // End of leaveEdit.

function isDirty() { return Boolean(state.draft) && JSON.stringify(state.draft) !== state.draftStart; } // Has she changed anything since editing began?

function startEdit(topic) { // Opens the step-by-step editor for a question, new or existing: how does editing begin?
  const source = topic || { id: "topic-" + Date.now().toString(36), title: "", icon: DEFAULT_ICON, summary: "", keywords: [], answer: { sv: "", en: "" } }; // An existing question, or a new empty one with a unique id.
  state.draft = { // A working copy she edits; nothing changes in the real data until she saves.
    id: source.id, // Its fixed id.
    isNew: !topic, // Is it brand new?
    title: source.title || "", // Its name.
    icon: source.icon || DEFAULT_ICON, // Its picture.
    summary: source.summary || "", // Its one-line description.
    keywords: [...(source.keywords || [])], // A copy of its words.
    sv: toTags(source.answer?.sv || ""), // Swedish reply, links shown as tags.
    en: toTags(source.answer?.en || ""), // English reply, links shown as tags.
  }; // End of the working copy.
  state.draftStart = JSON.stringify(state.draft); // Remember how it started.
  state.step = 0; // Begin at step 1.
  go({ name: "edit", id: source.id }); // Show the editor.
} // End of startEdit.

// ---------- Drawing the screens ----------

function render() { // Draws the current screen: what should she see now?
  const app = $("app"); // The main area.
  app.replaceChildren(); // Remove the old screen.
  document.body.classList.toggle("editing", state.view.name === "edit" && Boolean(state.data)); // Room for the Spara bar while editing.
  $("footer").hidden = !state.data; // Bottom links only when logged in.
  $("lang-button").textContent = t("otherLang"); // Language link text.
  $("logout-button").textContent = t("logout"); // Log-out link text.
  document.querySelector(".top h1").textContent = t("appTitle"); // Page title.
  document.documentElement.lang = state.lang; // Tell the browser the language.
  if (!state.data) return; // Not logged in: login is drawn separately.
  if (state.notice) app.append(el("p", state.notice.isError ? "error" : "good", state.notice.text)); // Any message at the top.
  if (state.view.name === "detail") renderDetail(app, topicById(state.view.id)); // One question.
  else if (state.view.name === "edit") renderEdit(app); // The editor.
  else renderList(app); // The start page.
} // End of render.

function renderLogin(message) { // Draws the login screen: how does she get in?
  const app = $("app"); // The main area.
  app.replaceChildren(); // Clear it.
  $("footer").hidden = true; // No bottom links before login.
  document.body.classList.remove("editing"); // No Spara bar.
  if (message) app.append(el("p", "error", message)); // Why she's here, if there's a reason.
  const panel = el("section", "panel"); // A box for the form.
  panel.append(el("h2", null, t("welcome")), el("p", null, t("loginHelp"))); // Heading and explanation.
  const label = el("label", null, t("keyLabel")); // Label for the key box.
  label.htmlFor = "token-input"; // Linked to the box.
  const input = el("input"); // The key box.
  Object.assign(input, { id: "token-input", type: "password", autocomplete: "off", spellcheck: false }); // Hidden like a password, no autocorrect.
  input.setAttribute("autocapitalize", "off"); // No capital first letter on phones.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") runBusy(login); }); // Enter also logs in.
  panel.append(label, input, button("btn btn-primary", t("loginButton"), () => runBusy(login))); // Box and button.
  app.append(panel); // Show it.
} // End of renderLogin.

function renderLoadError() { // Draws a calm "couldn't load" screen with a retry button: what if loading fails?
  const app = $("app"); // The main area.
  app.replaceChildren(el("p", "error", t("loadFailed")), button("btn btn-primary", t("tryAgain"), () => runBusy(startUp))); // Message and retry.
} // End of renderLoadError.

function renderList(app) { // Draws the start page: test box, then one big row per question: what does she see first?
  const test = el("section", "panel"); // The test box.
  section(test, t("testTitle"), t("testHelp")); // Heading with "?".
  test.append(el("p", "hint", t("testHint"))); // Short hint.
  const input = el("textarea"); // Where she types the pretend email.
  Object.assign(input, { id: "test-input", value: state.testText, placeholder: t("testPlaceholder") }); // Keeps what she typed before.
  input.addEventListener("input", () => { state.testText = input.value; }); // Remember as she types.
  test.append(input, button("btn btn-primary", t("testButton"), runTest)); // Box and Test button.
  if (state.testResult) test.append(renderTestResult(state.testResult)); // The result, if she has tested.
  app.append(test); // Show the test box.

  const list = el("section"); // The questions part.
  section(list, t("listTitle"), t("listHelp")); // Heading with "?".
  const rows = el("div", "row-list"); // The rows.
  for (const topic of state.data.topics) { // One row per question.
    const row = button("row-button", undefined, () => go({ name: "detail", id: topic.id })); // Tap to open it.
    row.append(el("span", "row-icon", topic.icon || DEFAULT_ICON)); // Its picture.
    const words = el("span", "row-text"); // Name and summary.
    words.append(el("span", "row-title", topic.title || t("untitled")), el("span", "row-summary", topic.summary || autoSummary(topic))); // Bold name, one line under it.
    row.append(words, el("span", "row-chevron", "›")); // Text and arrow.
    row.setAttribute("aria-label", (topic.title || t("untitled")) + " – " + (topic.summary || autoSummary(topic))); // Screen readers read name and summary, not the emoji.
    rows.append(row); // Add the row.
  } // End of the rows.
  if (!state.data.topics.length) rows.append(el("p", "hint", t("noTopics"))); // Empty list: say what to do.
  list.append(rows, button("btn", t("addTopic"), () => startEdit(null))); // Rows and the add button.
  app.append(list); // Show the questions.
} // End of renderList.

function autoSummary(topic) { // Makes a one-line summary from the reply when none is written: what does this question do?
  const text = toTags(topic.answer?.sv || "").split("\n")[0]; // First line of the Swedish reply, links as tags.
  return text.length > 60 ? text.slice(0, 57) + "…" : text; // Shortened to fit one line.
} // End of autoSummary.

function runTest() { // Runs the test box: what would the bot answer?
  if (!state.testText.trim()) { state.testResult = { empty: true }; render(); return; } // Empty: ask her to write something.
  state.testResult = state.fixed ? simulate(state.testText) : { unavailable: true }; // Run the bot's logic, if the fixed texts loaded.
  render(); // Redraw with the result.
  document.querySelector(".test-result")?.scrollIntoView({ block: "start", behavior: "smooth" }); // Scroll to the answer.
} // End of runTest.

function renderTestResult(result) { // Draws what the bot would do: how does the test answer look?
  const box = el("div", "test-result"); // The result area.
  if (result.empty) { box.append(el("p", "error", t("testEmpty"))); return box; } // Nothing typed.
  if (result.unavailable) { box.append(el("p", "error", t("testUnavailable"))); return box; } // Fixed texts missing.
  if (result.kind === "answer") { // The bot would answer.
    box.append(el("p", "good", t(result.lang === "sv" ? "testAnswerSv" : "testAnswerEn"))); // Which language.
    const tags = el("div", "result-tags"); // Which questions it recognised.
    tags.append(el("span", "hint", t("testMatched"))); // Label.
    result.topics.forEach((topic) => tags.append(el("span", "chip", (topic.icon || DEFAULT_ICON) + " " + topic.title))); // One bubble each.
    box.append(tags, richText(result.reply)); // Bubbles and the full reply.
  } else if (result.kind === "handoff") { // Complaint or wants a person.
    box.append(el("p", "note", t("testHandoff")), richText(result.reply)); // Explanation and the short reply.
  } else box.append(el("p", "note", t("testUnknown"))); // Not recognised: no reply.
  box.append(el("p", "hint", t("testNothingSent"))); // Reassurance.
  return box; // Hand back the result.
} // End of renderTestResult.

function specialNote(id) { // A yellow note for questions the bot treats specially: does a hidden rule apply?
  const key = id === "booking" ? "bookingNote" : id === "cancel" ? "cancelNote" : null; // Which note, if any.
  return key ? el("p", "note", t(key)) : null; // The note, or nothing.
} // End of specialNote.

function renderDetail(app, topic) { // Draws one open question: what does this question say?
  app.append(button("btn btn-back", t("back"), () => history.back())); // Back to the list, like the phone's back button.
  const title = el("div", "detail-title"); // Icon and name.
  title.append(el("span", "row-icon", topic.icon || DEFAULT_ICON), el("h2", null, topic.title || t("untitled"))); // Big icon, big name.
  app.append(title); // Show them.

  const when = el("section", "panel"); // The trigger words box.
  section(when, t("whenTitle"), t("whenHelp")); // Heading with "?".
  const chips = el("div", "chips"); // Word bubbles.
  (topic.keywords || []).forEach((word) => chips.append(el("span", "chip", word))); // One per word.
  when.append(chips, el("p", "hint", t("whenHint"))); // Bubbles and hint.
  app.append(when); // Show the box.

  const reply = el("section", "panel"); // The reply box.
  section(reply, t("replyTitle"), t("replyHelp")); // Heading with "?".
  reply.append(richText(topic.answer?.sv || "")); // Swedish reply with link buttons.
  reply.append(button("btn", t(state.englishOpen ? "hideEnglish" : "showEnglish"), () => { state.englishOpen = !state.englishOpen; render(); })); // Fold the English reply in or out.
  if (state.englishOpen) { // English is unfolded.
    section(reply, t("englishTitle"), t("englishHelp"), "h3"); // Smaller heading with "?".
    reply.append(richText(topic.answer?.en || "")); // English reply.
  } // End of English.
  const note = specialNote(topic.id); // Special rule, if any.
  if (note) reply.append(note); // Show it.
  app.append(reply); // Show the reply box.

  app.append(button("btn btn-primary", t("edit"), () => startEdit(topic))); // Big edit button.
  if (state.confirmDelete) { // She tapped delete: ask first.
    const ask = el("section", "panel confirm"); // Red-bordered box.
    ask.append(el("p", null, t("confirmDelete", { title: topic.title || t("untitled") }))); // The question.
    ask.append(button("btn btn-danger-fill", t("yesDelete"), () => deleteTopic(topic))); // Yes.
    ask.append(button("btn", t("noKeep"), () => { state.confirmDelete = false; render(); })); // No.
    app.append(ask); // Show it.
    ask.scrollIntoView({ block: "center", behavior: "smooth" }); // Bring it into view.
  } else app.append(button("btn btn-danger", t("deleteTopic"), () => { state.confirmDelete = true; render(); })); // Delete button, asks first.
} // End of renderDetail.

function renderEdit(app) { // Draws the step-by-step editor: how does she change a question?
  const draft = state.draft; // The working copy.
  if (state.confirmCancel) { // She asked to stop with unsaved changes.
    const ask = el("section", "panel confirm"); // Red-bordered box.
    ask.append(el("p", null, t("confirmCancel"))); // The question.
    ask.append(button("btn btn-danger-fill", t("yesDiscard"), () => leaveEdit(draft.isNew ? { name: "list" } : { name: "detail", id: draft.id }))); // Yes: leave.
    ask.append(button("btn", t("noContinue"), () => { state.confirmCancel = false; render(); })); // No: keep editing.
    app.append(ask); // Show it.
  } else app.append(button("btn btn-back", t("cancelEdit"), () => { if (isDirty()) { state.confirmCancel = true; render(); window.scrollTo(0, 0); } else leaveEdit(draft.isNew ? { name: "list" } : { name: "detail", id: draft.id }); })); // Cancel: ask only if something changed.

  const dots = el("div", "steps"); // Progress bars.
  for (let i = 0; i < STEP_COUNT; i++) dots.append(el("span", "step-dot" + (i <= state.step ? " done" : ""))); // Filled up to this step.
  app.append(dots, el("p", "step-label", t("stepOf", { n: state.step + 1, total: STEP_COUNT, name: t("stepNames")[state.step] }))); // "Steg 2 av 4: Kundens ord".
  if (state.error) app.append(el("p", "error", state.error)); // Anything she must fix.

  const panel = el("section", "panel"); // The box for this step.
  [stepName, stepWords, stepReply, stepEnglish][state.step](panel, draft); // Draw this step's content.
  app.append(panel); // Show it.

  const nav = el("div", "step-nav"); // Previous and next.
  if (state.step > 0) nav.append(button("btn", t("previous"), () => goStep(state.step - 1))); // Back a step.
  if (state.step < STEP_COUNT - 1) nav.append(button("btn btn-primary", t("next"), () => goStep(state.step + 1))); // Forward a step.
  app.append(nav); // Show them.

  const bar = el("div", "save-bar"); // The bar fixed to the bottom.
  bar.append(button("btn btn-save", t("save"), saveDraft)); // Big green Spara, always reachable.
  app.append(bar); // Show it.
} // End of renderEdit.

function goStep(step) { // Moves to another editing step: which part next?
  state.step = step; // Remember it.
  state.error = ""; // Clear old problems.
  render(); // Redraw.
  window.scrollTo(0, 0); // Start at the top.
  document.querySelector(".panel input[type=text], .panel textarea")?.focus({ preventScroll: true }); // Put the cursor in the box.
} // End of goStep.

function textBox(panel, id, labelText, value, onInput, tag) { // Adds a labelled text box that updates the working copy as she types: how is each box built?
  const label = el("label", null, labelText); // The label.
  label.htmlFor = id; // Linked to the box.
  const input = el(tag || "input"); // A one-line box or a big text area.
  if (!tag) input.type = "text"; // One-line box.
  input.id = id; // Its id.
  input.value = value; // Current text.
  input.addEventListener("input", () => onInput(input.value)); // Save to the working copy on every keystroke.
  panel.append(label, input); // Show them.
  return input; // Hand back the box.
} // End of textBox.

function stepName(panel, draft) { // Step 1: name, picture and short description: what is this question called?
  textBox(panel, "edit-title", t("nameLabel"), draft.title, (value) => { draft.title = value; }).placeholder = t("namePlaceholder"); // Name box.
  panel.append(el("span", "field-label", t("iconLabel"))); // Picture label.
  const grid = el("div", "emoji-grid"); // Picture choices.
  for (const icon of ICONS) { // One button per picture.
    const choice = button("emoji-option", icon, () => { draft.icon = icon; render(); }); // Tap to choose it.
    choice.setAttribute("aria-pressed", String(draft.icon === icon)); // Highlight the chosen one.
    grid.append(choice); // Add it.
  } // End of the pictures.
  panel.append(grid); // Show the grid.
  textBox(panel, "edit-summary", t("summaryLabel"), draft.summary, (value) => { draft.summary = value; }); // Summary box.
  panel.append(el("p", "hint", t("summaryHint"))); // Hint.
} // End of stepName.

function wordProblem(words) { // Checks trigger words: is any of them unusable, and why?
  const common = words.filter((word) => BLOCKED_WORDS.includes(word)); // Everyday words; checked first because it gives the clearest explanation.
  if (common.length) return t("commonWords", { words: common.map((word) => "\"" + word + "\"").join(", ") }); // Explain in plain words.
  const short = words.filter((word) => word.length < MIN_KEYWORD_LENGTH); // Too short.
  if (short.length) return t("shortWords", { words: short.map((word) => "\"" + word + "\"").join(", ") }); // Explain.
  return ""; // All fine.
} // End of wordProblem.

function stepWords(panel, draft) { // Step 2: the words that make the bot answer: when should it reply?
  section(panel, t("whenTitle"), t("whenHelp")); // Heading with "?".
  panel.append(el("p", "hint", t("wordsHint"))); // Hint.
  const chips = el("div", "chips"); // Current words.
  draft.keywords.forEach((word, index) => { // One bubble per word.
    const chip = el("span", "chip", word); // The bubble.
    const remove = button("chip-remove", "✕", () => { draft.keywords.splice(index, 1); render(); }); // ✕ removes it.
    remove.setAttribute("aria-label", t("removeWord", { word })); // Screen readers say "Ta bort ordet pris".
    chip.append(remove); // Put ✕ in the bubble.
    chips.append(chip); // Add the bubble.
  }); // End of the words.
  panel.append(chips); // Show them.
  const row = el("div", "add-word"); // Box and button side by side.
  const input = el("input"); // Where she types a new word.
  Object.assign(input, { type: "text", id: "edit-word", placeholder: t("wordPlaceholder"), autocomplete: "off" }); // One-line box.
  input.setAttribute("autocapitalize", "off"); // Words are lowercase.
  input.setAttribute("aria-label", t("wordPlaceholder")); // Label for screen readers.
  const add = () => { // Adds what she typed.
    const words = input.value.split(",").map((word) => word.trim().toLowerCase()).filter(Boolean); // One or more words, cleaned.
    if (!words.length) return; // Nothing typed.
    const problem = wordProblem(words); // Any unusable word?
    if (problem) { state.error = problem; render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; } // Explain and don't add.
    words.forEach((word) => { if (!draft.keywords.includes(word)) draft.keywords.push(word); }); // Add new ones, skip duplicates.
    state.error = ""; // Clear old problems.
    render(); // Redraw with the new bubbles.
    $("edit-word").focus(); // Ready for the next word.
  }; // End of add.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }); // Enter adds the word.
  row.append(input, button("btn btn-primary", t("addWord"), add)); // Box and button.
  panel.append(row); // Show them.
} // End of stepWords.

function linkButtons(panel, textarea, onChange) { // Buttons that drop a named link into the reply where she's typing: how does she add a link?
  panel.append(el("p", "hint", t("insertLink"))); // Label.
  const row = el("div", "insert-links"); // The buttons.
  for (const link of LINKS) { // One per named link.
    row.append(button("btn", "+ " + link.label, () => { // E.g. "+ Prislistan".
      const start = textarea.selectionStart; // Where the cursor is.
      const before = textarea.value.slice(0, start); // Text before the cursor.
      const spacer = before && !/\s$/.test(before) ? " " : ""; // A space if it would stick to the previous word.
      textarea.setRangeText(spacer + "[" + link.label + "]", start, textarea.selectionEnd, "end"); // Insert the tag.
      onChange(textarea.value); // Save to the working copy.
      textarea.focus(); // Keep typing there.
    })); // End of the button.
  } // End of the links.
  panel.append(row); // Show them.
} // End of linkButtons.

function stepReply(panel, draft) { // Step 3: the Swedish reply: what does the bot answer?
  section(panel, t("replyTitle"), t("replyHelp")); // Heading with "?".
  panel.append(el("p", "hint", t("replyHint"))); // Hint.
  const box = textBox(panel, "edit-sv", t("replyTitle"), draft.sv, (value) => { draft.sv = value; }, "textarea"); // The big box.
  box.previousSibling.hidden = true; // The heading above already says it; keep the label for screen readers only via aria.
  box.setAttribute("aria-label", t("replyTitle")); // Screen readers still hear the label.
  linkButtons(panel, box, (value) => { draft.sv = value; }); // Link buttons.
  const note = specialNote(draft.id); // Special rule, if any.
  if (note) panel.append(note); // Show it.
} // End of stepReply.

function stepEnglish(panel, draft) { // Step 4: the English reply: what do English-speaking customers get?
  section(panel, t("englishTitle"), t("englishHelp")); // Heading with "?".
  panel.append(el("p", "hint", t("englishHint"))); // Hint.
  const box = textBox(panel, "edit-en", t("englishTitle"), draft.en, (value) => { draft.en = value; }, "textarea"); // The big box.
  box.previousSibling.hidden = true; // Heading already says it.
  box.setAttribute("aria-label", t("englishTitle")); // Screen readers still hear it.
  linkButtons(panel, box, (value) => { draft.en = value; }); // Link buttons.
} // End of stepEnglish.

// ---------- Saving and deleting ----------

function checkDraft(draft) { // Checks everything before saving: what's missing, and on which step?
  const title = draft.title.trim(); // Name without extra spaces.
  if (!title) return { step: 0, message: t("needTitle") }; // No name: step 1.
  if (!draft.keywords.length) return { step: 1, message: t("needWords") }; // No words: step 2.
  const problem = wordProblem(draft.keywords); // Unusable words: step 2.
  if (problem) return { step: 1, message: problem }; // Explain.
  if (!draft.sv.trim()) return { step: 2, message: t("needSv") }; // No Swedish: step 3.
  if (/[[\]]/.test(fromTags(draft.sv))) return { step: 2, message: t("brokenLink") }; // Broken link tag: step 3.
  if (!draft.en.trim()) return { step: 3, message: t("needEn") }; // No English: step 4.
  if (/[[\]]/.test(fromTags(draft.en))) return { step: 3, message: t("brokenLink") }; // Broken link tag: step 4.
  return null; // All fine.
} // End of checkDraft.

function saveDraft() { // Checks and saves the question she's editing: how do her changes reach the bot?
  const draft = state.draft; // The working copy.
  const problem = checkDraft(draft); // Anything wrong?
  if (problem) { state.step = problem.step; state.error = problem.message; render(); window.scrollTo(0, 0); return; } // Go to that step and explain.
  const values = { // The cleaned values, links turned back into real addresses.
    title: draft.title.trim(), // Name.
    icon: draft.icon, // Picture.
    summary: draft.summary.trim(), // Description.
    keywords: draft.keywords, // Words.
    answer: { sv: fromTags(draft.sv).trim(), en: fromTags(draft.en).trim() }, // Replies as the bot will send them.
  }; // End of the values.
  let topic = topicById(draft.id); // The real question, if it exists.
  const before = topic ? JSON.parse(JSON.stringify(topic)) : null; // A copy of the old version, to undo if saving fails.
  if (!topic) { topic = { id: draft.id }; state.data.topics.push(topic); } // New question: add it to the end.
  Object.assign(topic, values); // Put in the new values.
  let saved = false; // Becomes true only when GitHub confirms: did it really get saved?
  runBusy(async () => { // Save with buttons paused.
    state.error = ""; // Clear old problems.
    const result = await saveAnswers(t(draft.isNew ? "commitNew" : "commitEdit") + values.title); // Upload with a note saying what changed.
    if (result === "ok") { saved = true; leaveEdit({ name: "detail", id: draft.id }); showToast(t("saved")); } // Saved: show the question and "Sparat! ✓".
    else if (result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(result)); // Other problem: explain, keep her typing.
  }).then(() => { // After the attempt, whatever happened:
    if (saved || !state.data) return; // Saved, or logged out: nothing to undo.
    if (before) { for (const key of Object.keys(topic)) delete topic[key]; Object.assign(topic, before); } // Existing: restore the old version exactly.
    else state.data.topics = state.data.topics.filter((item) => item !== topic); // New: remove it again.
  }); // End of the save.
} // End of saveDraft.

function deleteTopic(topic) { // Deletes a question after she confirmed: how does she remove one?
  const index = state.data.topics.indexOf(topic); // Where it is, to put it back if saving fails.
  state.data.topics.splice(index, 1); // Remove it.
  let saved = false; // Becomes true only when GitHub confirms.
  runBusy(async () => { // Save with buttons paused.
    const result = await saveAnswers(t("commitDelete") + (topic.title || topic.id)); // Upload with a note.
    if (result === "ok") { saved = true; state.leaving = { name: "list" }; history.back(); showToast(t("deleted")); } // Gone: step back to the list (like the back button) with "Borttaget ✓".
    else if (result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(result)); // Other problem: explain.
  }).then(() => { // After the attempt:
    if (saved || !state.data) return; // Done, or logged out.
    if (!state.data.topics.includes(topic)) state.data.topics.splice(index, 0, topic); // Not saved: put it back where it was.
    state.confirmDelete = false; // Close the question box.
    render(); // Redraw.
  }); // End of the delete.
} // End of deleteTopic.

// ---------- Logging in and out, starting up ----------

function logout(message) { // Forgets the key on this phone and shows login: how does she log out, or get sent back?
  localStorage.removeItem(TOKEN_KEY); // Delete the saved key.
  Object.assign(state, { token: "", data: null, sha: "", fixed: null, draft: null, view: { name: "list" }, testResult: null }); // Forget everything loaded.
  renderLogin(message); // Show login, with the reason if there is one.
} // End of logout.

async function login() { // Checks a pasted key by loading the answers with it: is the key good?
  const token = $("token-input").value.trim(); // The pasted key, without stray spaces.
  if (!token) { renderLogin(t("enterKey")); return; } // Empty box: ask her to paste it.
  state.token = token; // Use this key.
  if (await loadAll()) { localStorage.setItem(TOKEN_KEY, token); history.replaceState({ name: "list" }, ""); go({ name: "list" }, { push: false }); } // Good key: remember it and show the list.
} // End of login.

async function startUp() { // Loads everything when the page opens with a saved key: is she ready to go?
  if (await loadAll()) { history.replaceState({ name: "list" }, ""); go({ name: "list" }, { push: false }); } // Loaded: show the list.
} // End of startUp.

history.scrollRestoration = "manual"; // The page decides where to scroll after going back, not the browser: does every screen start at its top?

window.addEventListener("popstate", (event) => { // The phone's back button (or our back buttons) was used: where should she go?
  const target = event.state || { name: "list" }; // The screen to go back to.
  if (!state.data) return; // Not logged in: nothing to do.
  if (state.leaving) { // We're leaving the editor on purpose.
    const after = state.leaving; // Where we meant to go.
    state.leaving = null; // Done with that.
    const same = after.name === target.name && after.id === target.id; // Is that the screen we've landed on?
    go(after, { push: !same, keepNotice: true }); // Go there, adding a back step only if it's a new screen.
    return; // Handled.
  } // End of leaving.
  if (state.view.name === "edit" && isDirty()) { // Back pressed while editing with unsaved changes.
    history.pushState(state.view, ""); // Stay on the editor.
    state.confirmCancel = true; // Ask whether to throw the changes away.
    render(); // Show the question.
    window.scrollTo(0, 0); // At the top.
    return; // Wait for her answer.
  } // End of the unsaved check.
  if (state.view.name === "edit") state.draft = null; // Leaving the editor with nothing changed.
  go(target, { push: false }); // Show the earlier screen.
}); // End of the back button handling.

window.addEventListener("beforeunload", (event) => { if (isDirty()) event.preventDefault(); }); // Warn before closing the page with unsaved changes: will her typing be lost?

$("lang-button").addEventListener("click", () => { // Language link tapped.
  state.lang = state.lang === "sv" ? "en" : "sv"; // Switch.
  localStorage.setItem(LANG_KEY, state.lang); // Remember it.
  if (state.data) render(); else renderLogin(); // Redraw in the new language.
}); // End of the language link.

$("logout-button").addEventListener("click", () => logout()); // Log-out link tapped.

if (state.token) runBusy(startUp); // Key already saved on this phone: go straight in.
else logout(); // No key yet: show login.
