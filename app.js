// Reply editor for Latoya's mail bot: shows each kind of question as a short conversation, lets her test the bot, and saves her changes to answers.json and settings.json on her laptop, through the small server there (editor_server.py), behind her PIN. It never talks to anything but that laptop. What does this file do?
"use strict"; // Makes the browser stricter about mistakes in this code: will typos show up as errors instead of silently misbehaving?

const CONFIG = { answersPath: "answers.json", fixedPath: "fixed.json", settingsPath: "settings.json", servicesPath: "services.json" }; // The files on the laptop that hold the bot's texts and settings: which files does the editor read and write?
const API = "/api"; // The laptop's own address for the editor's data, on the same server as this page: where do we send our requests?
const LANG_KEY = "latoyaEditor.lang"; // Name under which the chosen page language is remembered: which language did she pick last time?
const MIN_KEYWORD_LENGTH = 3; // Shortest allowed trigger word; shorter ones match far too many emails: how short is too short?
const STEP_COUNT = 4; // Editing has four steps: name, words, Swedish reply, English reply: how many steps are there?
const TYPING_MS = 700; // How long the "bot is writing" dots show before a test answer appears: how long is the pause?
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
  { label: "Kontaktsidan", url: "https://latoya.se/kontakt/" }, // The contact page with the address.
]; // End of the named links.
const ICON_SHAPES = { // Thin line icons, drawn on a 24×24 grid: lines ("d"), circles ("c": x, y, radius) and rectangles ("r": x, y, width, height, rounding). Which shapes make each icon?
  calendar: { r: [[3, 5, 18, 16, 2]], d: ["M3 10h18", "M8 3v4", "M16 3v4"] }, // A calendar page, for booking.
  tag: { d: ["M20.6 13.4l-7.2 7.2a1.5 1.5 0 0 1-2.1 0L3 12.3V3h9.3l8.3 8.3a1.5 1.5 0 0 1 0 2.1z"], c: [[7.5, 7.5, 1.3]] }, // A price tag, for prices.
  refresh: { d: ["M20 11a8 8 0 0 0-14.3-4.9L4 8", "M4 3v5h5", "M4 13a8 8 0 0 0 14.3 4.9L20 16", "M20 21v-5h-5"] }, // Two turning arrows, for moving a time.
  pin: { d: ["M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"], c: [[12, 9.5, 2.5]] }, // A map pin, for the address.
  clock: { c: [[12, 12, 9]], d: ["M12 7v5l3 2"] }, // A clock, for opening hours.
  scissors: { c: [[6, 6, 3], [6, 18, 3]], d: ["M20 4L8.1 15.9", "M14.5 14.5L20 20", "M8.1 8.1L12 12"] }, // Scissors, for hair.
  cap: { d: ["M2 9l10-5 10 5-10 5z", "M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5", "M22 9v6"] }, // A graduation cap, for courses.
  gift: { r: [[3, 8, 18, 4, 1], [5, 12, 14, 9, 1]], d: ["M12 8v13", "M12 8S10.5 3.5 8 4.5 9 8 12 8", "M12 8s1.5-4.5 4-3.5S15 8 12 8"] }, // A present, for gift cards.
  sparkle: { d: ["M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z", "M19 16v4", "M17 18h4"] }, // A sparkle, for beauty and nails.
  phone: { d: ["M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"] }, // A phone, for calls.
  chat: { d: ["M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"] }, // A speech bubble, for anything else.
  heart: { d: ["M12 20s-7.5-4.6-9.2-9.3C1.7 7.5 3.8 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.2 0 5.3 3 4.2 6.2C19.5 15.4 12 20 12 20z"] }, // A heart, for care and thanks.
  plus: { d: ["M12 5v14", "M5 12h14"] }, // Plus, for adding.
  back: { d: ["M15 18l-6-6 6-6"] }, // Arrow pointing back.
  forward: { d: ["M9 18l6-6-6-6"] }, // Arrow pointing forward.
  pencil: { d: ["M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z", "M14 6l3 3"] }, // A pencil, for editing.
  link: { d: ["M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6", "M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"] }, // Chain links, for web links.
  check: { d: ["M4.5 12.5l5 5 10-11"] }, // A tick, for "done".
  power: { d: ["M12 3v8", "M6.3 6.8a8 8 0 1 0 11.4 0"] }, // A power symbol, for switching the bot on.
  pause: { d: ["M9 5v14", "M15 5v14"] }, // Two bars, for switching the bot off.
  send: { d: ["M22 2L11 13", "M22 2l-7 20-4-9-9-4z"] }, // A paper plane, for "the bot sends replies itself".
  close: { d: ["M6 6l12 12", "M18 6L6 18"] }, // A cross, for removing.
  sun: { c: [[12, 12, 4]], d: ["M12 2v2", "M12 20v2", "M4.9 4.9l1.4 1.4", "M17.7 17.7l1.4 1.4", "M2 12h2", "M20 12h2", "M4.9 19.1l1.4-1.4", "M17.7 6.3l1.4-1.4"] }, // A sun, for "Jag är ledig".
}; // End of the icon shapes.
const HOLIDAY_MAX_DAYS = 366; // The return day may be at most a year ahead, which catches a mistyped year: how far ahead can she pick?
const TOPIC_ICONS = [ // The icons she can choose for a question, with names screen readers say: which icons are offered?
  { name: "calendar", sv: "Kalender", en: "Calendar" }, // Booking.
  { name: "tag", sv: "Prislapp", en: "Price tag" }, // Prices.
  { name: "refresh", sv: "Pilar runt", en: "Arrows" }, // Cancel or move.
  { name: "pin", sv: "Kartnål", en: "Map pin" }, // Address.
  { name: "clock", sv: "Klocka", en: "Clock" }, // Hours.
  { name: "scissors", sv: "Sax", en: "Scissors" }, // Hair.
  { name: "cap", sv: "Studentmössa", en: "Graduation cap" }, // Courses.
  { name: "gift", sv: "Present", en: "Gift" }, // Gift cards.
  { name: "sparkle", sv: "Glitter", en: "Sparkle" }, // Beauty.
  { name: "phone", sv: "Telefon", en: "Phone" }, // Calls.
  { name: "chat", sv: "Pratbubbla", en: "Speech bubble" }, // Anything else.
  { name: "heart", sv: "Hjärta", en: "Heart" }, // Care.
]; // End of the choices.
const DEFAULT_ICON = "chat"; // Icon used when none is chosen: what does a new question show?
const OLD_ICONS = { "📅": "calendar", "💰": "tag", "🔄": "refresh", "📍": "pin", "🕐": "clock", "💇‍♀️": "scissors", "🎓": "cap", "🎁": "gift", "💅": "sparkle", "✂️": "scissors", "📞": "phone", "💬": "chat" }; // Earlier versions stored emoji pictures; each maps to its line icon: what did an old picture mean?
const iconName = (value) => (TOPIC_ICONS.some((item) => item.name === value) ? value : OLD_ICONS[value] || DEFAULT_ICON); // The line icon for a stored value, old or new: which icon should a question show?
const URL_PATTERN = /https?:\/\/[^\s<>"[\]]+/g; // Finds web addresses in a reply: where are the links in the text?
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)"); // Whether her phone asks for less movement: should animations be skipped?
const FINE_POINTER = window.matchMedia("(pointer: fine)"); // True on a computer with a mouse, false on a phone: may we put the cursor in a box without popping up a keyboard?

const TEXT = { // Every word the page shows, in everyday Swedish and English, with proper quotation marks: what does each button and message say?
  sv: { // Swedish texts.
    appTitle: "Latoyas mejlbot", // Page heading.
    skip: "Hoppa till innehållet", // Skip link for keyboard users.
    loading: "Hämtar svaren…", // Shown while loading.
    logout: "Logga ut", // Log-out link.
    otherLang: "In English", // Language link shows the other language.
    welcome: "Välkommen!", // Login heading.
    loginHelp: "Skriv PIN-koden du valde när boten installerades på datorn. Telefonen kommer ihåg dig i ett halvår.", // Login explanation.
    keyLabel: "Din PIN-kod", // Label above the key box.
    wrongPin: "PIN-koden stämmer inte. Försök igen.", // Wrong PIN.
    pinLocked: "För många fel försök. Vänta {minutes} minuter och försök igen.", // Locked after wrong PINs.
    statusOk: "Boten kollade din e-post senast {when}.", // Last run worked.
    statusNever: "Boten har inte kollat din e-post än. Det sker inom en halvtimme.", // No run yet.
    statusLogin: "Boten kom inte in i din e-post senast ({when}). Har du bytt lösenord? Dubbelklicka på ”Byt e-postlösenord” på datorn.", // Login failed.
    statusNetwork: "Boten nådde inte din e-post senast ({when}). Kolla att datorn har internet.", // No internet.
    statusNoPassword: "Boten har inget lösenord till din e-post. Dubbelklicka på ”Byt e-postlösenord” på datorn.", // No password saved.
    statusOther: "Något gick fel senast boten körde ({when}). Ring Austin om det inte har ordnat sig i morgon.", // Other problem.
    statusAlerted: "Austin har fått ett mejl om det.", // Alert sent.
    today: "i dag", // Today.
    yesterday: "i går", // Yesterday.
    loginButton: "Logga in", // Login button.
    enterKey: "Rutan är tom. Skriv din PIN-kod och tryck på Logga in.", // Empty key box.
    badToken: "Du har blivit utloggad. Skriv din PIN-kod igen. Inget av det du sparat har försvunnit.", // Expired, deleted or wrongly pasted key.
    noAccess: "Datorn kunde inte läsa svaren. Starta om datorn, och ring Austin om det inte hjälper.", // Key can't see the files.
    noWrite: "Datorn tillät inte att det sparades. Ladda om sidan och försök igen.", // Read-only key.
    conflict: "Svaren ändrades på ett annat ställe samtidigt. Kopiera din text, ladda om sidan och försök igen.", // Someone else saved first.
    loadFailed: "Det gick inte att hämta svaren just nu. Kolla internet och tryck på Försök igen.", // Loading failed.
    tryAgain: "Försök igen", // Retry button.
    saveFailed: "Det gick inte att spara. Vänta en liten stund och tryck på Spara igen.", // Saving failed.
    offline: "Telefonen når inte datorn just nu. Kolla att telefonen är på samma wifi som datorn och att datorn är igång.", // No internet.
    testTitle: "Testa boten", // Test heading.
    testHelp: "Skriv ett påhittat kundmejl och se exakt vad boten skulle svara. Inget skickas och inget sparas.", // Test "?" explanation.
    testLabel: "Skriv som en kund:", // Label above the test box.
    testPlaceholder: "T.ex. Hej! Vad kostar en klippning…", // Example text in the empty test box.
    testButton: "Testa", // Test button.
    testEmpty: "Rutan är tom. Skriv ett påhittat kundmejl och tryck på Testa.", // Empty test box.
    testUnavailable: "Testet fungerar inte just nu. Allt annat fungerar som vanligt.", // Fixed texts couldn't load.
    customerSays: "Kunden", // Label over the customer's bubble.
    botSays: "Boten svarar", // Label over the bot's bubble.
    botSaysEn: "Boten svarar på engelska", // Label when the reply is English.
    testMatched: "Boten kände igen:", // Label before the matched questions.
    testHandoff: "Det här låter som ett klagomål eller att kunden vill prata med dig. Sådant svarar boten aldrig på själv: den lägger det här korta svaret i Utkast och flaggar mejlet, så att du bestämmer.", // Hand-off result.
    testAnswerDraft: "Svaret hamnar i Utkast, så att du kan läsa det innan du skickar.", // Answer result in draft mode.
    testAnswerSend: "Svaret skickas direkt till kunden.", // Answer result in send mode.
    modeTitle: "Hur boten svarar", // Mode switch heading.
    modeHelp: "Välj om boten bara förbereder svaren åt dig eller skickar dem direkt. Klagomål och sådant boten inte förstår kommer alltid till dig.", // Mode "?" explanation.
    modeDraft: "Boten skriver utkast", // Draft option.
    modeDraftSub: "Du läser svaren och skickar dem själv.", // Draft option, second line.
    modeSend: "Boten skickar svar själv", // Send option.
    modeSendSub: "Svaren går direkt till kunden.", // Send option, second line.
    modeOn: "På nu", // Marks the option that is on.
    modeTiming: "Boten läser mejlen varje halvtimme, så en ändring gäller från nästa gång.", // When a change takes effect.
    modeUnavailable: "Det gick inte att läsa vilket läge boten har just nu. Ladda om sidan för att försöka igen.", // Settings couldn't be read.
    modeConflict: "Läget ändrades på ett annat ställe samtidigt. Ladda om sidan och försök igen.", // Someone changed the mode first.
    confirmSend: "Vill du att boten skickar svaren själv? Då får kunderna svaren direkt, utan att du läser dem först.", // Confirm question.
    confirmSendSafe: "Klagomål, kunder som vill prata med dig och frågor boten inte förstår kommer fortfarande alltid till dig. De besvaras aldrig automatiskt.", // What stays safe.
    yesSend: "Ja, skicka själv", // Confirm send mode.
    cancel: "Avbryt", // Cancel.
    modeSavedSend: "Boten skickar nu svar själv", // After switching to send.
    modeSavedDraft: "Boten skriver nu utkast", // After switching to draft.
    commitModeSend: "Läge: boten skickar svar själv", // Save note, send mode.
    commitModeDraft: "Läge: boten skriver utkast", // Save note, draft mode.
    powerTitle: "Boten är på eller av", // On/off switch heading.
    powerHelp: "När boten är av gör den ingenting alls med din e-post: inga svar, inga utkast, inga flaggor och ingen kvällssammanfattning. Allt annat du har ställt in sparas och används igen när du slår på den.", // "?" explanation.
    powerNow: "Just nu", // Marks the chosen option.
    powerOn: "Boten är på", // Option: on.
    powerOnSub: "Den tar hand om mejlen enligt inställningarna nedanför.", // Line under it.
    powerOff: "Boten är av", // Option: off.
    powerOffSub: "Den gör ingenting: inga svar, inga utkast, inga flaggor.", // Line under it.
    powerSavedOn: "Boten är på igen. Den tar hand om nya mejl inom en halvtimme.", // After switching on.
    powerSavedOff: "Boten är av. Den rör inte din e-post förrän du slår på den igen.", // After switching off.
    powerOffNote: "Boten är av just nu. Inställningarna nedanför sparas, men används först när du slår på den igen.", // Shown while off.
    powerConflict: "Inställningen ändrades på ett annat ställe samtidigt. Ladda om sidan och försök igen.", // Someone saved first.
    powerUnavailable: "Det gick inte att läsa om boten är på eller av just nu. Ladda om sidan om en stund.", // settings.json unreadable.
    commitPowerOn: "Boten på", // Save note, on.
    commitPowerOff: "Boten av", // Save note, off.
    testOff: "Boten är av, så ett riktigt mejl som det här får inget svar, inget utkast och ingen flagga. Slå på boten högst upp för att den ska svara igen.", // Test result while off.
    holidayTitle: "Ledighet", // Holiday switch heading.
    holidayHelp: "När du är ledig får alla som mejlar ett kort svar om att du är borta och vilken dag du är tillbaka, med länken till bokningssidan. Alla mejl flaggas så att du ser dem när du kommer tillbaka.", // Holiday "?" explanation.
    holidayOff: "Jag är ledig", // The switch, off.
    holidayOffSub: "Tryck här när du ska vara borta. Kunderna får då ett frånvarosvar.", // The switch, second line.
    holidayOnTitle: "Du är ledig", // The switch, on.
    holidayBack: "Tillbaka {date}", // When she's back, e.g. "Tillbaka den 27 december".
    holidayDateLabel: "Vilken dag är du tillbaka?", // Date box label.
    holidayDateHint: "Från den dagen svarar boten som vanligt igen, av sig själv. Vet du inte än? Lämna rutan tom, så står det att du är tillbaka snart. Då slår du av det själv när du är tillbaka.", // Under the date box.
    holidayTurnOn: "Slå på ledigt", // Confirm going on holiday.
    holidaySaveDate: "Spara dagen", // Save a changed date.
    holidayChangeDate: "Ändra dagen", // Change the return day.
    holidayEnd: "Jag är tillbaka nu", // Turn holiday off.
    holidayPreview: "Så här svarar boten alla som mejlar:", // Label above the away reply.
    holidaySafe: "Alla mejl flaggas så att du ser dem när du är tillbaka. Klagomål får bara ett utkast, de skickas aldrig av sig själva.", // What stays safe.
    holidayPast: "Välj en dag efter i dag. Boten svarar som vanligt igen från den dag du väljer.", // Date today or earlier.
    holidayFar: "Välj en dag inom ett år. Kolla att året stämmer.", // Date too far ahead.
    holidayBadDate: "Datumet går inte att läsa. Välj dagen igen i rutan.", // Not a real date.
    holidaySavedOn: "Du är ledig nu. Kunderna får frånvarosvaret.", // After turning on.
    holidaySavedDate: "Den nya dagen är sparad.", // After changing the date.
    holidaySavedOff: "Välkommen tillbaka! Boten svarar som vanligt igen.", // After turning off.
    holidayUnavailable: "Det gick inte att läsa om du är ledig just nu. Ladda om sidan för att försöka igen.", // Settings couldn't be read.
    holidayConflict: "Ledigheten ändrades på ett annat ställe samtidigt. Ladda om sidan och försök igen.", // Someone changed it first.
    commitHolidayOn: "Ledig, tillbaka {date}", // Save note, on.
    commitHolidayOff: "Tillbaka från ledigheten", // Save note, off.
    testHolidayDraft: "Du är ledig, så kunden får frånvarosvaret. Det hamnar i Utkast, och mejlet flaggas så att du ser det när du är tillbaka.", // Holiday result in draft mode.
    testHolidaySend: "Du är ledig, så kunden får frånvarosvaret direkt. Mejlet flaggas så att du ser det när du är tillbaka.", // Holiday result in send mode.
    testUnlisted: "Kunden frågar om ”{word}”, som inte går att boka på Bokadirekt. Därför skickar boten aldrig det här själv: svaret hamnar i Utkast och mejlet flaggas, så att du ser det i kvällssammanfattningen.", // Unlisted treatment result.
    testHolidayUnlisted: "Du är ledig, men kunden frågar om ”{word}”, som inte går att boka på Bokadirekt. Frånvarosvaret hamnar därför bara i Utkast, och mejlet flaggas.", // Unlisted treatment while away.
    testHolidayHandoff: "Du är ledig, men det här låter som ett klagomål eller att kunden vill prata med dig. Frånvarosvaret hamnar därför bara i Utkast, och mejlet flaggas.", // Holiday result for a complaint.
    testUnknown: "Boten känner inte igen frågan. Den svarar inte, utan markerar mejlet så att du ser det och kan svara själv.", // No match result.
    testNothingSent: "Inget skickades. Det här var bara ett test.", // Reassurance under every result.
    typing: "Boten skriver…", // Screen-reader text for the dots.
    listTitle: "Frågor boten kan svara på", // List heading.
    listHelp: "Varje rad är en sorts fråga från kunder. Tryck på en rad för att se eller ändra svaret.", // List "?" explanation.
    addTopic: "Lägg till en ny fråga", // Add button.
    noTopics: "Inga frågor ännu. Tryck på ”Lägg till en ny fråga” för att börja.", // Empty list.
    back: "Alla frågor", // Back link on an open question.
    whenTitle: "När kunden skriver…", // Trigger words heading.
    whenHelp: "Om ett mejl innehåller något av de här orden svarar boten med svaret nedanför.", // Trigger words "?" explanation.
    whenHint: "Det räcker att ett av orden finns med i mejlet.", // Hint under the words.
    replyTitle: "…svarar boten:", // Reply heading.
    replyHelp: "Det här är texten kunden får. ”Hej! Tack för ditt mejl.” och signaturen läggs till automatiskt.", // Reply "?" explanation.
    showEnglish: "Visa engelska svaret", // English toggle, closed.
    hideEnglish: "Dölj engelska svaret", // English toggle, open.
    englishTitle: "Till kunder som skriver på engelska", // English reply heading.
    englishHelp: "Boten skickar det här i stället när kunden har skrivit på engelska.", // English reply "?" explanation.
    edit: "Ändra svaret", // Edit button.
    deleteTopic: "Ta bort frågan", // Delete button.
    confirmDelete: "Vill du ta bort ”{title}”? Boten slutar då svara på den sortens frågor.", // Delete question.
    yesDelete: "Ja, ta bort", // Confirm delete.
    noKeep: "Nej, behåll den", // Cancel delete.
    deleted: "Borttaget", // After deleting.
    saved: "Sparat!", // After saving.
    bookingNote: "Om kunden nämner Latoya, Cintia eller Rosemary skickar boten den personens egen bokningssida i stället.", // Special booking rule.
    cancelNote: "När någon vill avboka eller flytta en tid skickas bara det här svaret, inte bokningssvaret.", // Special cancel rule.
    cancelEdit: "Avbryt utan att spara", // Leave editing.
    confirmCancel: "Vill du sluta utan att spara? Det du har ändrat försvinner.", // Leave with changes question.
    yesDiscard: "Ja, sluta utan att spara", // Confirm leaving.
    noContinue: "Nej, fortsätt ändra", // Keep editing.
    stepOf: "Steg {n} av {total}", // Step label.
    previous: "Föregående", // Previous step.
    next: "Nästa", // Next step.
    save: "Spara", // Save button.
    saving: "Sparar…", // While saving.
    nameTitle: "Vad ska frågan heta?", // Step 1 heading.
    nameHelp: "Namnet och symbolen syns bara här i listan, aldrig för kunderna.", // Step 1 "?" explanation.
    nameLabel: "Namn", // Name box label.
    namePlaceholder: "T.ex. Presentkort…", // Example name.
    iconLabel: "Välj en symbol", // Icon picker label.
    summaryLabel: "Kort beskrivning (får vara tom)", // Summary box label.
    summaryPlaceholder: "T.ex. berättar om presentkort…", // Example summary.
    wordsHint: "Lägg till ord som kunder använder när de frågar om det här. ”pris” hittar även ”priser”.", // Words step hint.
    wordLabel: "Nytt ord", // Label for the word box.
    wordPlaceholder: "Skriv ett ord…", // Example in the word box.
    addWord: "Lägg till", // Add word button.
    unlistedTitle: "Behandlingar som inte går att boka", // Heading of the list.
    unlistedHelp: "Frågar en kund om något av det här skickar boten aldrig svaret själv, inte ens när den annars skickar svar själv eller när du är ledig. Svaret hamnar i Utkast och mejlet flaggas, så att du ser det i kvällssammanfattningen. Har du skrivit ett eget svar med samma ord gäller ditt svar som vanligt.", // "?" explanation.
    unlistedIntro: "Frågor om de här behandlingarna svarar du på själv: svaret hamnar i Utkast och mejlet flaggas.", // One-line explanation.
    unlistedEmpty: "Listan är tom, så boten svarar på alla frågor som vanligt.", // No treatments.
    unlistedLabel: "Ny behandling", // Label of the box.
    unlistedPlaceholder: "T.ex. naglar…", // Example in the box (short, so it fits next to the button on a phone).
    unlistedRemove: "Ta bort {word} från listan", // Screen-reader label for the cross.
    unlistedNothing: "Rutan är tom. Skriv en behandling, till exempel naglar, och tryck på Lägg till.", // Empty box.
    unlistedCommon: "Det här går inte att lägga till: {words}. Sådana ord finns i nästan alla mejl, så då skulle boten nästan aldrig svara själv. Skriv namnet på behandlingen, till exempel naglar.", // Everyday word.
    unlistedBookable: "{words} går att boka på Bokadirekt, och då skickar boten en länk direkt till behandlingen. Därför kan den inte stå i listan.", // Bookable service.
    unlistedDuplicate: "{words} finns redan i listan.", // Already there.
    unlistedSavedAdd: "Tillagt: {words}. Frågor om det hamnar nu i Utkast och flaggas.", // After adding.
    unlistedSavedOwn: "Tillagt: {words}. Du har ett eget svar med samma ord ({titles}), så det svaret skickas som vanligt.", // After adding a word her own answer uses.
    unlistedSavedRemove: "Borttaget: ”{word}”. Boten svarar nu på frågor om det som vanligt.", // After removing.
    unlistedUndo: "Lägg tillbaka ”{word}”", // Undo button after removing.
    unlistedConflict: "Svaren ändrades på ett annat ställe samtidigt. Ladda om sidan och försök igen.", // Someone saved first.
    commitUnlistedAdd: "Går inte att boka: {words}", // Save note when adding.
    commitUnlistedRemove: "Går att svara på igen: {word}", // Save note when removing.
    wordsOnUnlisted: "{words} står bland behandlingarna som inte går att boka. Eftersom det här svaret har samma ord gäller ditt svar, och boten svarar som vanligt.", // Her answer wins.
    removeWord: "Ta bort ordet {word}", // Screen-reader label for the cross.
    replyHint: "Skriv svaret som kunden ska få. Hälsningen och signaturen läggs till automatiskt.", // Swedish reply hint.
    englishHint: "Skriv samma svar på engelska.", // English reply hint.
    insertLink: "Lägg in en länk där du skriver:", // Link buttons label.
    needTitle: "Frågan behöver ett namn. Skriv det i rutan ”Namn”.", // Missing name.
    needWords: "Boten behöver minst ett ord att leta efter. Skriv ett ord och tryck på ”Lägg till”.", // Missing words.
    shortWords: "Det här ordet är för kort och skulle hittas i för många mejl: {words}. Skriv minst 3 bokstäver.", // Too-short words.
    commonWords: "Det här går inte att använda som ord för boten: {words}. Sådana ord finns i nästan alla mejl (folk skriver ”Hej”, ”Tack” och ”tid” hela tiden), så boten skulle svara på nästan allt med det här svaret. Välj ord som bara används när någon frågar just om det här, t.ex. ”presentkort” i stället för ”tack”. Längre uttryck som ”ledig tid” går bra.", // Everyday words.
    needSv: "Svaret är tomt. Skriv vad boten ska svara.", // Missing Swedish.
    needEn: "Det engelska svaret är tomt. Boten behöver båda, så skriv samma svar på engelska.", // Missing English.
    brokenLink: "En länk i texten ser trasig ut (en hakparentes [ ] saknas). Ta bort den och lägg in länken igen med knapparna under rutan.", // Broken link tag.
    helpFor: "Vad betyder ”{title}”?", // Screen-reader label for "?".
    commitNew: "Ny fråga: ", // Save note, new.
    commitEdit: "Ändrat svar: ", // Save note, edit.
    commitDelete: "Tog bort fråga: ", // Save note, delete.
    untitled: "(utan namn)", // No name.
    staffLink: "{name}s bokningssida", // Staff link label.
    otherLink: "Länk till {host}", // Unknown link label.
    serviceLink: "Boka {name}", // A treatment's own booking link, e.g. "Boka Boxbraid mellan".
  }, // End of Swedish.
  en: { // English texts, same keys.
    appTitle: "Latoya's mail bot", // Page heading.
    skip: "Skip to content", // Skip link.
    loading: "Loading the replies…", // Shown while loading.
    logout: "Log out", // Log-out link.
    otherLang: "På svenska", // Language link shows the other language.
    welcome: "Welcome!", // Login heading.
    loginHelp: "Type the PIN you chose when the bot was installed on the laptop. This phone remembers you for six months.", // Login explanation.
    keyLabel: "Your PIN", // Label above the key box.
    wrongPin: "That PIN isn't right. Try again.", // Wrong PIN.
    pinLocked: "Too many wrong tries. Wait {minutes} minutes and try again.", // Locked after wrong PINs.
    statusOk: "The bot last checked your email {when}.", // Last run worked.
    statusNever: "The bot hasn't checked your email yet. It will within half an hour.", // No run yet.
    statusLogin: "The bot couldn't get into your email last time ({when}). Did you change your password? Double-click “Byt e-postlösenord” on the laptop.", // Login failed.
    statusNetwork: "The bot couldn't reach your email last time ({when}). Check that the laptop has internet.", // No internet.
    statusNoPassword: "The bot has no password for your email. Double-click “Byt e-postlösenord” on the laptop.", // No password saved.
    statusOther: "Something went wrong the last time the bot ran ({when}). Call Austin if it isn't sorted by tomorrow.", // Other problem.
    statusAlerted: "Austin has been emailed about it.", // Alert sent.
    today: "today", // Today.
    yesterday: "yesterday", // Yesterday.
    loginButton: "Log in", // Login button.
    enterKey: "The box is empty. Type your PIN and tap Log in.", // Empty key box.
    badToken: "You have been logged out. Type your PIN again. Nothing you saved has been lost.", // Expired, deleted or wrongly pasted key.
    noAccess: "The laptop couldn't read the replies. Restart the laptop, and call Austin if that doesn't help.", // Key can't see the files.
    noWrite: "The laptop didn't allow saving. Reload the page and try again.", // Read-only key.
    conflict: "The replies were changed somewhere else at the same time. Copy your text, reload the page and try again.", // Someone else saved first.
    loadFailed: "Couldn't load the replies right now. Check the internet and tap Try again.", // Loading failed.
    tryAgain: "Try again", // Retry button.
    saveFailed: "Couldn't save. Wait a moment and tap Save again.", // Saving failed.
    offline: "The phone can't reach the laptop right now. Check that the phone is on the same Wi-Fi as the laptop and that the laptop is on.", // No internet.
    testTitle: "Test the bot", // Test heading.
    testHelp: "Write a pretend customer email and see exactly what the bot would reply. Nothing is sent or saved.", // Test "?" explanation.
    testLabel: "Write like a customer:", // Label above the test box.
    testPlaceholder: "E.g. Hi! How much is a haircut…", // Example text.
    testButton: "Test", // Test button.
    testEmpty: "The box is empty. Write a pretend customer email and tap Test.", // Empty test box.
    testUnavailable: "The test isn't working right now. Everything else works as usual.", // Fixed texts couldn't load.
    customerSays: "Customer", // Label over the customer's bubble.
    botSays: "The bot replies in Swedish", // Label over the bot's bubble.
    botSaysEn: "The bot replies in English", // Label when the reply is English.
    testMatched: "The bot recognised:", // Label before the matched questions.
    testHandoff: "This sounds like a complaint or the customer wants to talk to you. The bot never answers these by itself: it puts this short reply in Drafts and flags the email, so you decide.", // Hand-off result.
    testAnswerDraft: "The reply goes to Drafts, so you can read it before sending.", // Answer result in draft mode.
    testAnswerSend: "The reply is sent straight to the customer.", // Answer result in send mode.
    modeTitle: "How the bot replies", // Mode switch heading.
    modeHelp: "Choose whether the bot only prepares replies for you or sends them straight away. Complaints and anything it doesn't understand always come to you.", // Mode "?" explanation.
    modeDraft: "The bot writes drafts", // Draft option.
    modeDraftSub: "You read the replies and send them yourself.", // Draft option, second line.
    modeSend: "The bot sends replies itself", // Send option.
    modeSendSub: "Replies go straight to the customer.", // Send option, second line.
    modeOn: "On now", // Marks the option that is on.
    modeTiming: "The bot reads the email every half hour, so a change counts from the next time.", // When a change takes effect.
    modeUnavailable: "Couldn't read which mode the bot is in right now. Reload the page to try again.", // Settings couldn't be read.
    modeConflict: "The mode was changed somewhere else at the same time. Reload the page and try again.", // Someone changed the mode first.
    confirmSend: "Do you want the bot to send replies itself? Customers will then get them straight away, without you reading them first.", // Confirm question.
    confirmSendSafe: "Complaints, customers who want to talk to you and questions the bot doesn't understand still always come to you. They are never answered automatically.", // What stays safe.
    yesSend: "Yes, send itself", // Confirm send mode.
    cancel: "Cancel", // Cancel.
    modeSavedSend: "The bot now sends replies itself", // After switching to send.
    modeSavedDraft: "The bot now writes drafts", // After switching to draft.
    commitModeSend: "Läge: boten skickar svar själv", // Save note, send mode (kept Swedish in the history).
    commitModeDraft: "Läge: boten skriver utkast", // Save note, draft mode.
    powerTitle: "Bot on or off", // On/off switch heading.
    powerHelp: "When the bot is off it does nothing at all with your email: no replies, no drafts, no flags and no evening summary. Everything else you've set up is kept and used again when you switch it on.", // "?" explanation.
    powerNow: "Right now", // Marks the chosen option.
    powerOn: "The bot is on", // Option: on.
    powerOnSub: "It handles emails using the settings below.", // Line under it.
    powerOff: "The bot is off", // Option: off.
    powerOffSub: "It does nothing: no replies, no drafts, no flags.", // Line under it.
    powerSavedOn: "The bot is on again. It handles new emails within half an hour.", // After switching on.
    powerSavedOff: "The bot is off. It won't touch your email until you switch it on again.", // After switching off.
    powerOffNote: "The bot is off right now. The settings below are kept, but only used once you switch it on again.", // Shown while off.
    powerConflict: "The setting was changed somewhere else at the same time. Reload the page and try again.", // Someone saved first.
    powerUnavailable: "Couldn't read whether the bot is on or off right now. Reload the page in a while.", // settings.json unreadable.
    commitPowerOn: "Boten på", // Save note, on (kept Swedish in the history).
    commitPowerOff: "Boten av", // Save note, off (kept Swedish in the history).
    testOff: "The bot is off, so a real email like this gets no reply, no draft and no flag. Switch the bot on at the top for it to reply again.", // Test result while off.
    holidayTitle: "Time off", // Holiday switch heading.
    holidayHelp: "While you're off, everyone who emails gets a short reply saying you're away and which day you're back, with the link to the booking page. Every email is flagged so you see it when you're back.", // Holiday "?" explanation.
    holidayOff: "I'm on holiday", // The switch, off.
    holidayOffSub: "Tap here when you'll be away. Customers then get an away reply.", // The switch, second line.
    holidayOnTitle: "You're on holiday", // The switch, on.
    holidayBack: "Back {date}", // When she's back, e.g. "Back on 27 December".
    holidayDateLabel: "Which day are you back?", // Date box label.
    holidayDateHint: "From that day the bot answers as usual again, by itself. Don't know yet? Leave the box empty and the reply says you'll be back soon. Then you switch it off yourself when you're back.", // Under the date box.
    holidayTurnOn: "Turn on holiday", // Confirm going on holiday.
    holidaySaveDate: "Save the day", // Save a changed date.
    holidayChangeDate: "Change the day", // Change the return day.
    holidayEnd: "I'm back now", // Turn holiday off.
    holidayPreview: "This is what the bot replies to everyone who emails:", // Label above the away reply.
    holidaySafe: "Every email is flagged so you see it when you're back. Complaints only get a draft, they're never sent by themselves.", // What stays safe.
    holidayPast: "Choose a day after today. The bot answers as usual again from the day you choose.", // Date today or earlier.
    holidayFar: "Choose a day within a year. Check that the year is right.", // Date too far ahead.
    holidayBadDate: "The date can't be read. Choose the day again in the box.", // Not a real date.
    holidaySavedOn: "You're on holiday now. Customers get the away reply.", // After turning on.
    holidaySavedDate: "The new day is saved.", // After changing the date.
    holidaySavedOff: "Welcome back! The bot answers as usual again.", // After turning off.
    holidayUnavailable: "Couldn't read whether you're on holiday right now. Reload the page to try again.", // Settings couldn't be read.
    holidayConflict: "Your time off was changed somewhere else at the same time. Reload the page and try again.", // Someone changed it first.
    commitHolidayOn: "Ledig, tillbaka {date}", // Save note, on (kept Swedish in the history).
    commitHolidayOff: "Tillbaka från ledigheten", // Save note, off.
    testHolidayDraft: "You're on holiday, so the customer gets the away reply. It goes to Drafts, and the email is flagged so you see it when you're back.", // Holiday result in draft mode.
    testHolidaySend: "You're on holiday, so the customer gets the away reply straight away. The email is flagged so you see it when you're back.", // Holiday result in send mode.
    testUnlisted: "The customer asks about “{word}”, which can't be booked on Bokadirekt. So the bot never sends this by itself: the reply goes to Drafts and the email is flagged, so you see it in the evening summary.", // Unlisted treatment result.
    testHolidayUnlisted: "You're on holiday, but the customer asks about “{word}”, which can't be booked on Bokadirekt. So the away reply only goes to Drafts, and the email is flagged.", // Unlisted treatment while away.
    testHolidayHandoff: "You're on holiday, but this sounds like a complaint or the customer wants to talk to you. So the away reply only goes to Drafts, and the email is flagged.", // Holiday result for a complaint.
    testUnknown: "The bot doesn't recognise the question. It won't reply, but marks the email so you see it and can answer yourself.", // No match result.
    testNothingSent: "Nothing was sent. This was only a test.", // Reassurance.
    typing: "The bot is writing…", // Screen-reader text for the dots.
    listTitle: "Questions the bot can answer", // List heading.
    listHelp: "Each row is one kind of customer question. Tap a row to see or change the reply.", // List "?" explanation.
    addTopic: "Add a new question", // Add button.
    noTopics: "No questions yet. Tap “Add a new question” to start.", // Empty list.
    back: "All questions", // Back link.
    whenTitle: "When the customer writes…", // Trigger words heading.
    whenHelp: "If an email contains any of these words, the bot replies with the answer below.", // Trigger words "?" explanation.
    whenHint: "One of the words in the email is enough.", // Hint under the words.
    replyTitle: "…the bot replies:", // Reply heading.
    replyHelp: "This is the text the customer gets. “Hi! Thanks for your email.” and the signature are added automatically.", // Reply "?" explanation.
    showEnglish: "Show the English reply", // English toggle, closed.
    hideEnglish: "Hide the English reply", // English toggle, open.
    englishTitle: "To customers who write in English", // English reply heading.
    englishHelp: "The bot sends this instead when the customer wrote in English.", // English reply "?" explanation.
    edit: "Edit the reply", // Edit button.
    deleteTopic: "Delete this question", // Delete button.
    confirmDelete: "Delete “{title}”? The bot will stop answering that kind of question.", // Delete question.
    yesDelete: "Yes, delete", // Confirm delete.
    noKeep: "No, keep it", // Cancel delete.
    deleted: "Deleted", // After deleting.
    saved: "Saved!", // After saving.
    bookingNote: "If the customer names Latoya, Cintia or Rosemary, the bot sends that person's own booking page instead.", // Special booking rule.
    cancelNote: "When someone wants to cancel or move a time, only this reply is sent, not the booking reply.", // Special cancel rule.
    cancelEdit: "Cancel without saving", // Leave editing.
    confirmCancel: "Stop without saving? Your changes will be lost.", // Leave with changes question.
    yesDiscard: "Yes, stop without saving", // Confirm leaving.
    noContinue: "No, keep editing", // Keep editing.
    stepOf: "Step {n} of {total}", // Step label.
    previous: "Previous", // Previous step.
    next: "Next", // Next step.
    save: "Save", // Save button.
    saving: "Saving…", // While saving.
    nameTitle: "What should the question be called?", // Step 1 heading.
    nameHelp: "The name and symbol only show here in the list, never to customers.", // Step 1 "?" explanation.
    nameLabel: "Name", // Name box label.
    namePlaceholder: "E.g. Gift cards…", // Example name.
    iconLabel: "Choose a symbol", // Icon picker label.
    summaryLabel: "Short description (can be empty)", // Summary box label.
    summaryPlaceholder: "E.g. tells about gift cards…", // Example summary.
    wordsHint: "Add words customers use when they ask about this. “pris” also finds “priser”.", // Words step hint.
    wordLabel: "New word", // Label for the word box.
    wordPlaceholder: "Type a word…", // Example in the word box.
    addWord: "Add", // Add word button.
    unlistedTitle: "Treatments that can't be booked", // Heading of the list.
    unlistedHelp: "If a customer asks about any of these, the bot never sends the reply by itself, not even when it otherwise sends replies itself or when you're on holiday. The reply goes to Drafts and the email is flagged, so you see it in the evening summary. If you've written your own answer with the same word, your answer is used as usual.", // "?" explanation.
    unlistedIntro: "You answer questions about these treatments yourself: the reply goes to Drafts and the email is flagged.", // One-line explanation.
    unlistedEmpty: "The list is empty, so the bot answers every question as usual.", // No treatments.
    unlistedLabel: "New treatment", // Label of the box.
    unlistedPlaceholder: "E.g. nails…", // Example in the box (short, so it fits next to the button on a phone).
    unlistedRemove: "Remove {word} from the list", // Screen-reader label for the cross.
    unlistedNothing: "The box is empty. Type a treatment, for example nails, and tap Add.", // Empty box.
    unlistedCommon: "This can't be added: {words}. Words like these are in almost every email, so the bot would hardly ever answer by itself. Type the treatment's name, for example nails.", // Everyday word.
    unlistedBookable: "{words} can be booked on Bokadirekt, and then the bot sends a link straight to the treatment. So it can't be on the list.", // Bookable service.
    unlistedDuplicate: "{words} is already on the list.", // Already there.
    unlistedSavedAdd: "Added: {words}. Questions about it now go to Drafts and are flagged.", // After adding.
    unlistedSavedOwn: "Added: {words}. You have your own answer with the same word ({titles}), so that answer is still sent as usual.", // After adding a word her own answer uses.
    unlistedSavedRemove: "Removed: “{word}”. The bot now answers questions about it as usual.", // After removing.
    unlistedUndo: "Put “{word}” back", // Undo button after removing.
    unlistedConflict: "The answers were changed somewhere else at the same time. Reload the page and try again.", // Someone saved first.
    commitUnlistedAdd: "Går inte att boka: {words}", // Save note when adding (kept Swedish in the history).
    commitUnlistedRemove: "Går att svara på igen: {word}", // Save note when removing (kept Swedish in the history).
    wordsOnUnlisted: "{words} is on the list of treatments that can't be booked. Because this answer has the same word, your answer is used and the bot replies as usual.", // Her answer wins.
    removeWord: "Remove the word {word}", // Screen-reader label for the cross.
    replyHint: "Write the reply in Swedish. The greeting and signature are added automatically.", // Swedish reply hint.
    englishHint: "Write the same reply in English.", // English reply hint.
    insertLink: "Insert a link where you're typing:", // Link buttons label.
    needTitle: "The question needs a name. Type it in the “Name” box.", // Missing name.
    needWords: "The bot needs at least one word to look for. Type a word and tap “Add”.", // Missing words.
    shortWords: "This word is too short and would be found in too many emails: {words}. Use at least 3 letters.", // Too-short words.
    commonWords: "These can't be used as words for the bot: {words}. Words like these are in almost every email (people write “Hi”, “Thanks” and “time” all the time), so the bot would send this reply to nearly everything. Pick words only used when someone asks about this exact thing, e.g. “gift card” instead of “thanks”. Longer phrases like “available time” are fine.", // Everyday words.
    needSv: "The reply is empty. Write what the bot should answer.", // Missing Swedish.
    needEn: "The English reply is empty. The bot needs both, so write the same reply in English.", // Missing English.
    brokenLink: "A link in the text looks broken (a bracket [ ] is missing). Delete it and insert the link again with the buttons below the box.", // Broken link tag.
    helpFor: "What does “{title}” mean?", // Screen-reader label for "?".
    commitNew: "Ny fråga: ", // Save note, new (kept Swedish in the history).
    commitEdit: "Ändrat svar: ", // Save note, edit.
    commitDelete: "Tog bort fråga: ", // Save note, delete.
    untitled: "(no name)", // No name.
    staffLink: "{name}'s booking page", // Staff link label.
    otherLink: "Link to {host}", // Unknown link label.
    serviceLink: "Book {name}", // A treatment's own booking link.
  }, // End of English.
}; // End of the texts.

const state = { // Everything the page remembers while it's open: what's the current situation?
  status: null, // How the bot's last run on the laptop went, e.g. {time, ok, kind}: is the bot working?
  lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "sv", // Page language, Swedish unless she chose English: which language should the page use?
  data: null, // The whole answers.json once loaded: what are the current answers?
  sha: "", // The laptop's fingerprint of the answers file we loaded; saving needs it so we never overwrite a newer change: which version did we start from?
  fixed: null, // The fixed texts from fixed.json, for the test box: what are the greeting, signature and safety words?
  serviceRules: [], // The service rules from services.json (read only), for the test box: which treatments get their own booking link?
  settings: null, // The contents of settings.json, e.g. {"mode": "draft"}: which mode is the bot in?
  settingsSha: "", // The laptop's fingerprint of settings.json, so a mode change never overwrites a newer one; empty if the file doesn't exist yet.
  settingsStatus: "", // "ok" (read), "missing" (no file yet) or "error" (couldn't read): do we know the mode?
  confirmSend: false, // True while the "Send replies yourself?" question is showing: is she about to turn on sending?
  powerSaved: "", // The green line under the on/off switch right after a change: did it get saved?
  modeSaved: "", // The message shown under the switch right after a change, e.g. "Boten skickar nu svar själv": did her choice get saved?
  holidayForm: false, // True while the "Vilken dag är du tillbaka?" box is open: is she choosing a return day?
  holidayDate: "", // The day picked in that box, e.g. "2026-12-27", or empty for "snart": when is she back?
  holidayError: "", // A problem with the picked day, shown in the box: must she pick another day?
  holidaySaved: "", // The green line under the holiday switch right after a change: did it get saved?
  unlistedSaved: "", // The green line under the "Behandlingar som inte går att boka" list right after a change: did it get saved?
  unlistedError: "", // A problem with the treatment she typed, shown above the box: must she type something else?
  unlistedUndo: "", // The treatment she just removed, so the green line can offer to put it back: can she undo a slip of the finger?
  unlistedInput: "", // What she has typed in the "Ny behandling" box, kept while the page redraws: which treatment is she adding?
  view: { name: "list" }, // The screen being shown: list, detail (one question) or edit: where is she?
  draft: null, // The question being edited, as she types it: what has she changed so far?
  draftStart: "", // The draft as it was when editing began, to spot unsaved changes: has she changed anything?
  step: 0, // Which editing step is showing, 0 to 3: which part is she editing?
  error: "", // A problem to show on the editing screen: what must she fix?
  focusError: false, // True when a new problem should get the screen reader's and keyboard's attention: should we move focus to it?
  notice: null, // A message for the list or question screen: what should she know?
  confirmDelete: false, // True while the "Are you sure?" delete box is showing: is she about to delete?
  confirmCancel: false, // True while the "Stop without saving?" box is showing: is she about to lose changes?
  englishOpen: false, // True when the English reply is unfolded: does she want to see it?
  testText: "", // What she typed in the test box: what pretend email is she testing?
  testResult: null, // What the bot would do with it: what did the test show?
  testTyping: false, // True while the "bot is writing" dots show: is the answer about to appear?
  busy: false, // True while talking to the laptop: should buttons wait?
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

function lineIcon(name) { // Draws one thin line icon; screen readers skip it because the words next to it say the same: how is an icon made?
  const SVG = "http://www.w3.org/2000/svg"; // The drawing language's name, which the browser needs.
  const svg = document.createElementNS(SVG, "svg"); // The drawing.
  svg.setAttribute("viewBox", "0 0 24 24"); // A 24×24 grid that scales to any size.
  svg.setAttribute("class", "icon"); // Thin lines in the text colour, from style.css.
  svg.setAttribute("aria-hidden", "true"); // Decoration only.
  svg.setAttribute("focusable", "false"); // Never a stop for the keyboard.
  const shape = ICON_SHAPES[name] || ICON_SHAPES[DEFAULT_ICON]; // The shapes for this icon.
  for (const d of shape.d || []) { const path = document.createElementNS(SVG, "path"); path.setAttribute("d", d); svg.append(path); } // Each line.
  for (const [cx, cy, r] of shape.c || []) { const circle = document.createElementNS(SVG, "circle"); circle.setAttribute("cx", cx); circle.setAttribute("cy", cy); circle.setAttribute("r", r); svg.append(circle); } // Each circle.
  for (const [x, y, width, height, rx] of shape.r || []) { const rect = document.createElementNS(SVG, "rect"); Object.entries({ x, y, width, height, rx }).forEach(([key, value]) => rect.setAttribute(key, value)); svg.append(rect); } // Each rectangle.
  return svg; // Hand back the drawing.
} // End of lineIcon.

function withIcon(node, name, after) { // Puts a line icon before (or after) a button's or link's words: how do buttons get their icons?
  if (!name) return node; // No icon asked for.
  if (after) node.append(lineIcon(name)); else node.prepend(lineIcon(name)); // Icon after the words, like "Nästa", or before them.
  return node; // Hand it back.
} // End of withIcon.

function button(className, text, onClick, iconNameToShow, iconAfter) { // Builds a button that does something when tapped, with an optional icon: how do we make a button?
  const node = el("button", className, text); // The button with its text.
  node.type = "button"; // A plain button, not a form submit.
  node.addEventListener("click", onClick); // What happens on tap.
  return withIcon(node, iconNameToShow, iconAfter); // Add the icon, if any, and hand it back.
} // End of button.

function link(className, text, view, isBack, iconNameToShow) { // Builds a real link to another screen, so it works like any link (and with the back button): how do we go somewhere?
  const node = withIcon(el("a", className, text), iconNameToShow); // The link with its text and optional icon.
  node.href = hashFor(view); // Its address, e.g. #fraga/prices.
  if (isBack) node.addEventListener("click", (event) => { // A "back" link, like "Alla frågor", when tapped:
    if (canGoBackTo(hashFor(view))) { event.preventDefault(); history.back(); } // The screen before really is that one: step back instead of piling up screens.
  }); // Otherwise the browser follows the link normally.
  return node; // Hand it back.
} // End of link.

function icon(name, className) { // A line icon inside its own little holder, for the list and headings: how do we show a question's icon?
  const node = el("span", className); // The holder.
  node.setAttribute("aria-hidden", "true"); // Hidden from screen readers, since the text next to it says the same.
  node.append(lineIcon(name)); // The icon itself.
  return node; // Hand it back.
} // End of icon.

let headingCount = 0; // Counter for unique heading ids: how do boxes refer to their heading?

function section(parent, title, helpText, headingTag) { // Adds a heading with a small "?" that unfolds one short explanation: how is each part introduced?
  const head = el("div", "section-head"); // Row for heading and "?".
  const heading = el(headingTag || "h2", null, title); // The heading.
  heading.id = "heading-" + (++headingCount); // A unique id so a text box can use it as its label.
  head.append(heading); // Put it in the row.
  const help = el("p", "help-text", helpText); // The explanation, folded at first.
  help.hidden = true; // Start folded.
  help.id = heading.id + "-help"; // Its own id, so the "?" can point to it.
  const ask = button("help-button", "?", () => { help.hidden = !help.hidden; ask.setAttribute("aria-expanded", String(!help.hidden)); }); // Tap "?" to show or hide it.
  ask.setAttribute("aria-expanded", "false"); // Screen readers hear that it's folded.
  ask.setAttribute("aria-controls", help.id); // And which text it opens.
  ask.setAttribute("aria-label", t("helpFor", { title: title.replace(/[.…:]+$/, "") })); // Screen readers say "Vad betyder ”Testa boten”?".
  head.append(ask); // Put "?" next to the heading.
  parent.append(head, help); // Add both to the page.
  return heading; // Hand back the heading, so a box can be labelled by it.
} // End of section.

function showToast(message) { // Shows the big green "Sparat!" pop-up with a tick for a few seconds: did it work?
  const toast = $("toast"); // The pop-up.
  toast.hidden = true; // Hide first, so the fade-in plays again.
  toast.replaceChildren(lineIcon("check"), message); // A tick, then the words.
  void toast.offsetWidth; // Let the browser notice it was hidden, so showing it restarts the animation.
  toast.hidden = false; // Show it.
  clearTimeout(showToast.timer); // Restart the timer if one is already running.
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3500); // Hide it after 3.5 seconds.
} // End of showToast.

// ---------- Talking to the laptop ----------

function utf8ToBase64(text) { // The laptop wants file contents in base64, like GitHub did; this keeps å, ä, ö intact: how do we pack the text?
  const bytes = new TextEncoder().encode(text); // Text to UTF-8 bytes.
  let binary = ""; // One character per byte.
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); }); // Add each byte.
  return btoa(binary); // To base64.
} // End of utf8ToBase64.

function base64ToUtf8(base64) { // Unpacks the laptop's base64 into readable text: what does the file say?
  const binary = atob(base64.replace(/\s/g, "")); // Drop any line breaks, decode to bytes-as-characters.
  return new TextDecoder("utf-8").decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))); // Bytes to UTF-8 text.
} // End of base64ToUtf8.

function api(path, options = {}) { // Sends one request to the laptop; the login cookie goes along by itself: how do we talk to the laptop?
  const headers = { Accept: "application/json", "X-Latoya-Editor": "1" }; // JSON answers, and a marker the laptop requires, so other web pages can't save anything.
  if (options.body) headers["Content-Type"] = "application/json"; // When sending data, say it's JSON.
  return fetch(API + path, { ...options, headers, credentials: "same-origin", cache: "no-store" }); // Send it, never using an old cached copy.
} // End of api.

const fileUrl = (path) => `/files/${path}`; // The address of a file on the laptop: which file?

async function readFile(path) { // Downloads one JSON file from the repo: what's in it?
  const response = await api(fileUrl(path)); // Ask for it.
  if (!response.ok) return { status: response.status }; // Problem: hand back the code.
  const file = await response.json(); // The laptop's answer, with the file inside.
  return { status: 200, data: JSON.parse(base64ToUtf8(file.content)), sha: file.sha }; // The file's data and version.
} // End of readFile.

async function loadAll(quiet) { // Loads the answers (needed) and the fixed texts (only for testing): is everything ready?
  const [answers, fixed, settings, services, status] = await Promise.all([readFile(CONFIG.answersPath), readFile(CONFIG.fixedPath).catch(() => ({ status: 0 })), readFile(CONFIG.settingsPath).catch(() => ({ status: 0 })), readFile(CONFIG.servicesPath).catch(() => ({ status: 0 })), readStatus()]); // Fetch all four at once; only the answers are required.
  if (answers.status === 401) { logout(quiet ? undefined : t("badToken")); return false; } // Key expired or wrong: back to login with a clear message.
  if (answers.status === 403 || answers.status === 404) { logout(t("noAccess")); return false; } // Key can't see the file.
  if (answers.status !== 200) { renderLoadError(); return false; } // Anything else: offer to try again.
  state.status = status; // How the bot's last run went, or null.
  state.data = answers.data; // Keep the answers.
  if (!Array.isArray(state.data.topics)) state.data.topics = []; // Make sure there's a list.
  state.sha = answers.sha; // Remember the version.
  state.fixed = fixed.status === 200 ? fixed.data : null; // Keep the fixed texts if they loaded; the test box explains if not.
  state.serviceRules = services.status === 200 && state.fixed ? loadServiceRules(services.data) : []; // The service rules, or none (then the test box uses the general booking link, like the bot).
  state.settingsStatus = settings.status === 200 ? "ok" : settings.status === 404 ? "missing" : "error"; // Did the mode load, is there no file yet, or did reading fail?
  state.settings = settings.status === 200 && settings.data && typeof settings.data === "object" && !Array.isArray(settings.data) ? settings.data : {}; // The settings, or an empty set.
  state.settingsSha = settings.status === 200 ? settings.sha : ""; // Its version, or empty so saving creates the file.
  return true; // Ready.
} // End of loadAll.

async function readStatus() { // How the bot's last run on the laptop went, or null: is it working?
  try { const response = await api("/status"); return response.ok ? await response.json() : null; } // The status, if the laptop has one.
  catch { return null; } // Not reachable: show nothing.
} // End of readStatus.

async function saveJson(path, data, sha, message) { // Uploads one JSON file as a new version: how does any change reach the bot?
  const content = JSON.stringify(data, null, 2) + "\n"; // Tidy JSON, always valid since the browser builds it.
  const payload = { message, content: utf8ToBase64(content) }; // A note for the change history, and the file.
  if (sha) payload.sha = sha; // The version we started from, so a newer change is never overwritten; left out only when creating a new file.
  const response = await api(fileUrl(path), { method: "PUT", body: JSON.stringify(payload) }); // Send it.
  if (response.ok) return { result: "ok", sha: (await response.json()).content.sha }; // Saved: hand back the new version.
  if (response.status === 409 || (response.status === 422 && !sha)) return { result: "conflict" }; // Someone saved first (or created the file meanwhile): never overwrite it.
  if (response.status === 401) return { result: "badToken" }; // Key stopped working.
  if (response.status === 403 || response.status === 404) return { result: "noWrite" }; // Key may look but not save.
  return { result: "saveFailed" }; // Any other problem.
} // End of saveJson.

async function saveAnswers(message) { // Uploads the changed answers.json: how do her reply changes reach the bot?
  const saved = await saveJson(CONFIG.answersPath, state.data, state.sha, message); // Save it.
  if (saved.sha) state.sha = saved.sha; // Remember the new version.
  return saved.result; // "ok" or what went wrong.
} // End of saveAnswers.

async function runBusy(task) { // Runs a job on the laptop with buttons paused, catching lost internet: how do we stop double taps?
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
  state.focusError = true; // Move attention to it.
  render(); // Redraw to show it.
} // End of showProblem.

// ---------- Links: friendly names instead of long addresses (unchanged) ----------

function splitUrl(match) { // Separates punctuation stuck to the end of a link, like a full stop: what is the real address?
  const url = match.replace(/[.,;:!?)]+$/, ""); // The address without trailing punctuation.
  return { url, tail: match.slice(url.length) }; // The address and the punctuation after it.
} // End of splitUrl.

function linkLabel(url) { // Gives a link a friendly name: what should the button say?
  const known = LINKS.find((item) => item.url === url); // One of the salon's named links?
  if (known) return known.label; // Yes: its name, e.g. "Prislistan".
  const service = serviceByLink(url); // One of the Bokadirekt treatments?
  if (service) return t("serviceLink", { name: service.name }); // E.g. "Boka Boxbraid mellan".
  const fixed = state.fixed; // The fixed texts, which list the staff.
  if (fixed && url.startsWith(fixed.staff_link_base)) { // A stylist's own booking link?
    const person = fixed.staff.find((p) => url === fixed.staff_link_base + p.id); // Whose link is it?
    if (person) return t("staffLink", { name: person.name }); // E.g. "Cintias bokningssida".
  } // End of the staff check.
  try { return t("otherLink", { host: new URL(url).hostname.replace(/^www\./, "") }); } // Any other link: "Länk till example.se".
  catch { return url; } // Not a proper address: show it as it is.
} // End of linkLabel.

function richText(text, className) { // Shows text with links turned into short named links: how does a reply look on screen?
  const box = el("div", className); // The bubble.
  box.setAttribute("translate", "no"); // Browser translation must not change what customers actually get.
  let last = 0; // Where the previous link ended.
  for (const match of text.matchAll(URL_PATTERN)) { // Each link in the text.
    const { url, tail } = splitUrl(match[0]); // The address and any punctuation after it.
    box.append(text.slice(last, match.index)); // The plain text before the link.
    const anchor = withIcon(el("a", "link-button", linkLabel(url)), "link"); // The named link, with a small chain-link icon.
    anchor.href = url; // Where it goes; only http(s) addresses reach here.
    anchor.target = "_blank"; // Open in a new tab so the editor stays open.
    anchor.rel = "noopener noreferrer"; // The opened site can't control or see this page.
    box.append(anchor, tail); // The link, then any punctuation.
    last = match.index + match[0].length; // Continue after the link.
  } // End of the links.
  box.append(text.slice(last)); // The text after the last link.
  return box; // Hand back the finished bubble.
} // End of richText.

function toTags(text) { // While editing, shows known links as short tags like [Prislistan]: how do links look in the edit box?
  return text.replace(URL_PATTERN, (match) => { // Each link in the text.
    const { url, tail } = splitUrl(match); // The address and trailing punctuation.
    const known = LINKS.find((item) => item.url === url); // A named link?
    return known ? "[" + known.label + "]" + tail : match; // Named: use the tag. Unknown: leave the address.
  }); // End of the replacing.
} // End of toTags.

function fromTags(text) { // When saving, turns tags like [Prislistan] back into real addresses: what does the bot actually send?
  return text.replace(/\[([^[\]\n]+)\]/g, (match, label) => { // Each [tag].
    const known = LINKS.find((item) => item.label.toLowerCase() === label.trim().toLowerCase()); // Which link it names, ignoring capitals.
    return known ? known.url : match; // Known: the real address. Unknown: leave it, and the check catches it.
  }); // End of the replacing.
} // End of fromTags.

// ---------- Bot logic: an exact copy of bot.py's matching, for the test box (unchanged) ----------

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

function unlistedWords() { // Same as rules.py's load_unlisted_words: the treatments in answers.json's "unlisted" list, cleaned; anything odd counts as none: which asks go to her?
  return cleanWords(Array.isArray(state.data?.unlisted) ? state.data.unlisted : []); // E.g. ["balayage", "naglar"].
} // End of unlistedWords.

function coveredByAnswers(word, topics) { // Same as bot.py's covered_by_answers: does one of her matched answers use this treatment word? Then her answer wins.
  const own = topics.flatMap((topic) => topic.keywords); // Every trigger word of the answers that matched.
  return own.some((keyword) => mentions(word, [keyword]) || mentions(keyword, [word])); // One starts a word of the other, e.g. "lash" and "lash lift".
} // End of coveredByAnswers.

function unlistedTreatment(text, topics = []) { // Same as bot.py's unlisted_treatment: the first listed treatment in the email that none of her matched answers covers, or null.
  const lowered = text.toLowerCase(); // Ignore capitals.
  return unlistedWords().find((word) => mentions(lowered, [word]) && !coveredByAnswers(word, topics)) || null; // E.g. "balayage".
} // End of unlistedTreatment.

function classify(text, topics) { // Same as bot.py: answer, hand off, or leave for Latoya?
  const lowered = text.toLowerCase(); // Ignore capitals.
  if (mentions(lowered, state.fixed.escalate_keywords)) return { kind: "handoff", topics: [] }; // Complaint or wants a person: hand off.
  let found = topics.filter((topic) => mentions(lowered, topic.keywords)); // Every topic whose words appear.
  if (found.some((topic) => topic.id === "cancel")) found = found.filter((topic) => topic.id !== "booking"); // Cancelling: don't also send the booking answer.
  const unlisted = unlistedTreatment(lowered, found); // A treatment that can't be booked on Bokadirekt, like balayage, that none of her own answers covers?
  if (unlisted) return { kind: "unlisted", topics: found, unlisted }; // Yes: only a draft and a flag, never sent by itself.
  return found.length ? { kind: "answer", topics: found } : { kind: "unknown", topics: [] }; // Answer if anything matched.
} // End of classify.

function namedStaff(text) { // Same as bot.py: did they name a stylist?
  const lowered = text.toLowerCase(); // Ignore capitals.
  const found = state.fixed.staff.filter((person) => mentions(lowered, [person.name.toLowerCase()])); // Everyone named.
  const others = found.filter((person) => !person.owner); // Not Latoya, since "Hej Latoya" is often just a greeting.
  const person = (others.length ? others : found)[0]; // Prefer someone else, otherwise Latoya.
  return person ? { name: person.name, link: state.fixed.staff_link_base + person.id } : null; // Their name and booking link, or nobody.
} // End of namedStaff.

function isoDate(day) { // Writes a date as "2026-12-27", in the phone's own time zone (Sweden for her): what is this day called in settings.json?
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-"); // Year, month and day, with leading zeros.
} // End of isoDate.

function todayIso(plusDays) { // Today's date, or a day a few days from now, as "2026-12-05": what day is it?
  const day = new Date(); // Now.
  day.setDate(day.getDate() + (plusDays || 0)); // Move ahead if asked; the browser handles month and year ends.
  return isoDate(day); // As text.
} // End of todayIso.

function validDate(text) { // Checks a "2026-12-27" date the way bot.py reads it: is it a real day?
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false; // Not that shape.
  const [year, month, day] = text.split("-").map(Number); // Its parts.
  const check = new Date(year, month - 1, day); // Build it…
  return check.getFullYear() === year && check.getMonth() === month - 1 && check.getDate() === day; // …and make sure it didn't roll over, like 31 February.
} // End of validDate.

function currentHoliday() { // Her holiday, read exactly like bot.py's read_settings: {until: "2026-12-27" or null}, or null if she's working: is she away right now?
  if (state.settingsStatus !== "ok") return null; // No file or unreadable: the bot treats that as working.
  const holiday = state.settings.holiday; // E.g. {"on": true, "until": "2026-12-27"}.
  if (!holiday || typeof holiday !== "object" || holiday.on !== true) return null; // Not clearly switched on.
  const until = validDate(holiday.until) ? holiday.until : null; // The return day, or null for "snart".
  if (until && until <= todayIso()) return null; // The return day has come: the bot answers as usual again.
  return { until }; // She's away.
} // End of currentHoliday.

function holidayDateText(until, lang) { // Same as bot.py's holiday_date_text: "den 27 december", "on 27 December 2027" or "snart": when is she back, in words?
  const fixed = state.fixed; // The fixed texts, with month names.
  if (!until) return fixed ? fixed.holiday_date["no_date_" + lang] : lang === "sv" ? "snart" : "soon"; // No day chosen.
  const [year, month, day] = until.split("-").map(Number); // Its parts.
  const thisYear = new Date().getFullYear(); // The year now.
  const yearText = year !== thisYear ? " " + year : ""; // The year only when it isn't this year.
  if (!fixed) return (lang === "sv" ? "den " : "on ") + new Date(year, month - 1, day).toLocaleDateString(lang === "sv" ? "sv-SE" : "en-GB", { day: "numeric", month: "long" }) + yearText; // Fixed texts missing: the browser's own month names.
  return fixed.holiday_date[lang].split("{day}").join(String(day)).split("{month}").join(fixed.months[lang][month - 1]) + yearText; // E.g. "den 27 december".
} // End of holidayDateText.

function holidayReply(lang, until) { // Same as bot.py's holiday_reply: both languages, hers first, then the signature: what do customers get while she's away?
  const fixed = state.fixed; // The fixed texts.
  const other = lang === "sv" ? "en" : "sv"; // The other language.
  const parts = [lang, other].map((code) => fixed.holiday[code].split("{date}").join(holidayDateText(until, code)).split("{link}").join(fixed.booking_link)); // Both texts, date and link filled in.
  return parts.join("\n\n") + "\n\n" + fixed.signature[lang]; // Both, then the signature.
} // End of holidayReply.

function cleanWords(words) { // Same as rules.py's clean_words: trimmed, lowercase, no blanks: which words do we look for?
  return (Array.isArray(words) ? words : []).map((word) => String(word).trim().toLowerCase()).filter(Boolean); // Clean words only.
} // End of cleanWords.

function loadServiceRules(data) { // Same as rules.py's load_service_rules: services.json into ready match rules; anything broken means none: which treatments get their own link?
  try { // A broken file must never break the page.
    const services = new Map(data.services.map((item) => [item.id, { name: String(item.name).trim(), link: String(item.link).trim() }])); // Every service by its number.
    const lengths = {}; // The words for short, medium and long hair.
    for (const [key, words] of Object.entries(data.lengths || {})) lengths[key] = cleanWords(words); // Cleaned.
    const notes = state.fixed.service_note || {}; // The "choose another length/size" sentences.
    return data.match.flatMap((rule) => { // Each rule, most specific first.
      const words = cleanWords(rule.words); // The words that pick it.
      if (!words.length || !services.has(rule.service)) return []; // No words, or its service is gone: skipped, as in the bot.
      const variants = (rule.variants || []).map((variant) => ({ words: "length" in variant ? lengths[variant.length] || [] : cleanWords(variant.words), service: services.get(variant.service) })).filter((variant) => variant.words.length && variant.service); // The usable exact choices.
      const note = Object.prototype.hasOwnProperty.call(notes, rule.note) ? rule.note : null; // "lengths" or "sizes", if that sentence exists.
      return [{ words, with: cleanWords(rule.with), service: services.get(rule.service), variants, note }]; // The ready rule.
    }); // End of the rules.
  } catch (error) { console.error(error); return []; } // Wrong shape: no service links.
} // End of loadServiceRules.

function serviceByLink(url) { // Finds the treatment a booking link belongs to: which service is this link for?
  for (const rule of state.serviceRules) { // Each rule…
    if (rule.service.link === url) return rule.service; // …its usual service…
    const variant = rule.variants.find((item) => item.service.link === url); // …or one of its exact choices.
    if (variant) return variant.service; // Found.
  } // End of the rules.
  return null; // Not a treatment link.
} // End of serviceByLink.

function namedService(text) { // Same as bot.py's named_service: which treatment does the email name, if any?
  const lowered = text.toLowerCase(); // Ignore capitals.
  for (const rule of state.serviceRules) { // Most specific first.
    if (!mentions(lowered, rule.words)) continue; // Its words aren't there.
    if (rule.with.length && !mentions(lowered, rule.with)) continue; // It also needs another word, which is missing.
    const chosen = []; // The exact choices the email points to.
    for (const variant of rule.variants) if (mentions(lowered, variant.words) && !chosen.includes(variant.service)) chosen.push(variant.service); // Each mentioned one, once.
    if (chosen.length === 1) return { ...chosen[0], note: null }; // Exactly one: that service, no guessing.
    return { ...rule.service, note: rule.variants.length ? rule.note : null }; // The usual service, with the note when there were choices.
  } // End of the rules.
  return null; // No treatment named.
} // End of namedService.

function serviceParagraph(service, lang) { // Same as bot.py's service_paragraph: the "book this treatment" paragraph.
  const fixed = state.fixed; // The fixed texts.
  let text = fixed.service_booking_answer[lang].split("{service}").join(service.name).split("{link}").join(service.link); // Name and link filled in.
  if (service.note) text += " " + fixed.service_note[service.note][lang].split("{link}").join(fixed.booking_link); // "Choose another length here", with the general page.
  return text; // The paragraph.
} // End of serviceParagraph.

function simulate(body) { // Runs a pretend email through the same steps as bot.py's handle(): what would the bot do?
  const fixed = state.fixed; // The fixed texts.
  const text = stripQuoted("\n" + body); // Same as the bot: empty subject, a line break, then the text.
  const lang = isSwedish(text) ? "sv" : "en"; // Reply language.
  if (!botIsOn()) return { kind: "off", topics: [], lang, reply: "" }; // Switched off: a real run doesn't even log in, like bot.py's run().
  const result = classify(text, usableTopics()); // The decision.
  const holiday = currentHoliday(); // Is she away?
  if (holiday) return { kind: "holiday", handoff: result.kind === "handoff", unlisted: result.unlisted || null, topics: [], lang, reply: holidayReply(lang, holiday.until) }; // Away: everyone gets the away reply; complaints only as a draft.
  const signature = "\n\n" + fixed.signature[lang]; // The sign-off.
  if (result.kind === "handoff") return { ...result, lang, reply: fixed.handoff[lang] + signature }; // Hand-off reply.
  if (result.kind === "unlisted" && !result.topics.length) return { ...result, lang, reply: fixed.handoff[lang] + signature }; // Unlisted treatment and nothing else asked: the short hand-off note as a draft, like bot.py's unlisted_draft.
  if (result.kind === "unknown") return { ...result, lang, reply: "" }; // No reply.
  const person = namedStaff(text); // A named stylist, if any.
  const service = namedService(text); // A named treatment, if any.
  const parts = [fixed.greeting[lang]]; // Start with the greeting.
  for (const topic of result.topics) { // One paragraph per matched question.
    if (topic.id === "booking" && person) parts.push(fixed.staff_booking_answer[lang].split("{name}").join(person.name).split("{link}").join(person.link)); // That stylist's own link.
    else if (topic.id === "booking" && service) parts.push(serviceParagraph(service, lang)); // That treatment's own link.
    else parts.push(topic.answer[lang]); // The normal answer.
  } // End of the paragraphs.
  const ids = result.topics.map((topic) => topic.id); // Which questions were answered.
  if (service && !ids.includes("booking") && !ids.includes("cancel") && parts.some((part) => part.includes(fixed.booking_link))) parts.push(serviceParagraph(service, lang)); // Only the general page offered: add the direct link, as in bot.py.
  parts.push(fixed.closing[lang] + signature); // "Reply if you need more" and the signature.
  return { ...result, lang, reply: parts.join("\n\n") }; // The whole reply, paragraphs separated by blank lines.
} // End of simulate.

// ---------- Screens and addresses: every screen has its own address, so links and the back button just work ----------

function topicById(id) { return state.data.topics.find((topic) => topic.id === id); } // Finds a question by its id: which question is this?

function hashFor(view) { // The address of a screen: what goes after # in the page address?
  if (view.name === "detail") return "#fraga/" + encodeURIComponent(view.id); // One question, e.g. #fraga/prices.
  if (view.name === "edit") return view.isNew ? "#ny" : "#andra/" + encodeURIComponent(view.id); // Editing, or a new question.
  return "#"; // The start page.
} // End of hashFor.

function parseHash(hash) { // Reads a page address back into a screen: which screen does this address mean?
  const path = decodeURIComponent((hash || "").replace(/^#/, "")); // The part after #.
  if (path.startsWith("fraga/")) return { name: "detail", id: path.slice(6) }; // A question.
  if (path.startsWith("andra/")) return { name: "edit", id: path.slice(6) }; // Editing a question.
  if (path === "ny") return { name: "edit", isNew: true }; // A new question.
  return { name: "list" }; // Anything else: the start page.
} // End of parseHash.

const currentHash = () => location.hash || "#"; // The address now, with an empty one meaning the start page.

function newDraft(topic) { // Makes a working copy she can change; nothing real changes until she saves: what is she editing?
  const source = topic || { id: "topic-" + Date.now().toString(36), title: "", icon: DEFAULT_ICON, summary: "", keywords: [], answer: { sv: "", en: "" } }; // An existing question, or a new empty one with a unique id.
  return { // The working copy.
    id: source.id, // Its fixed id.
    isNew: !topic, // Is it brand new?
    title: source.title || "", // Its name.
    icon: iconName(source.icon), // Its icon; an old emoji becomes its line icon, so saving tidies it up.
    summary: source.summary || "", // Its one-line description.
    keywords: [...(source.keywords || [])], // A copy of its words.
    sv: toTags(source.answer?.sv || ""), // Swedish reply, links shown as tags.
    en: toTags(source.answer?.en || ""), // English reply, links shown as tags.
  }; // End of the working copy.
} // End of newDraft.

const draftView = () => (state.draft.isNew ? { name: "edit", isNew: true } : { name: "edit", id: state.draft.id }); // The screen the current draft belongs to.
const isDirty = () => Boolean(state.draft) && JSON.stringify(state.draft) !== state.draftStart; // Has she changed anything since editing began?

function show(view) { // Draws a screen for an address: what should she see now?
  if (view.name === "detail" && !topicById(view.id)) { replacing = true; location.replace("#"); return; } // That question no longer exists: start page.
  if (view.name === "edit") { // An editing screen.
    if (!state.draft || hashFor(draftView()) !== hashFor(view)) { // Not already editing this one: start fresh.
      const topic = view.isNew ? null : topicById(view.id); // The question to edit, if it exists.
      if (!view.isNew && !topic) { replacing = true; location.replace("#"); return; } // Unknown question: start page.
      state.draft = newDraft(topic); // A fresh working copy.
      state.draftStart = JSON.stringify(state.draft); // Remember how it started.
      state.step = 0; // Begin at step 1.
    } // End of starting.
  } else state.draft = null; // Any other screen: nothing being edited.
  state.view = view; // Remember the screen.
  Object.assign(state, { confirmDelete: false, confirmCancel: false, confirmSend: false, modeSaved: "", powerSaved: "", holidayForm: false, holidayError: "", holidaySaved: "", unlistedSaved: "", unlistedUndo: "", unlistedError: "", englishOpen: false, error: "", notice: null }); // Fresh screen: close any open boxes and old messages.
  render(); // Draw it.
  window.scrollTo(0, 0); // Start at the top.
} // End of show.

const trail = []; // The addresses she has visited in this tab, oldest first, so we know what the phone's back button would show: where has she been?
let replacing = false; // True for a moment while we swap the current address instead of adding one: is the next address change a swap?

function canGoBackTo(hash) { return trail.length > 1 && trail[trail.length - 2] === hash; } // Is the screen just before this one the given address?

function leaveTo(view) { // Leaves the current screen for another, stepping back when that's the screen before: where next?
  state.draft = null; // Nothing being edited any more, so no "unsaved changes" question.
  const target = hashFor(view); // The address to go to.
  if (canGoBackTo(target)) history.back(); // The screen before is that one: step back, so the back button doesn't repeat screens.
  else { replacing = true; location.replace(target); } // Otherwise swap this screen for the new one.
} // End of leaveTo.

window.addEventListener("hashchange", () => { // The address changed (a link, the back button, or our own code): which screen now?
  if (!state.data) return; // Not logged in: the login screen stays.
  const target = parseHash(location.hash); // The screen the new address means.
  if (state.view.name === "edit" && isDirty() && hashFor(target) !== hashFor(state.view)) { // Leaving the editor with unsaved changes.
    history.pushState(null, "", hashFor(state.view)); // Put the editor's address back without leaving.
    state.confirmCancel = true; // Ask whether to throw the changes away.
    render(); // Show the question.
    window.scrollTo(0, 0); // At the top.
    return; // Wait for her answer.
  } // End of the unsaved check.
  const now = currentHash(); // The new address.
  if (replacing) trail[trail.length - 1] = now; // We swapped the screen: replace the last address.
  else if (canGoBackTo(now)) trail.pop(); // She stepped back: forget the screen she left.
  else trail.push(now); // She went forward: add the new screen.
  replacing = false; // The swap, if any, is done.
  show(target); // Show the new screen.
}); // End of the address handling.

window.addEventListener("beforeunload", (event) => { if (isDirty()) event.preventDefault(); }); // Warn before closing the page with unsaved changes: will her typing be lost?
history.scrollRestoration = "manual"; // The page decides where to scroll after going back, not the browser: does every screen start at its top?

// ---------- Drawing the screens ----------

function render() { // Draws the current screen: what should she see now?
  const app = $("app"); // The main area.
  headingCount = 0; // Fresh heading ids for this drawing.
  app.replaceChildren(); // Remove the old screen.
  document.body.classList.toggle("editing", state.view.name === "edit" && Boolean(state.data)); // Room for the Spara bar while editing.
  $("footer").hidden = !state.data; // Bottom links only when logged in.
  applyLanguage(); // Labels in the chosen language.
  if (!state.data) return; // Not logged in: login is drawn separately.
  if (state.notice) app.append(problemBox(state.notice.text, state.notice.isError ? "error" : "good")); // Any message at the top.
  if (state.view.name === "detail") renderDetail(app, topicById(state.view.id)); // One question.
  else if (state.view.name === "edit") renderEdit(app); // The editor.
  else renderList(app); // The start page.
  focusProblem(); // Bring any new problem to her attention.
} // End of render.

function applyLanguage() { // Puts the fixed page labels in the chosen language: what do the title and bottom links say?
  document.documentElement.lang = state.lang; // Tell the browser the language.
  document.querySelectorAll("[data-text]").forEach((node) => { node.textContent = t(node.dataset.text); }); // Title, skip link, log out.
  $("lang-button").textContent = t("otherLang"); // Language link text.
  $("lang-button").lang = state.lang === "sv" ? "en" : "sv"; // That link is in the other language, so screen readers pronounce it right.
} // End of applyLanguage.

function problemBox(text, className) { // A message box that screen readers announce: how are problems shown?
  const box = el("p", className, text); // The box with its text.
  if (className === "error") { box.setAttribute("role", "alert"); box.tabIndex = -1; box.classList.add("focus-target"); } // Problems are announced and can receive focus.
  return box; // Hand it back.
} // End of problemBox.

function focusProblem() { // Moves focus to a new problem, without popping up the phone keyboard: will she notice what went wrong?
  if (!state.focusError) return; // Nothing new to point at.
  state.focusError = false; // Only once.
  const box = document.querySelector("#app .focus-target"); // The problem box.
  if (box) { box.focus({ preventScroll: true }); box.scrollIntoView({ block: "center", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" }); } // Focus it and bring it into view.
} // End of focusProblem.

function textField(parent, { id, name, label, value, onInput, multiline, placeholder, labelledBy, className }) { // Adds a text box that updates the working copy as she types: how is each box built?
  if (label) { const tag = el("label", null, label); tag.htmlFor = id; parent.append(tag); } // A visible label, linked to the box.
  const box = el(multiline ? "textarea" : "input", className); // A one-line box or a big text area.
  if (!multiline) box.type = "text"; // One-line box.
  Object.assign(box, { id, name, value, autocomplete: "off" }); // Its id, a meaningful name, the current text, no password-manager pop-ups.
  if (placeholder) box.placeholder = placeholder; // Grey example text.
  if (labelledBy) box.setAttribute("aria-labelledby", labelledBy); // Labelled by the heading above instead.
  box.addEventListener("input", () => onInput(box.value)); // Save to the working copy on every keystroke.
  parent.append(box); // Show it.
  return box; // Hand back the box.
} // End of textField.

function renderLogin(message) { // Draws the login screen: how does she get in?
  const app = $("app"); // The main area.
  app.replaceChildren(); // Clear it.
  $("footer").hidden = true; // No bottom links before login.
  document.body.classList.remove("editing"); // No Spara bar.
  applyLanguage(); // Labels in the chosen language.
  if (message) app.append(problemBox(message, "error")); // Why she's here, if there's a reason.
  const panel = el("section", "panel"); // A box for the form.
  panel.append(el("h2", null, t("welcome")), el("p", null, t("loginHelp"))); // Heading and explanation.
  const input = textField(panel, { id: "pin-input", name: "pin", label: t("keyLabel"), value: "", onInput: () => {} }); // The PIN box.
  input.type = "password"; // Hidden like a password.
  input.inputMode = "numeric"; // The phone shows the number pad.
  input.pattern = "[0-9]*"; // Older iPhones need this too for the number pad on a hidden field.
  input.autocomplete = "current-password"; // The phone may offer to remember it.
  input.maxLength = 12; // At most 12 digits.
  input.spellcheck = false; // No spelling marks.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") runBusy(login); }); // Enter also logs in.
  panel.append(button("btn btn-primary", t("loginButton"), () => runBusy(login))); // Login button.
  app.append(panel); // Show it.
} // End of renderLogin.

function renderLoadError() { // Draws a calm "couldn't load" screen with a retry button: what if loading fails?
  const app = $("app"); // The main area.
  app.replaceChildren(problemBox(t("loadFailed"), "error"), button("btn btn-primary", t("tryAgain"), () => runBusy(startUp))); // Message and retry.
} // End of renderLoadError.

function currentMode() { // The mode the bot will use, read exactly like bot.py does: "draft", "send", or null if unknown: which option is on?
  if (state.settingsStatus !== "ok") return null; // No file yet, or it couldn't be read: we can't tell.
  const value = typeof state.settings.mode === "string" ? state.settings.mode.trim().toLowerCase() : ""; // The word in the file, tidied.
  return value === "send" ? "send" : "draft"; // Only a clear "send" sends; anything else means drafts, as in bot.py.
} // End of currentMode.

function renderModeSwitch(app) { // Draws the big draft/send switch at the top of the start page: how does the bot reply right now?
  const box = el("section", "block"); // The switch part, with a hairline above it, under the holiday part.
  const heading = section(box, t("modeTitle"), t("modeHelp")); // Heading with "?".
  if (state.settingsStatus === "error") { box.append(el("p", "note", t("modeUnavailable"))); app.append(box); return; } // Couldn't read it: say so, show no switch.
  const now = currentMode(); // Which option is on.
  const group = el("div", "mode-switch"); // The two big options.
  group.setAttribute("role", "group"); // One group of choices…
  group.setAttribute("aria-labelledby", heading.id); // …called "Hur boten svarar".
  for (const option of [{ mode: "draft", icon: "pencil", title: "modeDraft", sub: "modeDraftSub" }, { mode: "send", icon: "send", title: "modeSend", sub: "modeSendSub" }]) { // Drafts first, the safe choice.
    const isOn = now === option.mode; // Is this the one that's on?
    const choice = button("mode-option", undefined, () => chooseMode(option.mode), option.icon); // A big button with its icon.
    choice.setAttribute("aria-pressed", String(isOn)); // Screen readers hear whether it's on.
    const words = el("span", "mode-text"); // Its words.
    words.append(el("span", "mode-title", t(option.title)), el("span", "mode-sub", t(option.sub))); // Name and one plain line.
    if (isOn) words.append(withIcon(el("span", "mode-on", t("modeOn")), "check")); // "På nu" with a tick on the one that's on.
    choice.append(words); // Words after the icon.
    group.append(choice); // Add it.
  } // End of the options.
  box.append(group); // Show them.
  const saved = el("p", state.modeSaved ? "good" : "visually-hidden", state.modeSaved); // A green "it's saved" line right under the switch, where she's looking.
  saved.setAttribute("role", "status"); // Screen readers announce it when it appears.
  saved.id = "mode-saved"; // So the page can find it.
  if (state.modeSaved) saved.prepend(lineIcon("check")); // A tick before the words.
  box.append(saved); // Show it (empty and invisible until there is something to say).
  if (state.confirmSend) { // She tapped "skickar själv": ask first.
    const ask = el("div", "confirm"); // Red-edged box.
    const question = el("p", "confirm-question", t("confirmSend")); // The question.
    question.tabIndex = -1; // Can receive focus, so keyboard and screen-reader users land on it.
    ask.append(question, el("p", "hint", t("confirmSendSafe"))); // The question, and what stays safe.
    ask.append(button("btn btn-primary", t("yesSend"), () => setMode("send"), "send")); // Yes.
    ask.append(button("btn", t("cancel"), () => { state.confirmSend = false; render(); })); // Cancel: nothing changes.
    box.append(ask); // Show it under the switch.
  } // End of the question.
  box.append(el("p", "hint", t("modeTiming"))); // When a change takes effect.
  app.append(box); // Show the switch part.
} // End of renderModeSwitch.

function chooseMode(mode) { // She tapped one of the two options: what happens?
  if (mode === currentMode() && state.settingsStatus === "ok") return; // Already on: nothing to do.
  state.modeSaved = ""; // A new choice: clear the old "saved" line.
  if (mode === "draft") { setMode("draft"); return; } // Back to drafts is always safe: no question.
  state.confirmSend = true; // Sending on her own: ask first.
  render(); // Show the question.
  const question = document.querySelector(".confirm-question"); // The question text.
  if (question) { question.focus({ preventScroll: true }); question.scrollIntoView({ block: "center", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" }); } // Bring it to her attention.
} // End of chooseMode.

function setMode(mode) { // Saves the new mode to settings.json: how does her choice reach the bot?
  const next = { ...state.settings, mode }; // The settings with the new mode, keeping anything else in the file.
  runBusy(async () => { // Save with buttons paused.
    const saved = await saveJson(CONFIG.settingsPath, next, state.settingsSha, t(mode === "send" ? "commitModeSend" : "commitModeDraft")); // Upload with a note saying what changed.
    state.confirmSend = false; // The question is answered either way.
    if (saved.result === "ok") { Object.assign(state, { settings: next, settingsSha: saved.sha, settingsStatus: "ok", modeSaved: t(mode === "send" ? "modeSavedSend" : "modeSavedDraft") }); render(); } // Saved: the switch moves and a green line under it says so.
    else if (saved.result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(saved.result === "conflict" ? "modeConflict" : saved.result)); // Other problem: explain; the switch still shows the old mode.
  }); // End of the save.
} // End of setMode.

function holidayWords(titleKey, subText, isOn) { // The words inside the big holiday option: title, one line, and "På nu" when it's on: what does the option say?
  const words = el("span", "mode-text"); // The words.
  words.append(el("span", "mode-title", t(titleKey)), el("span", "mode-sub", subText)); // Name and one plain line.
  if (isOn) words.append(withIcon(el("span", "mode-on", t("modeOn")), "check")); // "På nu" with a tick.
  return words; // Hand them back.
} // End of holidayWords.

function botIsOn() { // Same as bot.py's read_settings: only a clear false switches the bot off: will it touch her email at all?
  return state.settings?.on !== false; // On unless she switched it off.
} // End of botIsOn.

function renderPower(app) { // Draws the "Boten är på / av" switch at the very top of the start page: is the bot working at all?
  const box = el("section", "panel"); // The first part of the page.
  const heading = section(box, t("powerTitle"), t("powerHelp")); // Heading with "?".
  if (state.settingsStatus === "error") { box.append(el("p", "note", t("powerUnavailable"))); app.append(box); return; } // Couldn't read it: say so, show no switch.
  const on = botIsOn(); // Which option is on.
  const group = el("div", "mode-switch"); // The two big options.
  group.setAttribute("role", "group"); // One group of choices…
  group.setAttribute("aria-labelledby", heading.id); // …called "Boten är på eller av".
  for (const option of [{ on: true, icon: "power", title: "powerOn", sub: "powerOnSub" }, { on: false, icon: "pause", title: "powerOff", sub: "powerOffSub" }]) { // On first.
    const isOn = on === option.on; // Is this the one that's chosen?
    const choice = button("mode-option power-option", undefined, () => setPower(option.on), option.icon); // A big button with its icon.
    choice.setAttribute("aria-pressed", String(isOn)); // Screen readers hear which one is chosen.
    const words = el("span", "mode-text"); // Its words.
    words.append(el("span", "mode-title", t(option.title)), el("span", "mode-sub", t(option.sub))); // Name and one plain line.
    if (isOn) words.append(withIcon(el("span", "mode-on", t("powerNow")), "check")); // "Just nu" with a tick on the chosen one ("På nu" would read oddly on "Boten är av").
    choice.append(words); // Words after the icon.
    group.append(choice); // Add it.
  } // End of the options.
  box.append(group); // Show them.
  const saved = el("p", state.powerSaved ? "good" : "visually-hidden", state.powerSaved); // A green "it's saved" line right under the switch.
  saved.setAttribute("role", "status"); // Screen readers announce it when it appears.
  saved.id = "power-saved"; // So the page can find it.
  if (state.powerSaved) saved.prepend(lineIcon("check")); // A tick before the words.
  box.append(saved); // Show it (empty and invisible until there is something to say).
  if (!on) box.append(el("p", "note", t("powerOffNote"))); // While off: the settings below wait.
  else box.append(statusLine()); // While on: how the last run went.
  app.append(box); // Show the part.
} // End of renderPower.

function whenText(iso) { // Writes a run's time in plain words, e.g. "i dag 14:30" or "3 december 14:30": when was that?
  const then = new Date(iso); // The time.
  const time = then.toLocaleTimeString(state.lang === "sv" ? "sv-SE" : "en-GB", { hour: "2-digit", minute: "2-digit" }); // "14:30".
  const day = (date) => isoDate(date); // A date as "2026-12-05".
  const today = new Date(); // Now.
  const yesterday = new Date(today.getTime() - 86400000); // A day ago.
  if (day(then) === day(today)) return t("today") + " " + time; // Today.
  if (day(then) === day(yesterday)) return t("yesterday") + " " + time; // Yesterday.
  return then.toLocaleDateString(state.lang === "sv" ? "sv-SE" : "en-GB", { day: "numeric", month: "long" }) + " " + time; // Another day.
} // End of whenText.

function statusLine() { // One line about the bot's last run on the laptop: is it working?
  const status = state.status; // From status.json.
  const line = el("p", "hint", t("statusNever")); // No run yet, unless below says otherwise.
  line.id = "bot-status"; // So tests and screen readers can find it.
  if (!status || !status.time || Number.isNaN(new Date(status.time).getTime())) return line; // Nothing yet.
  const when = whenText(status.time); // When.
  if (status.ok || status.kind === "off") { line.textContent = t("statusOk", { when }); return line; } // Worked.
  const problem = el("p", "error", t({ login: "statusLogin", network: "statusNetwork", nopassword: "statusNoPassword" }[status.kind] || "statusOther", { when }) + (status.alerted ? " " + t("statusAlerted") : "")); // What went wrong, and whether Austin knows.
  problem.id = "bot-status"; // Same id.
  return problem; // The red line.
} // End of statusLine.

function setPower(on) { // Saves on or off to settings.json, keeping every other setting: how does her choice reach the bot?
  if (on === botIsOn() && state.settingsStatus === "ok") return; // Already like that: nothing to do.
  const next = { mode: "draft", ...state.settings, on }; // The settings with the switch; a brand-new file also gets the safe draft mode.
  state.powerSaved = ""; // Clear the old green line.
  runBusy(async () => { // Save with buttons paused; off or on are both safe, so no question.
    const saved = await saveJson(CONFIG.settingsPath, next, state.settingsSha, t(on ? "commitPowerOn" : "commitPowerOff")); // Upload with a note saying what changed.
    if (saved.result === "ok") { Object.assign(state, { settings: next, settingsSha: saved.sha, settingsStatus: "ok", powerSaved: t(on ? "powerSavedOn" : "powerSavedOff"), testResult: null }); render(); } // Saved: the switch moves, a green line says so; an old test answer would now be wrong.
    else if (saved.result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(saved.result === "conflict" ? "powerConflict" : saved.result)); // Other problem: explain; the switch still shows the old choice.
  }); // End of the save.
} // End of setPower.

function renderHoliday(app) { // Draws the "Jag är ledig" switch near the top of the start page: is she away, and until when?
  const box = el("section", "block"); // The holiday part, with a hairline above it, under the on/off switch.
  section(box, t("holidayTitle"), t("holidayHelp")); // Heading with "?".
  if (state.settingsStatus === "error") { box.append(el("p", "note", t("holidayUnavailable"))); app.append(box); return; } // Couldn't read it: say so, show no switch.
  const holiday = currentHoliday(); // Is she away right now?
  if (holiday) { // She's away: show it as a status, like an option that is on.
    const status = el("div", "mode-option holiday-status"); // Looks like the big option, but isn't a button, so a tap can't switch anything by mistake.
    status.append(lineIcon("sun"), holidayWords("holidayOnTitle", t("holidayBack", { date: holidayDateText(holiday.until, state.lang) }), true)); // Sun, "Du är ledig", "Tillbaka den 27 december", "På nu".
    box.append(status); // Show it.
  } else if (!state.holidayForm) { // She's working and the date box is closed.
    const choice = button("mode-option holiday-open", undefined, openHolidayForm, "sun"); // One big option with a sun.
    choice.append(holidayWords("holidayOff", t("holidayOffSub"), false)); // "Jag är ledig" and what it does.
    box.append(el("div", "mode-switch")); // Same spacing as the draft/send switch…
    box.lastChild.append(choice); // …with the option inside.
  } // End of the switch.
  const saved = el("p", state.holidaySaved ? "good" : "visually-hidden", state.holidaySaved); // A green "it's saved" line right under the switch.
  saved.setAttribute("role", "status"); // Screen readers announce it when it appears.
  saved.id = "holiday-saved"; // So the page can find it.
  saved.tabIndex = -1; // Can receive focus after the date box closes, so keyboard users aren't left nowhere.
  if (state.holidaySaved) saved.prepend(lineIcon("check")); // A tick before the words.
  box.append(saved); // Show it (empty and invisible until there is something to say).
  if (state.holidayForm) box.append(holidayForm(Boolean(holiday))); // The "Vilken dag är du tillbaka?" box.
  else if (holiday) { // Away and the box is closed: show what customers get, and the two buttons.
    if (state.fixed) { // The texts are loaded, so the away reply can be shown.
      box.append(el("p", "hint", t("holidayPreview"))); // "Så här svarar boten alla som mejlar:".
      const thread = el("div", "thread holiday-preview"); // The bot's side.
      thread.append(richText(holidayReply(state.lang, holiday.until), "bubble bubble-bot")); // The away reply exactly as sent, links as names.
      box.append(thread); // Show it.
    } // End of the preview.
    box.append(el("p", "note", t("holidaySafe"))); // Everything is flagged, complaints stay drafts.
    box.append(button("btn btn-primary", t("holidayEnd"), endHoliday, "check")); // "Jag är tillbaka nu".
    box.append(button("btn holiday-open", t("holidayChangeDate"), openHolidayForm, "calendar")); // "Ändra dagen".
  } // End of the away part.
  app.append(box); // Show the holiday part.
} // End of renderHoliday.

function holidayForm(isAway) { // The box for picking the return day: which day is she back?
  const form = el("div", "holiday-form"); // Calm stone edge.
  form.tabIndex = -1; // Can receive focus when it opens on a phone, without being a stop when tabbing.
  form.setAttribute("role", "group"); // One group…
  form.setAttribute("aria-labelledby", "holiday-date-label"); // …called "Vilken dag är du tillbaka?", read out when it gets focus.
  const label = el("label", null, t("holidayDateLabel")); // "Vilken dag är du tillbaka?".
  label.htmlFor = "holiday-date"; // Linked to the date box.
  label.id = "holiday-date-label"; // So the box around it can be named by it.
  form.append(label); // Show it.
  const input = el("input"); // The date box; phones open their own calendar.
  Object.assign(input, { type: "date", id: "holiday-date", name: "tillbaka", autocomplete: "off", value: state.holidayDate, min: todayIso(1), max: todayIso(HOLIDAY_MAX_DAYS) }); // Tomorrow at the earliest, a year ahead at most; no autofill suggestions.
  input.setAttribute("aria-describedby", "holiday-date-hint" + (state.holidayError ? " holiday-date-error" : "")); // Screen readers read the hint, and the problem if there is one.
  if (state.holidayError) input.setAttribute("aria-invalid", "true"); // Marked as needing a fix.
  const remember = () => { state.holidayDate = input.value; }; // Keep the picked day in memory.
  input.addEventListener("input", remember); // As she picks…
  input.addEventListener("change", remember); // …and when the calendar closes.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); remember(); submitHoliday(); } }); // Enter saves.
  if (state.holidayError) { const problem = problemBox(state.holidayError, "error"); problem.id = "holiday-date-error"; form.append(problem); } // What's wrong with the day, above the box.
  form.append(input); // Show the date box.
  const hint = el("p", "hint", t("holidayDateHint")); // What happens on that day, and what an empty box means.
  hint.id = "holiday-date-hint"; // So the box can point to it.
  form.append(hint); // Show it.
  form.append(button("btn btn-primary", t(isAway ? "holidaySaveDate" : "holidayTurnOn"), submitHoliday, "sun")); // "Slå på ledigt", or "Spara dagen" when changing.
  form.append(button("btn", t("cancel"), closeHolidayForm)); // "Avbryt": nothing changes.
  return form; // Hand it back.
} // End of holidayForm.

function openHolidayForm() { // She tapped "Jag är ledig" or "Ändra dagen": open the date box.
  Object.assign(state, { holidayForm: true, holidayDate: currentHoliday()?.until || "", holidayError: "", holidaySaved: "" }); // Start from the current day, if any.
  render(); // Show the box.
  const form = document.querySelector(".holiday-form"); // The box with the date in it.
  if (!form) return; // Not drawn (shouldn't happen).
  const target = FINE_POINTER.matches ? $("holiday-date") : form; // With a mouse: straight into the date. On a phone: the box itself, so no calendar or keyboard pops up uninvited.
  target.focus({ preventScroll: true }); // Screen readers and keyboards land here.
  form.scrollIntoView({ block: "center", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" }); // Bring it into view.
} // End of openHolidayForm.

function closeHolidayForm() { // "Avbryt": close the date box without saving.
  Object.assign(state, { holidayForm: false, holidayError: "" }); // Closed, no problem showing.
  render(); // Redraw.
  document.querySelector(".holiday-open")?.focus({ preventScroll: true }); // Back on the button that opened it.
} // End of closeHolidayForm.

function submitHoliday() { // Checks the picked day and turns holiday on (or saves the new day): is the day sensible?
  const until = state.holidayDate.trim(); // The day, or empty for "snart".
  let problem = ""; // Nothing wrong yet.
  if (until && !validDate(until)) problem = t("holidayBadDate"); // Not a real date.
  else if (until && until <= todayIso()) problem = t("holidayPast"); // Today or earlier: the bot would answer as usual at once.
  else if (until && until > todayIso(HOLIDAY_MAX_DAYS)) problem = t("holidayFar"); // More than a year ahead: probably the wrong year.
  if (problem) { state.holidayError = problem; state.focusError = true; render(); return; } // Explain, keep the box open.
  const changing = Boolean(currentHoliday()); // Already away, only the day changes?
  saveHoliday({ on: true, until }, changing ? "holidaySavedDate" : "holidaySavedOn", t("commitHolidayOn", { date: holidayDateText(until || null, "sv") })); // Save it, with a Swedish note like "Ledig, tillbaka den 27 december".
} // End of submitHoliday.

function endHoliday() { // "Jag är tillbaka nu": switch holiday off at once; that's always safe, so no question.
  saveHoliday({ on: false, until: "" }, "holidaySavedOff", t("commitHolidayOff")); // Save it.
} // End of endHoliday.

function saveHoliday(holiday, savedKey, message) { // Saves the holiday part of settings.json, keeping everything else: how does it reach the bot?
  const next = { mode: "draft", ...state.settings, holiday }; // The settings with the new holiday; a brand-new file also gets the safe draft mode.
  runBusy(async () => { // Save with buttons paused.
    const saved = await saveJson(CONFIG.settingsPath, next, state.settingsSha, message); // Upload with a note saying what changed.
    if (saved.result === "ok") { // Saved.
      Object.assign(state, { settings: next, settingsSha: saved.sha, settingsStatus: "ok", holidayForm: false, holidayError: "", holidayDate: "", holidaySaved: t(savedKey), testResult: null }); // The switch moves; an old test answer would now be wrong, so it goes.
      render(); // Redraw.
      $("holiday-saved")?.focus({ preventScroll: true }); // Focus the green line, so nobody is left on a button that disappeared.
    } else if (saved.result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(saved.result === "conflict" ? "holidayConflict" : saved.result)); // Other problem: explain; nothing changed.
  }); // End of the save.
} // End of saveHoliday.

function renderList(app) { // Draws the start page: the holiday switch, the draft/send switch, the test conversation, then the list of questions: what does she see first?
  renderPower(app); // "Boten är på / av" comes first.
  renderHoliday(app); // Then "Jag är ledig".
  renderModeSwitch(app); // Then how the bot replies.
  const test = el("section", "block"); // The test box, with a hairline above it.
  section(test, t("testTitle"), t("testHelp")); // Heading with "?".
  textField(test, { id: "test-input", name: "testmejl", label: t("testLabel"), value: state.testText, onInput: (value) => { state.testText = value; }, multiline: true, placeholder: t("testPlaceholder"), className: "compose" }); // The pretend email, shaped like a customer's message.
  test.append(button("btn btn-primary", t("testButton"), runTest)); // Test button.
  if (state.testResult) test.append(renderTestResult(state.testResult)); // The conversation, once she has tested.
  app.append(test); // Show the test box.

  const list = el("section", "block"); // The questions part.
  section(list, t("listTitle"), t("listHelp")); // Heading with "?".
  if (!state.data.topics.length) list.append(el("p", "hint", t("noTopics"))); // Empty list: say what to do.
  else { // There are questions.
    const group = el("ul", "group"); // One white list with dividers.
    for (const topic of state.data.topics) { // One row per question.
      const row = link("row", undefined, { name: "detail", id: topic.id }); // A real link to the question.
      const words = el("span", "row-text"); // Name and summary.
      words.append(el("span", "row-title", topic.title || t("untitled")), el("span", "row-summary", topic.summary || autoSummary(topic))); // Bold name, one line under it.
      row.append(icon(iconName(topic.icon), "row-icon"), words, icon("forward", "row-chevron")); // Icon, words, thin arrow.
      const item = el("li"); // The list item.
      item.append(row); // Put the row in.
      group.append(item); // Add it to the list.
    } // End of the rows.
    list.append(group); // Show the list.
  } // End of the questions.
  list.append(link("btn", t("addTopic"), { name: "edit", isNew: true }, false, "plus")); // Add a new question.
  app.append(list); // Show the questions part.
  renderUnlisted(app); // Then the treatments the bot never answers on its own.
} // End of renderList.

function quoted(words) { // Writes words the Swedish way, e.g. ”naglar”, ”fransar”: how are words shown in a message?
  return words.map((word) => "”" + word + "”").join(", "); // Each in quotation marks.
} // End of quoted.

function ownAnswersWith(word) { // Her own answers that use this treatment word, so her answer wins: which of her questions covers it?
  return usableTopics().filter((topic) => coveredByAnswers(word, [topic])); // Every usable answer with an overlapping trigger word.
} // End of ownAnswersWith.

function renderUnlisted(app) { // Draws "Behandlingar som inte går att boka": treatments she always answers herself: which ones are on the list?
  const box = el("section", "block"); // Its own part, with a hairline above it.
  const heading = section(box, t("unlistedTitle"), t("unlistedHelp")); // Heading with "?".
  box.append(el("p", "hint", t("unlistedIntro"))); // What the list does, in one line.
  const words = unlistedWords(); // The current list.
  if (!words.length) box.append(el("p", "hint", t("unlistedEmpty"))); // Empty: say what that means.
  else { // There are treatments.
    const chips = el("ul", "chips"); // The treatments as bubbles, a real list for screen readers.
    chips.setAttribute("aria-labelledby", heading.id); // Named by the heading.
    chips.setAttribute("translate", "no"); // Never auto-translated.
    for (const word of words) { // One bubble per treatment.
      const chip = el("li", "chip", word); // The bubble.
      const remove = button("chip-remove", undefined, () => removeUnlisted(word), "close"); // A thin cross removes it.
      remove.setAttribute("aria-label", t("unlistedRemove", { word })); // Screen readers say "Ta bort naglar från listan".
      chip.append(remove); // Put the cross in the bubble.
      chips.append(chip); // Add the bubble.
    } // End of the bubbles.
    box.append(chips); // Show them.
  } // End of the list.
  const saved = el("p", state.unlistedSaved ? "good" : "visually-hidden", state.unlistedSaved); // A green "it's saved" line right under the list, where she's looking.
  saved.setAttribute("role", "status"); // Screen readers announce it when it appears.
  saved.id = "unlisted-saved"; // So the page can find it.
  saved.tabIndex = -1; // Can receive focus after a bubble she removed disappears.
  if (state.unlistedSaved) saved.prepend(lineIcon("check")); // A tick before the words.
  box.append(saved); // Show it (empty and invisible until there is something to say).
  if (state.unlistedSaved && state.unlistedUndo) { const word = state.unlistedUndo; box.append(button("btn", t("unlistedUndo", { word }), () => undoRemoveUnlisted(word), "refresh")); } // Right after a removal: "Lägg tillbaka ”naglar”", the next stop after the green line.
  const label = el("label", null, t("unlistedLabel")); // "Ny behandling".
  label.htmlFor = "unlisted-word"; // Linked to the box.
  box.append(label); // Show it.
  if (state.unlistedError) { const problem = problemBox(state.unlistedError, "error"); problem.id = "unlisted-error"; box.append(problem); } // What's wrong with what she typed, above the box.
  const row = el("div", "add-word"); // Box and button side by side, like adding a trigger word.
  const input = textField(row, { id: "unlisted-word", name: "ny-behandling", value: state.unlistedInput || "", onInput: (value) => { state.unlistedInput = value; }, placeholder: t("unlistedPlaceholder") }); // Where she types a treatment.
  input.setAttribute("autocapitalize", "off"); // Words are lowercase.
  input.setAttribute("enterkeyhint", "done"); // The phone's Enter key says "Klar".
  if (state.unlistedError) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", "unlisted-error"); } // Marked as needing a fix, with the reason read out.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); addUnlisted(); } }); // Enter adds it.
  row.append(button("btn btn-primary", t("addWord"), addUnlisted, "plus")); // "Lägg till".
  box.append(row); // Show them.
  app.append(box); // Show the part.
} // End of renderUnlisted.

function unlistedProblem(words) { // Checks the treatments she typed: can they go on the list, and if not, why?
  const common = words.filter((word) => BLOCKED_WORDS.includes(word)); // Everyday words, found in almost every email.
  if (common.length) return t("unlistedCommon", { words: quoted(common) }); // Then almost nothing would be answered on its own.
  const short = words.filter((word) => word.length < MIN_KEYWORD_LENGTH); // Too short.
  if (short.length) return t("shortWords", { words: quoted(short) }); // Explain, like for trigger words.
  const bookable = words.filter((word) => state.serviceRules.length && namedService(word)); // Treatments she can book on Bokadirekt.
  if (bookable.length) return t("unlistedBookable", { words: quoted(bookable) }); // The bot links straight to those, so they can't be here.
  const already = words.filter((word) => unlistedWords().includes(word)); // Already on the list.
  if (already.length) return t("unlistedDuplicate", { words: quoted(already) }); // Say so.
  return ""; // All fine.
} // End of unlistedProblem.

function addUnlisted() { // "Lägg till": puts what she typed on the list and saves it: can she add it?
  const words = [...new Set(cleanWords(String(state.unlistedInput || "").split(",")))]; // One or more treatments, separated by commas, cleaned, no doubles.
  const problem = words.length ? unlistedProblem(words) : t("unlistedNothing"); // Anything wrong? An empty box is too.
  state.unlistedSaved = ""; // A new try: clear the old green line.
  if (problem) { state.unlistedError = problem; state.focusError = true; render(); return; } // Explain, keep what she typed.
  const own = words.flatMap((word) => ownAnswersWith(word).map((topic) => topic.title)); // Her own answers that already use these words.
  const message = own.length ? t("unlistedSavedOwn", { words: quoted(words), titles: quoted([...new Set(own)]) }) : t("unlistedSavedAdd", { words: quoted(words) }); // What the green line will say.
  saveUnlisted([...unlistedWords(), ...words], message, t("commitUnlistedAdd", { words: words.join(", ") }), true); // Save the longer list.
} // End of addUnlisted.

function removeUnlisted(word) { // The cross on a bubble: takes the treatment off the list and saves at once; a "Lägg tillbaka" button undoes it, so no question.
  state.unlistedSaved = ""; // Clear the old green line.
  saveUnlisted(unlistedWords().filter((item) => item !== word), t("unlistedSavedRemove", { word }), t("commitUnlistedRemove", { word }), false, word); // Save the shorter list, remembering the word for undo.
} // End of removeUnlisted.

function undoRemoveUnlisted(word) { // "Lägg tillbaka": puts a just-removed treatment back on the list.
  state.unlistedSaved = ""; // Clear the old green line.
  if (unlistedWords().includes(word)) { state.unlistedUndo = ""; render(); return; } // Already back (shouldn't happen): nothing to save.
  saveUnlisted([...unlistedWords(), word], t("unlistedSavedAdd", { words: quoted([word]) }), t("commitUnlistedAdd", { words: word }), false); // Save the list with it again.
} // End of undoRemoveUnlisted.

function saveUnlisted(next, savedText, message, wasTyping, removed = "") { // Saves the list in answers.json, undoing it if saving fails: how does her change reach the bot?
  const had = Object.prototype.hasOwnProperty.call(state.data, "unlisted"); // Was there a list in the file before?
  const before = state.data.unlisted; // The old list, to put back if saving fails.
  state.data.unlisted = next; // The new list.
  let saved = false; // Becomes true only when the laptop confirms.
  runBusy(async () => { // Save with buttons paused.
    const result = await saveAnswers(message); // Upload answers.json with a note saying what changed.
    if (result === "ok") { saved = true; Object.assign(state, { unlistedSaved: savedText, unlistedUndo: removed, unlistedError: "", unlistedInput: wasTyping ? "" : state.unlistedInput, testResult: null }); } // Saved: green line; an old test answer may now be wrong, so it goes.
    else if (result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else { state.unlistedError = t(result === "conflict" ? "unlistedConflict" : result); state.focusError = true; } // Other problem: explain above the box.
  }).then(() => { // After the attempt, whatever happened:
    if (!state.data) return; // Logged out: nothing to draw.
    if (!saved) { if (had) state.data.unlisted = before; else delete state.data.unlisted; } // Not saved: the list as it was.
    render(); // Redraw.
    if (saved) (wasTyping && FINE_POINTER.matches ? $("unlisted-word") : $("unlisted-saved"))?.focus({ preventScroll: true }); // With a mouse, back in the box for the next one; on a phone, on the green line, so no keyboard pops up and nobody is left on a vanished cross.
  }); // End of the save.
} // End of saveUnlisted.

function autoSummary(topic) { // Makes a one-line summary from the reply when none is written: what does this question do?
  const text = toTags(topic.answer?.sv || "").split("\n")[0]; // First line of the Swedish reply, links as tags.
  return text.length > 60 ? text.slice(0, 57) + "…" : text; // Shortened to fit one line.
} // End of autoSummary.

function runTest() { // Runs the test box: what would the bot answer?
  if (!state.testText.trim()) { state.testResult = { empty: true }; state.testTyping = false; render(); return; } // Empty: ask her to write something.
  state.testResult = state.fixed ? { ...simulate(state.testText), asked: state.testText } : { unavailable: true }; // Run the bot's logic, if the fixed texts loaded.
  state.testTyping = Boolean(state.fixed) && !REDUCED_MOTION.matches; // Show "the bot is writing" first, unless she asked for less movement.
  render(); // Draw the conversation.
  document.querySelector(".test-result")?.scrollIntoView({ block: "start", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" }); // Bring it into view.
  if (state.testTyping) setTimeout(() => { state.testTyping = false; if (state.view.name === "list") render(); }, TYPING_MS); // Then show the answer.
} // End of runTest.

function renderTestResult(result) { // Draws the test as a short conversation: how does the answer look?
  const box = el("div", "test-result"); // The result area.
  box.setAttribute("aria-live", "polite"); // Screen readers read the answer when it appears.
  if (result.empty) { box.append(problemBox(t("testEmpty"), "error")); return box; } // Nothing typed.
  if (result.unavailable) { box.append(problemBox(t("testUnavailable"), "error")); return box; } // Fixed texts missing.
  const thread = el("div", "thread"); // The conversation.
  thread.append(el("p", "speaker", t("customerSays"))); // "Kunden".
  const asked = el("div", "bubble bubble-customer", result.asked); // What she typed, as the customer's bubble.
  asked.setAttribute("translate", "no"); // Never auto-translated.
  thread.append(asked); // Show it.
  if (result.kind === "off") { box.append(thread, el("p", "note", t("testOff")), el("p", "hint", t("testNothingSent"))); return box; } // Switched off: no reply at all, and why.
  if (state.testTyping) { // The bot is "writing".
    const dots = el("div", "typing"); // The dots bubble.
    dots.setAttribute("role", "img"); // One picture for screen readers…
    dots.setAttribute("aria-label", t("typing")); // …called "Boten skriver…".
    dots.append(el("span"), el("span"), el("span")); // Three dots.
    thread.append(dots); // Show them.
    box.append(thread); // Show the conversation so far.
    return box; // The answer comes in a moment.
  } // End of the dots.
  if (result.kind === "unknown") { // Not recognised.
    box.append(thread, el("p", "note", t("testUnknown"))); // Explain that there's no reply.
  } else { // An answer or a hand-off.
    thread.append(el("p", "speaker speaker-bot", t(result.lang === "sv" ? "botSays" : "botSaysEn"))); // "Boten svarar".
    thread.append(richText(result.reply, "bubble bubble-bot arrive")); // The bot's full reply in a plum bubble.
    box.append(thread); // Show the conversation first, so it reads in order: customer, then bot.
    if (result.kind === "answer") { // Then, under it, which questions it recognised.
      const tags = el("div", "result-tags"); // Which ones.
      tags.append(el("span", "hint", t("testMatched"))); // Label.
      result.topics.forEach((topic) => { const chip = el("span", "chip", topic.title); chip.prepend(lineIcon(iconName(topic.icon))); tags.append(chip); }); // One bubble each.
      box.append(tags); // Show them.
      box.append(el("p", "note", t(currentMode() === "send" ? "testAnswerSend" : "testAnswerDraft"))); // Where this reply goes in the current mode.
    } else if (result.kind === "holiday") box.append(el("p", "note", result.unlisted ? t("testHolidayUnlisted", { word: result.unlisted }) : t(result.handoff ? "testHolidayHandoff" : currentMode() === "send" ? "testHolidaySend" : "testHolidayDraft"))); // Holiday: the away reply, and where it goes.
    else if (result.kind === "unlisted") box.append(el("p", "note", t("testUnlisted", { word: result.unlisted }))); // A treatment that can't be booked: only a draft, flagged.
    else box.append(el("p", "note", t("testHandoff"))); // Hand-off: explain under the reply.
  } // End of the answer.
  box.append(el("p", "hint", t("testNothingSent"))); // Reassurance.
  return box; // Hand back the result.
} // End of renderTestResult.

function specialNote(id) { // A yellow note for questions the bot treats specially: does a hidden rule apply?
  const key = id === "booking" ? "bookingNote" : id === "cancel" ? "cancelNote" : null; // Which note, if any.
  return key ? el("p", "note", t(key)) : null; // The note, or nothing.
} // End of specialNote.

function renderDetail(app, topic) { // Draws one question as a conversation: what does this question say?
  app.append(link("btn btn-quiet", t("back"), { name: "list" }, true, "back")); // Back to all questions.
  const title = el("div", "detail-title"); // Picture and name.
  title.append(icon(iconName(topic.icon), "row-icon"), el("h2", null, topic.title || t("untitled"))); // Icon in a blush circle, big name.
  app.append(title); // Show them.

  const convo = el("section", "panel"); // The conversation box.
  section(convo, t("whenTitle"), t("whenHelp"), "h3"); // "När kunden skriver…" with "?".
  const asked = el("div", "bubble bubble-customer"); // The customer's bubble holds the words.
  const chips = el("div", "chips"); // Word bubbles.
  chips.setAttribute("translate", "no"); // Words must never be auto-translated.
  (topic.keywords || []).forEach((word) => chips.append(el("span", "chip", word))); // One per word.
  asked.append(chips); // Words in the bubble.
  const thread = el("div", "thread"); // The conversation.
  thread.append(asked, el("p", "hint", t("whenHint"))); // Bubble and hint.
  convo.append(thread); // Show it.
  section(convo, t("replyTitle"), t("replyHelp"), "h3"); // "…svarar boten:" with "?".
  const answer = el("div", "thread"); // The bot's side.
  answer.append(richText(topic.answer?.sv || "", "bubble bubble-bot")); // Swedish reply in plum.
  convo.append(answer); // Show it.
  const toggle = button("btn", t(state.englishOpen ? "hideEnglish" : "showEnglish"), () => { state.englishOpen = !state.englishOpen; render(); }); // Fold the English reply in or out.
  toggle.setAttribute("aria-expanded", String(state.englishOpen)); // Screen readers hear whether it's open.
  convo.append(toggle); // Show the toggle.
  if (state.englishOpen) { // English is unfolded.
    section(convo, t("englishTitle"), t("englishHelp"), "h3"); // Heading with "?".
    const english = el("div", "thread"); // The English side.
    english.append(richText(topic.answer?.en || "", "bubble bubble-bot")); // English reply in plum.
    convo.append(english); // Show it.
  } // End of English.
  const note = specialNote(topic.id); // Special rule, if any.
  if (note) convo.append(note); // Show it.
  app.append(convo); // Show the conversation box.

  app.append(link("btn btn-primary", t("edit"), { name: "edit", id: topic.id }, false, "pencil")); // Big edit button with a pencil.
  if (state.confirmDelete) { // She tapped delete: ask first.
    const ask = el("section", "panel confirm"); // Red-edged box.
    ask.append(el("p", null, t("confirmDelete", { title: topic.title || t("untitled") }))); // The question.
    ask.append(button("btn btn-danger-fill", t("yesDelete"), () => deleteTopic(topic))); // Yes.
    ask.append(button("btn", t("noKeep"), () => { state.confirmDelete = false; render(); })); // No.
    app.append(ask); // Show it.
    ask.scrollIntoView({ block: "center", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" }); // Bring it into view.
  } else app.append(button("btn btn-danger", t("deleteTopic"), () => { state.confirmDelete = true; render(); })); // Delete button, asks first.
} // End of renderDetail.

function renderEdit(app) { // Draws the step-by-step editor: how does she change a question?
  const draft = state.draft; // The working copy.
  const origin = draft.isNew ? { name: "list" } : { name: "detail", id: draft.id }; // Where cancelling goes back to.
  if (state.confirmCancel) { // She asked to stop with unsaved changes.
    const ask = el("section", "panel confirm"); // Red-edged box.
    ask.append(el("p", null, t("confirmCancel"))); // The question.
    ask.append(button("btn btn-danger-fill", t("yesDiscard"), () => leaveTo(origin))); // Yes: leave.
    ask.append(button("btn", t("noContinue"), () => { state.confirmCancel = false; render(); })); // No: keep editing.
    app.append(ask); // Show it.
  } else app.append(button("btn btn-quiet", t("cancelEdit"), () => { if (isDirty()) { state.confirmCancel = true; render(); window.scrollTo(0, 0); } else leaveTo(origin); }, "back")); // Cancel: asks only if something changed.

  const dots = el("div", "steps"); // Progress bars.
  dots.setAttribute("aria-hidden", "true"); // The text below says the same for screen readers.
  for (let i = 0; i < STEP_COUNT; i++) dots.append(el("span", "step-dot" + (i <= state.step ? " done" : ""))); // Filled up to this step.
  app.append(dots, el("p", "step-label", t("stepOf", { n: state.step + 1, total: STEP_COUNT }))); // "Steg 2 av 4".
  if (state.error) app.append(problemBox(state.error, "error")); // Anything she must fix, with what to do.

  const panel = el("section", "panel"); // The box for this step.
  [stepName, stepWords, stepReply, stepEnglish][state.step](panel, draft); // Draw this step.
  app.append(panel); // Show it.

  const nav = el("div", "step-nav"); // Previous and next.
  if (state.step > 0) nav.append(button("btn", t("previous"), () => goStep(state.step - 1), "back")); // Back a step.
  if (state.step < STEP_COUNT - 1) nav.append(button("btn btn-primary", t("next"), () => goStep(state.step + 1), "forward", true)); // Forward a step.
  app.append(nav); // Show them.

  const bar = el("div", "save-bar"); // The bar fixed to the bottom.
  bar.append(button("btn btn-save", t("save"), saveDraft)); // Big green Spara, always reachable.
  app.append(bar); // Show it.
} // End of renderEdit.

function goStep(step) { // Moves to another editing step, without popping up the keyboard: which part next?
  state.step = step; // Remember it.
  state.error = ""; // Clear old problems.
  render(); // Redraw.
  window.scrollTo(0, 0); // Start at the top.
} // End of goStep.

function stepName(panel, draft) { // Step 1: name, picture and short description: what is this question called?
  section(panel, t("nameTitle"), t("nameHelp")); // Heading with "?".
  textField(panel, { id: "edit-title", name: "fragans-namn", label: t("nameLabel"), value: draft.title, onInput: (value) => { draft.title = value; }, placeholder: t("namePlaceholder") }); // Name box.
  const legend = el("p", "field-label", t("iconLabel")); // Picture label.
  legend.id = "icon-label"; // Its id, for the group below.
  panel.append(legend); // Show it.
  const grid = el("div", "icon-grid"); // Icon choices.
  grid.setAttribute("role", "group"); // One group of choices…
  grid.setAttribute("aria-labelledby", "icon-label"); // …called "Välj en bild".
  for (const choiceIcon of TOPIC_ICONS) { // One button per icon.
    const choice = button("icon-option", undefined, () => { draft.icon = choiceIcon.name; render(); }, choiceIcon.name); // Tap to choose it.
    choice.setAttribute("aria-label", choiceIcon[state.lang]); // Screen readers say its name, like "Kalender".
    choice.setAttribute("aria-pressed", String(draft.icon === choiceIcon.name)); // The chosen one is marked.
    grid.append(choice); // Add it.
  } // End of the icons.
  panel.append(grid); // Show the grid.
  textField(panel, { id: "edit-summary", name: "beskrivning", label: t("summaryLabel"), value: draft.summary, onInput: (value) => { draft.summary = value; }, placeholder: t("summaryPlaceholder") }); // Summary box.
} // End of stepName.

function wordProblem(words) { // Checks trigger words: is any of them unusable, and why?
  const common = words.filter((word) => BLOCKED_WORDS.includes(word)); // Everyday words; checked first because it gives the clearest explanation.
  if (common.length) return t("commonWords", { words: common.map((word) => "”" + word + "”").join(", ") }); // Explain in plain words.
  const short = words.filter((word) => word.length < MIN_KEYWORD_LENGTH); // Too short.
  if (short.length) return t("shortWords", { words: short.map((word) => "”" + word + "”").join(", ") }); // Explain.
  return ""; // All fine.
} // End of wordProblem.

function stepWords(panel, draft) { // Step 2: the words that make the bot answer: when should it reply?
  section(panel, t("whenTitle"), t("whenHelp")); // Heading with "?".
  panel.append(el("p", "hint", t("wordsHint"))); // Hint.
  const asked = el("div", "bubble bubble-customer"); // The words sit in the customer's bubble, like on the question screen.
  const chips = el("div", "chips"); // Current words.
  chips.setAttribute("translate", "no"); // Never auto-translated.
  draft.keywords.forEach((word, index) => { // One bubble per word.
    const chip = el("span", "chip", word); // The bubble.
    const remove = button("chip-remove", undefined, () => { draft.keywords.splice(index, 1); render(); }, "close"); // A thin cross removes it.
    remove.setAttribute("aria-label", t("removeWord", { word })); // Screen readers say "Ta bort ordet pris".
    chip.append(remove); // Put the cross in the bubble.
    chips.append(chip); // Add the bubble.
  }); // End of the words.
  asked.append(chips); // Words in the bubble.
  if (draft.keywords.length) { const thread = el("div", "thread"); thread.append(asked); panel.append(thread); } // Show the bubble once there are words.
  const listed = unlistedWords().filter((word) => coveredByAnswers(word, [{ keywords: draft.keywords }])); // Treatments on the "can't be booked" list that her words cover.
  if (listed.length) panel.append(el("p", "note", t("wordsOnUnlisted", { words: quoted(listed) }))); // Her answer wins: say so, so she isn't surprised.
  const label = el("label", null, t("wordLabel")); // "Nytt ord".
  label.htmlFor = "edit-word"; // Linked to the box.
  panel.append(label); // Show it.
  const row = el("div", "add-word"); // Box and button side by side.
  const input = textField(row, { id: "edit-word", name: "nytt-ord", value: "", onInput: () => {}, placeholder: t("wordPlaceholder") }); // Where she types a new word.
  input.setAttribute("autocapitalize", "off"); // Words are lowercase.
  input.setAttribute("enterkeyhint", "done"); // The phone's Enter key says "Klar".
  const add = () => { // Adds what she typed.
    const words = input.value.split(",").map((word) => word.trim().toLowerCase()).filter(Boolean); // One or more words, cleaned.
    if (!words.length) return; // Nothing typed.
    const problem = wordProblem(words); // Any unusable word?
    if (problem) { state.error = problem; state.focusError = true; render(); return; } // Explain and don't add.
    words.forEach((word) => { if (!draft.keywords.includes(word)) draft.keywords.push(word); }); // Add new ones, skip duplicates.
    state.error = ""; // Clear old problems.
    render(); // Redraw with the new bubbles.
    $("edit-word").focus(); // She was typing: keep the cursor there for the next word.
  }; // End of add.
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }); // Enter adds the word.
  row.append(button("btn btn-primary", t("addWord"), add, "plus")); // The button.
  panel.append(row); // Show them.
} // End of stepWords.

function linkButtons(panel, textarea, onChange) { // Buttons that drop a named link into the reply where she's typing: how does she add a link?
  panel.append(el("p", "hint", t("insertLink"))); // Label.
  const row = el("div", "insert-links"); // The buttons.
  for (const item of LINKS) { // One per named link.
    row.append(button("btn", item.label, () => { // E.g. "Prislistan", with a plus icon.
      const start = textarea.selectionStart; // Where the cursor is.
      const before = textarea.value.slice(0, start); // Text before the cursor.
      const spacer = before && !/\s$/.test(before) ? " " : ""; // A space if it would stick to the previous word.
      textarea.setRangeText(spacer + "[" + item.label + "]", start, textarea.selectionEnd, "end"); // Insert the tag.
      onChange(textarea.value); // Save to the working copy.
      textarea.focus(); // Keep typing there.
    }, "plus")); // End of the button, with its plus icon.
  } // End of the links.
  panel.append(row); // Show them.
} // End of linkButtons.

function stepReply(panel, draft) { // Step 3: the Swedish reply: what does the bot answer?
  const heading = section(panel, t("replyTitle"), t("replyHelp")); // Heading with "?", which also labels the box.
  panel.append(el("p", "hint", t("replyHint"))); // Hint.
  const box = textField(panel, { id: "edit-sv", name: "svar-svenska", value: draft.sv, onInput: (value) => { draft.sv = value; }, multiline: true, labelledBy: heading.id, className: "compose-bot" }); // The big box, shaped like the bot's bubble.
  linkButtons(panel, box, (value) => { draft.sv = value; }); // Link buttons.
  const note = specialNote(draft.id); // Special rule, if any.
  if (note) panel.append(note); // Show it.
} // End of stepReply.

function stepEnglish(panel, draft) { // Step 4: the English reply: what do English-speaking customers get?
  const heading = section(panel, t("englishTitle"), t("englishHelp")); // Heading with "?", which also labels the box.
  panel.append(el("p", "hint", t("englishHint"))); // Hint.
  const box = textField(panel, { id: "edit-en", name: "svar-engelska", value: draft.en, onInput: (value) => { draft.en = value; }, multiline: true, labelledBy: heading.id, className: "compose-bot" }); // The big box.
  box.lang = "en"; // Spell-check it as English.
  linkButtons(panel, box, (value) => { draft.en = value; }); // Link buttons.
} // End of stepEnglish.

// ---------- Saving and deleting ----------

function checkDraft(draft) { // Checks everything before saving: what's missing, and on which step?
  if (!draft.title.trim()) return { step: 0, message: t("needTitle") }; // No name: step 1.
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
  if (problem) { state.step = problem.step; state.error = problem.message; state.focusError = true; render(); return; } // Go to that step and explain.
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
  const saveButton = document.querySelector(".btn-save"); // The Spara button.
  if (saveButton) saveButton.textContent = t("saving"); // Shows "Sparar…" while it works.
  let saved = false; // Becomes true only when the laptop confirms: did it really get saved?
  runBusy(async () => { // Save with buttons paused.
    state.error = ""; // Clear old problems.
    const result = await saveAnswers(t(draft.isNew ? "commitNew" : "commitEdit") + values.title); // Upload with a note saying what changed.
    if (result === "ok") { saved = true; leaveTo({ name: "detail", id: draft.id }); showToast(t("saved")); } // Saved: show the question and "Sparat!".
    else if (result === "badToken") logout(t("badToken")); // Key expired: back to login.
    else showProblem(t(result)); // Other problem: explain, keep her typing.
  }).then(() => { // After the attempt, whatever happened:
    if (saved || !state.data) return; // Saved, or logged out: nothing to undo.
    if (before) { for (const key of Object.keys(topic)) delete topic[key]; Object.assign(topic, before); } // Existing: restore the old version exactly.
    else state.data.topics = state.data.topics.filter((item) => item !== topic); // New: remove it again.
    const again = document.querySelector(".btn-save"); // The Spara button, if still showing.
    if (again) again.textContent = t("save"); // Back to "Spara".
  }); // End of the save.
} // End of saveDraft.

function deleteTopic(topic) { // Deletes a question after she confirmed: how does she remove one?
  const index = state.data.topics.indexOf(topic); // Where it is, to put it back if saving fails.
  state.data.topics.splice(index, 1); // Remove it.
  let saved = false; // Becomes true only when the laptop confirms.
  runBusy(async () => { // Save with buttons paused.
    const result = await saveAnswers(t("commitDelete") + (topic.title || topic.id)); // Upload with a note.
    if (result === "ok") { saved = true; leaveTo({ name: "list" }); showToast(t("deleted")); } // Gone: back to the list with "Borttaget".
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

function logout(message) { // Forgets what was loaded and shows the PIN screen: how does she log out, or get sent back?
  Object.assign(state, { status: null, data: null, sha: "", fixed: null, serviceRules: [], unlistedSaved: "", unlistedError: "", settings: null, settingsSha: "", settingsStatus: "", confirmSend: false, holidayForm: false, holidayError: "", holidaySaved: "", draft: null, view: { name: "list" }, testResult: null, notice: null }); // Forget everything loaded.
  renderLogin(message); // Show login, with the reason if there is one.
  if (message) focusLogin(); // Point at the reason, so she notices why she's here.
} // End of logout.

function focusLogin() { // Moves focus to the login message: does she notice why she's here?
  document.querySelector("#app .focus-target")?.focus({ preventScroll: true }); // Focus the message.
} // End of focusLogin.

async function login() { // Checks the PIN with the laptop, then loads everything: is the PIN right?
  const pin = $("pin-input").value.trim(); // The PIN typed.
  if (!pin) { renderLogin(t("enterKey")); focusLogin(); return; } // Empty box: explain what to do.
  const response = await api("/login", { method: "POST", body: JSON.stringify({ pin }) }); // Ask the laptop.
  if (response.status === 429) { const wait = (await response.json()).wait_minutes || 15; renderLogin(t("pinLocked", { minutes: wait })); focusLogin(); return; } // Too many wrong tries: say how long to wait.
  if (!response.ok) { renderLogin(t("wrongPin")); focusLogin(); return; } // Wrong PIN.
  if (await loadAll()) { trail.splice(0, trail.length, currentHash()); show(parseHash(location.hash)); } // Logged in: show the screen in the address.
} // End of login.

async function startUp() { // Loads everything when the page opens; with no login yet, shows the PIN screen: is she ready to go?
  if (await loadAll(true)) { trail.splice(0, trail.length, currentHash()); show(parseHash(location.hash)); } // Loaded: show the screen in the address (usually the start page).
} // End of startUp.

$("lang-button").addEventListener("click", () => { // Language link tapped.
  state.lang = state.lang === "sv" ? "en" : "sv"; // Switch.
  localStorage.setItem(LANG_KEY, state.lang); // Remember it.
  if (state.data) render(); else renderLogin(); // Redraw in the new language.
}); // End of the language link.

$("logout-button").addEventListener("click", () => runBusy(async () => { await api("/logout", { method: "POST" }); logout(); })); // Log-out link tapped: the laptop forgets this phone's login.

runBusy(startUp); // Go straight in if this phone is still logged in; otherwise the PIN screen.
