// Reply editor for Latoya's mail bot: reads answers.json from the private GitHub repo, shows each topic as a card, and saves her changes back. What does this file do?
"use strict"; // Makes the browser stricter about mistakes in this code: will typos show up as errors instead of silently misbehaving?

const CONFIG = { owner: "Austinham", repo: "latoya-mail-bot", path: "answers.json", branch: "main" }; // Which GitHub repo, file and branch hold the answers: where are the bot's replies stored?
const API = "https://api.github.com"; // GitHub's address for programs: where do we send our requests?
const FILE_URL = `/repos/${CONFIG.owner}/${CONFIG.repo}/contents/${CONFIG.path}`; // The address of answers.json inside GitHub's API: which file do we read and write?
const TOKEN_KEY = "latoyaEditor.token"; // Name under which the login key is remembered on this phone: where is the key kept?
const LANG_KEY = "latoyaEditor.lang"; // Name under which the chosen page language is remembered: which language did she pick last time?
const MIN_KEYWORD_LENGTH = 3; // Shortest allowed keyword; shorter ones match far too many emails: how short is too short?
const BLOCKED_WORDS = [ // Everyday words found in almost every email; as a trigger word, the bot would reply to nearly everything: which words are too common to use alone?
  "hej", "hejsan", "hallå", "tack", "tackar", "tid", "tider", "mvh", "hälsningar", "hälsning", // Swedish greetings, thanks, sign-offs and "time".
  "och", "jag", "du", "ni", "vi", "är", "har", "kan", "vill", "mejl", "mail", "fråga", "undrar", // Swedish filler words found in any question.
  "hi", "hey", "hello", "thanks", "thank", "regards", "time", "email", "question", // English greetings, thanks, sign-offs and "time".
  "the", "and", "you", "can", "please", "want", "have", // English filler words found in any question.
]; // End of the blocked words. Longer phrases that contain them, like "ledig tid" or "tid hos", are still allowed.

const QUICK_LINKS = [ // Links she uses often, offered as one-tap buttons while editing: which links does she need most?
  { label: "Bokadirekt", url: "https://www.bokadirekt.se/places/latoya-har-skonhet-59717" }, // The salon's booking page.
  { label: "Priser", url: "https://latoya.se/priser/" }, // The price list.
  { label: "Utbildning", url: "https://latoya.se/utbildning/" }, // The courses page.
]; // End of the quick links.

const TEXT = { // Every word the page shows, in Swedish and English: what does each button and message say?
  sv: { // Swedish texts.
    appTitle: "Mejlbotens svar", // Page heading.
    logout: "Logga ut", // Log-out button.
    loginTitle: "Logga in", // Login screen heading.
    loginHelp: "Klistra in din nyckel. Du behöver bara göra det en gång på den här telefonen.", // Login explanation.
    tokenLabel: "Nyckel", // Label above the key box.
    loginButton: "Logga in", // Login button.
    intro: "Varje kort är en typ av fråga. När ett kundmejl innehåller något av orden svarar boten med texten. \"Hej! Tack för ditt mejl.\" och signaturen läggs till automatiskt.", // How cards work.
    safetyNote: "Klagomål och frågor om chefen eller pengar tillbaka går alltid till dig, oavsett vad som står här.", // Complaints always reach her.
    addTopic: "+ Lägg till ny fråga", // Add-topic button.
    untitled: "(namnlös)", // Shown when a card has no name.
    titleLabel: "Namn på frågan", // Label for the card name box.
    keywords: "Ord som gör att boten svarar", // Label for the trigger words.
    keywordsHint: "Skriv orden med komma emellan, t.ex. boka, bokning, book. Ett ord räcker att börja med: \"pris\" hittar även \"priser\".", // How to type keywords.
    replySv: "Svar på svenska", // Label for the Swedish reply.
    replyEn: "Svar på engelska", // Label for the English reply.
    links: "Länkar i svaret", // Label for the links list.
    noLinks: "Inga länkar.", // Shown when a reply has no links.
    insertLink: "Lägg in länk:", // Text before the quick-link buttons.
    edit: "Ändra", // Edit button.
    delete: "Ta bort", // Delete button.
    save: "Spara", // Save button.
    cancel: "Avbryt", // Cancel button.
    bookingNote: "Om kunden nämner Latoya, Cintia eller Rosemary skickar boten den personens egen bokningslänk i stället för den här texten.", // Special booking rule.
    cancelNote: "När någon vill avboka eller flytta en tid skickas bara det här svaret, inte bokningssvaret.", // Special cancel rule.
    confirmDelete: "Ta bort frågan \"{title}\"? Boten slutar då svara på den.", // Delete confirmation question.
    loading: "Hämtar svaren …", // Shown while loading.
    saving: "Sparar …", // Shown while saving.
    saved: "Sparat! Boten använder det nya svaret nästa gång den kollar mejlen.", // Shown after a save.
    deleted: "Borttaget.", // Shown after a delete.
    enterToken: "Klistra in nyckeln först.", // Shown when the key box is empty.
    badToken: "Din nyckel har gått ut eller fungerar inte längre. Be Austin om en ny nyckel och klistra in den här nedanför. Inget av det du sparat tidigare har försvunnit.", // Expired, deleted or wrongly pasted key.
    commonWords: "Det här går inte att använda som ord för boten: {words}. Sådana ord finns i nästan alla mejl (folk skriver \"Hej\", \"Tack\" och \"tid\" hela tiden), så boten skulle svara på nästan allt med det här svaret. Välj ord som bara används när någon frågar just om det här, t.ex. \"presentkort\" i stället för \"tack\". Längre uttryck som \"ledig tid\" går bra.", // Why everyday words are blocked.
    noAccess: "Nyckeln har inte tillgång till svaren. Be Austin kolla den.", // Key can't see the repo.
    noWrite: "Nyckeln får läsa men inte spara. Be Austin ge den rätt att skriva.", // Key is read-only.
    conflict: "Svaren ändrades någon annanstans samtidigt. Kopiera din text, ladda om sidan och försök igen.", // Someone else saved first.
    loadFailed: "Kunde inte hämta svaren", // Loading failed.
    saveFailed: "Kunde inte spara. Försök igen om en stund.", // Saving failed.
    networkError: "Ingen kontakt med GitHub. Kolla internet och försök igen.", // No internet.
    needTitle: "Skriv ett namn på frågan.", // Missing name.
    needKeywords: "Skriv minst ett ord som gör att boten svarar.", // Missing keywords.
    shortKeywords: "De här orden är för korta och skulle matcha för många mejl: ", // Too-short keywords.
    needBoth: "Skriv svaret på både svenska och engelska.", // Missing a language.
    noTopics: "Inga frågor ännu. Tryck på knappen nedan för att lägga till en.", // Empty list.
    unsaved: "Du har ändringar som inte är sparade.", // Leaving with unsaved changes.
    newCommit: "Ny fråga: ", // Start of the save note for a new topic.
    editCommit: "Ändrat svar: ", // Start of the save note for an edit.
    deleteCommit: "Tog bort fråga: ", // Start of the save note for a delete.
  }, // End of Swedish.
  en: { // English texts, same keys.
    appTitle: "Mail bot replies", // Page heading.
    logout: "Log out", // Log-out button.
    loginTitle: "Log in", // Login screen heading.
    loginHelp: "Paste your key. You only need to do this once on this phone.", // Login explanation.
    tokenLabel: "Key", // Label above the key box.
    loginButton: "Log in", // Login button.
    intro: "Each card is one kind of question. When a customer email contains one of the words, the bot replies with the text. \"Hi! Thanks for your email.\" and the signature are added automatically.", // How cards work.
    safetyNote: "Complaints and requests for the manager or a refund always come to you, whatever is written here.", // Complaints always reach her.
    addTopic: "+ Add a new question", // Add-topic button.
    untitled: "(no name)", // Shown when a card has no name.
    titleLabel: "Name of the question", // Label for the card name box.
    keywords: "Words that make the bot reply", // Label for the trigger words.
    keywordsHint: "Separate words with commas, e.g. boka, bokning, book. The start of a word is enough: \"pris\" also finds \"priser\".", // How to type keywords.
    replySv: "Reply in Swedish", // Label for the Swedish reply.
    replyEn: "Reply in English", // Label for the English reply.
    links: "Links in the reply", // Label for the links list.
    noLinks: "No links.", // Shown when a reply has no links.
    insertLink: "Insert link:", // Text before the quick-link buttons.
    edit: "Edit", // Edit button.
    delete: "Delete", // Delete button.
    save: "Save", // Save button.
    cancel: "Cancel", // Cancel button.
    bookingNote: "If the customer names Latoya, Cintia or Rosemary, the bot sends that person's own booking link instead of this text.", // Special booking rule.
    cancelNote: "When someone wants to cancel or move a time, only this reply is sent, not the booking reply.", // Special cancel rule.
    confirmDelete: "Delete the question \"{title}\"? The bot will stop answering it.", // Delete confirmation question.
    loading: "Loading the replies …", // Shown while loading.
    saving: "Saving …", // Shown while saving.
    saved: "Saved! The bot uses the new reply next time it checks the email.", // Shown after a save.
    deleted: "Deleted.", // Shown after a delete.
    enterToken: "Paste the key first.", // Shown when the key box is empty.
    badToken: "Your key has expired or no longer works. Ask Austin for a new key and paste it below. Nothing you saved before has been lost.", // Expired, deleted or wrongly pasted key.
    commonWords: "These can't be used as trigger words: {words}. Words like these are in almost every email (people write \"Hi\", \"Thanks\" and \"time\" all the time), so the bot would send this reply to nearly everything. Pick words that are only used when someone asks about this exact thing, e.g. \"gift card\" instead of \"thanks\". Longer phrases like \"available time\" are fine.", // Why everyday words are blocked.
    noAccess: "The key can't reach the replies. Ask Austin to check it.", // Key can't see the repo.
    noWrite: "The key can read but not save. Ask Austin to give it write access.", // Key is read-only.
    conflict: "The replies were changed somewhere else at the same time. Copy your text, reload the page and try again.", // Someone else saved first.
    loadFailed: "Couldn't load the replies", // Loading failed.
    saveFailed: "Couldn't save. Please try again in a moment.", // Saving failed.
    networkError: "Can't reach GitHub. Check the internet and try again.", // No internet.
    needTitle: "Give the question a name.", // Missing name.
    needKeywords: "Add at least one word that makes the bot reply.", // Missing keywords.
    shortKeywords: "These words are too short and would match too many emails: ", // Too-short keywords.
    needBoth: "Write the reply in both Swedish and English.", // Missing a language.
    noTopics: "No questions yet. Tap the button below to add one.", // Empty list.
    unsaved: "You have unsaved changes.", // Leaving with unsaved changes.
    newCommit: "New question: ", // Start of the save note for a new topic.
    editCommit: "Edited reply: ", // Start of the save note for an edit.
    deleteCommit: "Deleted question: ", // Start of the save note for a delete.
  }, // End of English.
}; // End of the texts.

const state = { // Everything the page needs to remember while it's open: what's the current situation?
  token: localStorage.getItem(TOKEN_KEY) || "", // The login key saved on this phone, if any: is she already logged in?
  lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "sv", // The chosen page language, Swedish by default: which language should the page use?
  data: null, // The whole answers.json content once loaded: what are the current answers?
  sha: "", // GitHub's fingerprint of the file we loaded; saving needs it so we never overwrite someone else's newer change: which version did we start from?
  editingId: null, // The id of the card open for editing, or null: is a card being edited?
  newId: null, // The id of a just-added card that hasn't been saved yet: is the open card brand new?
  busy: false, // True while talking to GitHub: should buttons wait?
}; // End of the remembered state.

const $ = (id) => document.getElementById(id); // Short helper to find an element by its id: where is that part of the page?
const t = (key) => TEXT[state.lang][key]; // Short helper to get a text in the current language: what does this label say?

function el(tag, className, text) { // Builds one page element safely: how do we make a new piece of the page?
  const node = document.createElement(tag); // Create the element, e.g. a paragraph or button.
  if (className) node.className = className; // Give it a style class if asked: how should it look?
  if (text !== undefined) node.textContent = text; // Put text in as plain text, never as code, so nothing typed can run as a script: is the text safe?
  return node; // Hand back the new element.
} // End of el.

function showStatus(message, isError) { // Shows a message at the top of the page: what just happened?
  const box = $("status"); // The message box.
  box.textContent = message || ""; // Put the message in as plain text.
  box.classList.toggle("error", Boolean(isError)); // Red for problems, green otherwise: is it good or bad news?
  box.hidden = !message; // Hide the box when there's nothing to say.
  if (message) box.scrollIntoView({ block: "nearest", behavior: "smooth" }); // Scroll so she sees it: will she notice the message?
} // End of showStatus.

function utf8ToBase64(text) { // GitHub wants file contents in base64; this keeps å, ä, ö intact: how do we pack the text for GitHub?
  const bytes = new TextEncoder().encode(text); // Turn the text into UTF-8 bytes.
  let binary = ""; // Build a byte string, one character per byte.
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); }); // Add each byte as a character.
  return btoa(binary); // Convert the byte string to base64.
} // End of utf8ToBase64.

function base64ToUtf8(base64) { // The reverse: unpacks GitHub's base64 into readable text: what does the file say?
  const binary = atob(base64.replace(/\s/g, "")); // Remove the line breaks GitHub adds, then decode base64 to a byte string.
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0)); // Turn the byte string into real bytes.
  return new TextDecoder("utf-8").decode(bytes); // Read the bytes as UTF-8 text.
} // End of base64ToUtf8.

async function github(path, options = {}) { // Sends one request to GitHub with the login key: how do we talk to GitHub?
  const headers = { // Extra information sent with every request.
    Accept: "application/vnd.github+json", // Ask for GitHub's normal data format.
    Authorization: "Bearer " + state.token, // The login key: are we allowed in?
    "X-GitHub-Api-Version": "2022-11-28", // Pin GitHub's API version so it doesn't change under us.
  }; // End of the headers.
  if (options.body) headers["Content-Type"] = "application/json"; // When sending data, say it's JSON.
  return fetch(API + path, { ...options, headers, cache: "no-store" }); // Send it, never using an old cached copy: what did GitHub answer?
} // End of github.

async function loadAnswers() { // Downloads answers.json from the repo: what are the current answers?
  showStatus(t("loading")); // Tell her it's loading.
  const response = await github(FILE_URL + "?ref=" + encodeURIComponent(CONFIG.branch)); // Ask GitHub for the file on the main branch.
  if (response.status === 401) { logout(t("badToken"), true); return false; } // Key wrong or expired: send her back to login.
  if (response.status === 403 || response.status === 404) { logout(t("noAccess"), true); return false; } // Key can't see the repo or file: back to login.
  if (!response.ok) { showStatus(t("loadFailed") + " (" + response.status + ")", true); return false; } // Any other problem: show it.
  const file = await response.json(); // GitHub's answer, with the file inside.
  state.data = JSON.parse(base64ToUtf8(file.content)); // Unpack and read the answers.
  if (!Array.isArray(state.data.topics)) state.data.topics = []; // If the list is missing, start an empty one: is there a topics list?
  state.sha = file.sha; // Remember which version we loaded.
  showStatus(""); // Clear the "loading" message.
  return true; // Loaded fine.
} // End of loadAnswers.

async function saveAnswers(message) { // Uploads the changed answers.json as a new version in the repo: how do her changes reach the bot?
  const content = JSON.stringify(state.data, null, 2) + "\n"; // Write the answers as tidy JSON, always valid since the browser builds it: what will the file say?
  const body = JSON.stringify({ message, content: utf8ToBase64(content), sha: state.sha, branch: CONFIG.branch }); // What GitHub needs: a note, the file, the version we started from, the branch.
  const response = await github(FILE_URL, { method: "PUT", body }); // Send the new version.
  if (response.ok) { state.sha = (await response.json()).content.sha; return "ok"; } // Saved: remember the new version.
  if (response.status === 409) return "conflict"; // Someone saved a newer version first: we must not overwrite it.
  if (response.status === 401) return "badToken"; // Key stopped working.
  if (response.status === 403 || response.status === 404) return "noWrite"; // Key may read but not write.
  return "failed"; // Any other problem.
} // End of saveAnswers.

function reportSaveProblem(result) { // Turns a failed save into a clear message: what went wrong?
  if (result === "badToken") { logout(t("badToken"), true); return; } // Key broken: back to login.
  showStatus(t(result === "conflict" ? "conflict" : result === "noWrite" ? "noWrite" : "saveFailed"), true); // Show the matching message in red.
} // End of reportSaveProblem.

async function runBusy(task) { // Runs a GitHub job with buttons paused, catching lost internet: how do we stop double taps?
  if (state.busy) return; // Already working: ignore extra taps.
  state.busy = true; // Mark as busy.
  document.querySelectorAll("button").forEach((button) => { button.disabled = true; }); // Grey out every button.
  try { // Try the job.
    await task(); // Do the job.
  } catch (error) { // Something failed, usually no internet.
    console.error(error); // Keep the technical detail for Austin in the browser console.
    showStatus(t("networkError"), true); // Show a plain message.
  } finally { // Whatever happened:
    state.busy = false; // No longer busy.
    document.querySelectorAll("button").forEach((button) => { button.disabled = false; }); // Buttons work again.
  } // End of the try.
} // End of runBusy.

function findLinks(text) { // Picks the web links out of a reply: which links will the customer get?
  const found = (text.match(/https?:\/\/[^\s<>"]+/g) || []).map((url) => url.replace(/[.,;:!?)]+$/, "")); // Find http(s) links and trim punctuation stuck to the end.
  return [...new Set(found)]; // Remove duplicates.
} // End of findLinks.

function viewCard(topic) { // Builds a read-only card for one topic: what does this topic currently say?
  const card = el("article", "card"); // The card itself.
  card.append(el("h2", null, topic.title || t("untitled"))); // The topic's name.
  card.append(el("span", "label", t("keywords"))); // Heading for the trigger words.
  const chips = el("div", "chips"); // Box for the keyword bubbles.
  (topic.keywords || []).forEach((word) => chips.append(el("span", "chip", word))); // One bubble per keyword.
  card.append(chips); // Add the bubbles to the card.
  card.append(el("span", "label", t("replySv")), el("p", "reply", topic.answer?.sv || "")); // Swedish reply with its line breaks.
  card.append(el("span", "label", t("replyEn")), el("p", "reply", topic.answer?.en || "")); // English reply.
  card.append(el("span", "label", t("links"))); // Heading for the links.
  const links = findLinks((topic.answer?.sv || "") + " " + (topic.answer?.en || "")); // Every link in either reply.
  if (links.length === 0) card.append(el("p", "hint", t("noLinks"))); // No links: say so.
  else { // There are links: list them so she can tap and check each one.
    const list = el("ul", "links"); // The list.
    links.forEach((url) => { // One line per link.
      const anchor = el("a", null, url); // The link text is the address itself.
      anchor.href = url; // Where it goes; only http(s) addresses reach here.
      anchor.target = "_blank"; // Open in a new tab so the editor stays open.
      anchor.rel = "noopener noreferrer"; // The opened site can't control or see this page.
      const item = el("li"); // The list line.
      item.append(anchor); // Put the link in the line.
      list.append(item); // Add the line to the list.
    }); // End of the links.
    card.append(list); // Add the list to the card.
  } // End of the links part.
  addNote(card, topic); // Add the special-rule note for booking or cancel, if any.
  if (!state.editingId) { // Only show buttons when no other card is open, so she edits one thing at a time.
    const row = el("div", "row"); // Row for the buttons.
    const editButton = el("button", "primary", t("edit")); // Edit button.
    editButton.type = "button"; // A plain button, not a form submit.
    editButton.addEventListener("click", () => openEditor(topic.id)); // Tap: open this card for editing.
    const deleteButton = el("button", "danger", t("delete")); // Delete button.
    deleteButton.type = "button"; // A plain button.
    deleteButton.addEventListener("click", () => deleteTopic(topic)); // Tap: delete this topic.
    row.append(editButton, deleteButton); // Put both buttons in the row.
    card.append(row); // Add the row to the card.
  } // End of the buttons.
  return card; // Hand back the finished card.
} // End of viewCard.

function addNote(card, topic) { // Adds a yellow note for topics the bot treats specially: does a hidden rule apply here?
  const key = topic.id === "booking" ? "bookingNote" : topic.id === "cancel" ? "cancelNote" : null; // Which note, if any.
  if (key) card.append(el("p", "note", t(key))); // Add it.
} // End of addNote.

function field(card, labelText, input, hintText) { // Adds a labelled input box to a card: how is each edit box laid out?
  input.id = "field-" + card.childElementCount; // A unique id so the label is linked to the box.
  const label = el("label", null, labelText); // The label above the box.
  label.htmlFor = input.id; // Tapping the label focuses the box.
  card.append(label, input); // Add label and box.
  if (hintText) card.append(el("p", "hint", hintText)); // Add a hint under it if there is one.
  return input; // Hand back the box so its value can be read later.
} // End of field.

function insertAtCursor(textarea, url) { // Puts a link where she is typing: how does a quick-link button work?
  const start = textarea.selectionStart; // Where the cursor or selection starts.
  const before = textarea.value.slice(0, start); // The text before the cursor.
  const spacer = before && !/\s$/.test(before) ? " " : ""; // Add a space if the link would stick to the previous word.
  textarea.setRangeText(spacer + url, start, textarea.selectionEnd, "end"); // Insert the link and move the cursor after it.
  textarea.focus(); // Keep typing in the same box.
} // End of insertAtCursor.

function quickLinkRow(textarea) { // Builds the row of one-tap link buttons under a reply box: which links can she drop in?
  const row = el("div", "insert-row"); // The row.
  row.append(el("span", "hint", t("insertLink"))); // The "Insert link:" text.
  QUICK_LINKS.forEach((link) => { // One button per common link.
    const button = el("button", "chip-button", "+ " + link.label); // The button, e.g. "+ Priser".
    button.type = "button"; // A plain button.
    button.addEventListener("click", () => insertAtCursor(textarea, link.url)); // Tap: insert that link.
    row.append(button); // Add it to the row.
  }); // End of the buttons.
  return row; // Hand back the row.
} // End of quickLinkRow.

function editCard(topic) { // Builds the editable version of a card: how does she change this topic?
  const card = el("article", "card editing"); // The card, outlined so she sees which one is open.
  const title = field(card, t("titleLabel"), el("input")); // Box for the topic's name.
  title.value = topic.title || ""; // Fill in the current name.
  const keywords = field(card, t("keywords"), el("input"), t("keywordsHint")); // Box for the trigger words.
  keywords.value = (topic.keywords || []).join(", "); // Show current keywords with commas between.
  keywords.autocapitalize = "off"; // Don't capitalise the first letter on phones: keywords are lowercase.
  const sv = field(card, t("replySv"), el("textarea")); // Big box for the Swedish reply.
  sv.value = topic.answer?.sv || ""; // Fill in the current Swedish reply.
  card.append(quickLinkRow(sv)); // Link buttons under the Swedish box.
  const en = field(card, t("replyEn"), el("textarea")); // Big box for the English reply.
  en.value = topic.answer?.en || ""; // Fill in the current English reply.
  card.append(quickLinkRow(en)); // Link buttons under the English box.
  addNote(card, topic); // Show the special-rule note while editing too.
  const row = el("div", "row"); // Row for Save and Cancel.
  const saveButton = el("button", "primary", t("save")); // Save button.
  saveButton.type = "button"; // A plain button.
  saveButton.addEventListener("click", () => saveTopic(topic, { title, keywords, sv, en })); // Tap: check and save.
  const cancelButton = el("button", null, t("cancel")); // Cancel button.
  cancelButton.type = "button"; // A plain button.
  cancelButton.addEventListener("click", () => closeEditor(topic)); // Tap: close without saving.
  row.append(saveButton, cancelButton); // Put both in the row.
  card.append(row); // Add the row to the card.
  return card; // Hand back the finished edit card.
} // End of editCard.

function renderTopics() { // Redraws all the cards from the current answers: what should the list show now?
  const box = $("topics"); // The box that holds the cards.
  box.replaceChildren(); // Remove the old cards.
  state.data.topics.forEach((topic) => box.append(topic.id === state.editingId ? editCard(topic) : viewCard(topic))); // Edit card for the open one, read-only for the rest.
  if (state.data.topics.length === 0) box.append(el("p", "help", t("noTopics"))); // Empty list: explain what to do.
  $("add-button").hidden = Boolean(state.editingId); // Hide "Add" while a card is open.
} // End of renderTopics.

function openEditor(id) { // Opens one card for editing: which card does she want to change?
  state.editingId = id; // Remember which card is open.
  showStatus(""); // Clear old messages.
  renderTopics(); // Redraw so that card becomes editable.
  const input = document.querySelector(".card.editing input"); // The first box in the open card.
  input.scrollIntoView({ block: "center", behavior: "smooth" }); // Scroll it into view.
  input.focus({ preventScroll: true }); // Put the cursor there.
} // End of openEditor.

function closeEditor(topic) { // Closes the open card without saving: what if she changes her mind?
  if (state.newId === topic.id) state.data.topics = state.data.topics.filter((item) => item !== topic); // A new, never-saved card is thrown away.
  state.editingId = null; // No card is open.
  state.newId = null; // No new card pending.
  showStatus(""); // Clear messages.
  renderTopics(); // Redraw the read-only cards.
} // End of closeEditor.

function addTopic() { // Adds a new empty card and opens it: how does she create a new kind of question?
  const id = "topic-" + Date.now().toString(36); // A unique id the bot uses internally, based on the time.
  state.data.topics.push({ id, title: "", keywords: [], answer: { sv: "", en: "" } }); // Add an empty topic at the end.
  state.newId = id; // Remember it's new, so Cancel removes it.
  openEditor(id); // Open it for editing.
} // End of addTopic.

function readForm(fields) { // Reads and cleans what she typed: what are the new values?
  const keywords = fields.keywords.value.split(/[,\n]/).map((word) => word.trim().toLowerCase()).filter(Boolean); // Split at commas, trim, lowercase, drop blanks.
  return { // The cleaned values.
    title: fields.title.value.trim(), // Name without extra spaces.
    keywords: [...new Set(keywords)], // Keywords without duplicates.
    sv: fields.sv.value.trim(), // Swedish reply without extra spaces at the ends.
    en: fields.en.value.trim(), // English reply without extra spaces at the ends.
  }; // End of the values.
} // End of readForm.

function checkForm(values) { // Checks the values before saving: is anything missing or risky?
  if (!values.title) return t("needTitle"); // No name.
  if (values.keywords.length === 0) return t("needKeywords"); // No keywords.
  const common = values.keywords.filter((word) => BLOCKED_WORDS.includes(word)); // Keywords that are everyday words found in almost every email; checked first because it gives the clearest explanation.
  if (common.length) return t("commonWords").replace("{words}", common.map((word) => "\"" + word + "\"").join(", ")); // Name them and explain why they can't be used.
  const short = values.keywords.filter((word) => word.length < MIN_KEYWORD_LENGTH); // Keywords that are too short.
  if (short.length) return t("shortKeywords") + short.join(", "); // Name them.
  if (!values.sv || !values.en) return t("needBoth"); // A language is missing; the bot skips such topics.
  return ""; // All fine.
} // End of checkForm.

function saveTopic(topic, fields) { // Checks and saves one edited card: how does an edit reach the repo?
  const values = readForm(fields); // What she typed, cleaned.
  const problem = checkForm(values); // Anything wrong?
  if (problem) { showStatus(problem, true); return; } // Yes: explain and keep the card open.
  const before = JSON.parse(JSON.stringify(topic)); // A copy of the old version, to undo if saving fails.
  const isNew = state.newId === topic.id; // Is this a brand-new topic?
  topic.title = values.title; // Put in the new name.
  topic.keywords = values.keywords; // Put in the new keywords.
  topic.answer = { sv: values.sv, en: values.en }; // Put in the new replies.
  let saved = false; // Becomes true only when GitHub confirms the save: did it really get saved?
  runBusy(async () => { // Save with buttons paused.
    showStatus(t("saving")); // Tell her it's saving.
    const result = await saveAnswers(t(isNew ? "newCommit" : "editCommit") + values.title); // Upload, with a note saying what changed.
    if (result === "ok") { // Saved.
      saved = true; // Mark it as really saved.
      state.editingId = null; // Close the card.
      state.newId = null; // It's no longer new.
      renderTopics(); // Redraw.
      showStatus(t("saved")); // Confirm.
    } else reportSaveProblem(result); // Not saved: explain what went wrong.
  }).then(() => { if (!saved) Object.assign(topic, before); }); // Not saved for any reason, even lost internet: undo in memory; her typing stays in the open boxes.
} // End of saveTopic.

function deleteTopic(topic) { // Deletes one card after asking: how does she remove a question?
  if (!window.confirm(t("confirmDelete").replace("{title}", topic.title || t("untitled")))) return; // Ask first; stop if she says no.
  const index = state.data.topics.indexOf(topic); // Where the card is in the list, to put it back if saving fails.
  state.data.topics.splice(index, 1); // Remove it.
  let saved = false; // Becomes true only when GitHub confirms the delete: is it really gone?
  runBusy(async () => { // Save with buttons paused.
    showStatus(t("saving")); // Tell her it's saving.
    const result = await saveAnswers(t("deleteCommit") + (topic.title || topic.id)); // Upload, with a note saying what was removed.
    if (result === "ok") { saved = true; showStatus(t("deleted")); } // Done: confirm.
    else reportSaveProblem(result); // Failed: explain.
  }).then(() => { // After the attempt, whatever happened:
    if (!saved && state.data && !state.data.topics.includes(topic)) state.data.topics.splice(index, 0, topic); // Not saved, even lost internet: put the card back where it was.
    if (state.data) renderTopics(); // Redraw, unless she was logged out.
  }); // End of the save.
} // End of deleteTopic.

function showEditor() { // Switches to the editing screen: what does she see after logging in?
  $("login-view").hidden = true; // Hide login.
  $("editor-view").hidden = false; // Show the cards.
  $("logout-button").hidden = false; // Show "Log out".
  renderTopics(); // Draw the cards.
} // End of showEditor.

function logout(message, isError) { // Forgets the key on this phone and shows login: how does she log out, or get sent back?
  localStorage.removeItem(TOKEN_KEY); // Delete the saved key.
  Object.assign(state, { token: "", data: null, sha: "", editingId: null, newId: null }); // Forget everything loaded.
  $("editor-view").hidden = true; // Hide the cards.
  $("logout-button").hidden = true; // Hide "Log out".
  $("login-view").hidden = false; // Show login.
  showStatus(message || "", isError); // Explain why, if there's a reason.
} // End of logout.

async function login() { // Checks a pasted key by loading the answers with it: is the key good?
  const token = $("token-input").value.trim(); // The pasted key, without stray spaces.
  if (!token) { showStatus(t("enterToken"), true); return; } // Empty box: ask her to paste it.
  state.token = token; // Use this key for the request.
  if (await loadAnswers()) { // Loading worked, so the key is good.
    localStorage.setItem(TOKEN_KEY, token); // Remember it on this phone so she stays logged in.
    $("token-input").value = ""; // Clear the box.
    showEditor(); // Go to the cards.
  } // End of the check.
} // End of login.

function applyLanguage() { // Puts every label in the chosen language: how does the language button work?
  document.documentElement.lang = state.lang; // Tell the browser the page language.
  document.querySelectorAll("[data-text]").forEach((node) => { node.textContent = t(node.dataset.text); }); // Swap each labelled text.
  $("lang-button").textContent = state.lang === "sv" ? "English" : "Svenska"; // The button offers the other language.
  if (state.data && !state.editingId) renderTopics(); // Redraw the cards, but never while editing so her typing isn't lost.
} // End of applyLanguage.

function start() { // Wires up the page when it opens: what happens on first load?
  applyLanguage(); // Set the labels.
  $("lang-button").addEventListener("click", () => { // Language button tapped.
    state.lang = state.lang === "sv" ? "en" : "sv"; // Switch language.
    localStorage.setItem(LANG_KEY, state.lang); // Remember the choice.
    applyLanguage(); // Update the labels.
  }); // End of the language button.
  $("logout-button").addEventListener("click", () => logout()); // Log-out button tapped.
  $("login-button").addEventListener("click", () => runBusy(login)); // Login button tapped.
  $("token-input").addEventListener("keydown", (event) => { if (event.key === "Enter") runBusy(login); }); // Enter in the key box also logs in.
  $("add-button").addEventListener("click", addTopic); // Add button tapped.
  window.addEventListener("beforeunload", (event) => { if (state.editingId) event.preventDefault(); }); // Warn before leaving with a card still open: will unsaved text be lost?
  if (state.token) runBusy(async () => { if (await loadAnswers()) showEditor(); }); // Key already saved: go straight to the cards.
  else $("login-view").hidden = false; // No key yet: show login.
} // End of start.

start(); // Run the setup now: the page is ready.
