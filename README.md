# Serova, the patient portal

**Live:** https://serova-take-home.vercel.app

**Demo video (4 min):** https://github.com/gizmofalcon/serova-take-home/releases/download/v1.0/serova-demo.mp4

A portal for a patient on a personalized cancer vaccine. It shows where their care stands and what changed, and lets them explore their tumor's molecular profile. It also lets them answer their care team's request for a scan report: they can upload it, or ask Serova to get it. Sage, the portal's assistant, answers questions about all of it from the record.

The case is the take-home's synthetic one: Gordon Freeman, 46, osteosarcoma, as of 30 October 2026. Every number on screen comes from the take-home's files (`src/data/case.json`, and `public/data` for the gene table and the cell atlas), and nothing is typed in by hand.

It's written for the person opening it after a message that says "new results": anxious before the page loads, likely to read numbers before words, maybe tired, maybe reading with family at night. So every page answers, in order: is anything wrong or urgent, who is looking at this and when, what do I need to do, and then the details, at their own pace.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
npm test           # 57 tests of the rules, the report reader, Sage's answers and explanations, the gene ranks, the definitions and the sign-in code
npm run build      # a static site in dist/, which works from any folder or host
```

Node 20 or newer.

## Sign in

The portal opens on its sign-in: on a wide screen one big card, 90% of the window each way, over a slowly flowing background drawn like the cloud inside Sage's orb, in a painted landscape's colours. Serova's name and "Personalized cancer care platform" sign off at the card's foot. On a smaller screen there's no background and the card is the whole screen. Sage's orb starts as Serova's mark and comes alive, then the sign-in rises in under it (any key or press skips ahead; it plays once a session). Gordon's email is filled in. Press **Send me a code**, then type **104 287** or press **Fill it in**. Or press **Sign in with a passkey**. A wrong code says so and stays in the boxes, selected, so the next digit starts again. Signing in, the orb settles in the middle over "Signing you in", then flies into Sage's column as the portal appears around it. The portal remembers that you're signed in; **Sign out** is at the foot of the navigation. A link into the portal survives signing in: `#/results` opens on Results.

## Try both paths, and reset

The portal keeps what you do in this browser: the draft, your questions, what you sent. To start over, use any of these:

- **Reset demo**, at the foot of the navigation (asks first). You stay signed in.
- Open the site with `?reset` added: https://serova-take-home.vercel.app/?reset, or `http://localhost:5180/?reset` locally. This signs you out too.
- Clear the site's data in the browser: the `serova.portal.v1` key in localStorage, and the `serova` IndexedDB database, which holds a draft's report file.

A draft can also be thrown away on its own, with **Discard draft** under the form.

**Upload path.** On Today, press **Upload the report**. Report files to try are in `public/samples`:

1. Pick `unsupported.txt`. It's refused, with the reason.
2. Pick `earlier-report.pdf`. Sage reads the report's header and flags it as the 18 August report.
3. Press **Replace** and pick `scan-report.pdf`. It matches the 27 October scan.
4. Add a note, then reload the page. The draft comes back, file included.
5. Press **Check and send**, then **Send to Dr. Kleiner**. Today now shows **Awaiting review**.

**Help path.** Reset first. Then either press **Ask us to get it**, or ask Sage "Can you get the report from the hospital?" and press **Fill in the request**.

1. Add a phone number or email for the hospital.
2. Press **Check and send**, then **Send to the Serova team**.
3. Today now shows **Help requested**.

Sage lives in the right-hand column, which is the conversation; the middle keeps to the page's content. At the top of a page Sage's column opens with the page's words in the care team's voice (on Today, the greeting, with the orb large and breathing). Scroll and those condense away, the orb settles into Sage's header, and Sage reads along: each section's note appears as the section comes into view. To ask it something:

- **Right-click** anything on the page: a point on a chart, a target, a dose, a gene dot, a step, a whole section, or some text you've selected. Choose **Ask Sage about this** and the answer appears in Sage's column, with a ring around the thing. Shift-right-click keeps the browser's own menu.
- **Double-click the orb** (or press **Follow**) and the orb leaves Sage's column to follow your cursor. Pointing at something rings it: that's what a click would ask about. Click, and a card opens there: Sage reads for a moment ("Reading your immune results…"), then the answer arrives a word at a time, with what you can do about it and what to ask next. **Continue with Sage** moves the conversation into Sage's column and the orb flies home. While following, a click asks rather than doing what it usually would, like an inspector. Escape closes the card, then stops following.
- **Type** in Sage's field, or press one of the questions it offers.

On a phone there's no column: the greeting and the orb top Today, the orb flies into a floating Sage button at the top right as you scroll, and answers rise in a sheet. Try:

- "Is 126 worse than before?", then add it to your questions for 5 Nov.
- "Why did NF1 go down?"
- "Show me my T cells"
- "Is the vaccine working?"

## What's in it

- **Signing in**: one card over a flowing background, signed by Serova and what it is, then no password. A six-digit code by email, in six boxes that take a paste and sign in on the sixth digit, or a passkey. The code step says where the code went (the email, masked) and how long it works, and another can be sent after 30 seconds. Both steps end with who can see the record. Each wait says what it's waiting for, with Sage's mark scanning and its orb stirring, and the orb carries on into the portal.
- **Today**:
  - In Sage's column (on a phone, at the top of the page): Sage's orb, breathing slowly, a greeting, then the care team's voice: the results are in, who reviews them and when, and how much is asked of you ("just one thing", or once it's sent, nothing more).
  - **Updates**, newest first: the request (with its live status), the October results (marked new until you've opened them) and Dose 6.
  - **What happens next**, in order, each with how far away it is ("in 4 days"):
    1. Your scan report, the one thing to do, with why it's needed. If you've started, the button reads **Continue your response**. Once it's sent, it shows **Awaiting review** or **Help requested** with the next step as the request's rules word it.
    2. The case review, with your questions for it. People forget what they meant to ask, so the list is right there.
    3. The next doses, planned and to be confirmed by your treating team.
  - **Your new results**, led by Dr. Kleiner's own words ("Neither test alone tells us how the cancer is responding"), signed with the role and date, with the full note a click away. Then each result in words ("Higher than in September") before its number. There's a small tumor DNA chart and a rose of the immune response to all eight targets; pick a test date and the rose eases to it.
  - **Your treatment so far**: "6 of your 8 doses given", then one line through the year with the steps that made the vaccine, the doses and today. Beside it: on treatment, the diagnosis and the vaccine's eight targets.
- **Results**:
  - Tumor DNA in blood. Each value is written where it sits. The range the test can't measure is a pale band. Results too low to measure are open circles in that band, and the line breaks there, because below detection isn't zero.
  - Eight small charts of the immune response, on one scale. Moving across any of them shows the same test date in all eight.
- **Your profile**:
  - Gene activity: the eight target genes across the seven RNA samples, as dots sized by how the gene ranks among all 74,628 genes measured in that sample. Any gene can be looked up. Picking one shows where it sits in each sample, with the genes not found there hatched.
  - The cell map: 28,490 cells in five families. Pick a family or a sample to light it. Hover a dot for its label.
- **The request**: why the report is needed, who asked, when it's due and when it's reviewed, in the request's own words, with the two ways to answer it described. Then write, check, send. The draft is saved as you type, and switching paths keeps the text of both. The check page says what happens once it's sent, before the button. Only the chosen path is sent, and only once, even from a second tab.
- **Scans** and **Care team**. The latest scan says its findings aren't available yet, before and after sending. Care team says what each person does, where the record says, and has Dr. Kleiner's full note with links to the results it mentions.
- **Plain words.** The terms a patient meets (ppm, too low to measure, T cells, targets, RNA sequencing, sample, enriched) have a dotted underline. A press, or a moment's hover, opens a two-line definition written from the primer (`src/data/terms.ts`).

## How it's built

React 19, TypeScript and Vite. The only runtime dependencies are React and React DOM: no router, no chart library, no state library. Plain CSS with OKLCH variables.

```
src/
  data/        the case files: types, loaders, and readings of them (genes.ts ranks genes, cells.ts folds cell types into families)
  state/       request.ts: the request rules as pure functions. portal.ts: the one store (signed in, questions, draft, what was sent) and its actions. session.ts: the demo's sign-in code
  assistant/   answer.ts: Sage's answers to questions; explain.ts: what it says about a thing on the page and each section's line. SageColumn is its column, Panel its answers (and the sheet on a phone), SageMenu the right-click menu, SageLens the ring, Orb and LiveOrb its orbs (drawn live by fluid.ts), SageFab the phone button; name.ts holds the name
  charts/      one file per drawing: Journey, Rose, BloodChart, ImmuneMultiples, GeneGrid, GeneRanks, GeneLookup, CellMap
  pages/       Login, Today, Results, Profile, Scans, CareTeam, and request/ (Compose, ReportCheck, Review, Sent)
  components/  the shell, navigation, section, popover, tooltip, toast, logo and icons
  lib/         dates, numbers, the hash router, the store, motion, the PDF reader, the file keeper
  styles/      tokens.css (every colour, size and curve), then base, layout, controls, charts, assistant, request, login
tests/         request rules, the PDF reader, the assistant, gene ranks and gaps, the sign-in code
```

Each file opens with a comment saying what it's for. Components never hold raw colours. They use the tokens, and SVG gets its colours through classes.

## Decisions

**The look.** Calm like a piece of paper, uplifting, and free of distractions. So the page is cream with a fine paper grain, the one accent is viridian, a green that's quiet but hopeful, and nothing has sharp corners, because roundness feels friendly.

**Layout.** Calm before clever:

- plain navigation on the left;
- the page in the brand's cream, with a fine paper grain (an SVG noise tile on a fixed layer, over a cream a touch lighter so the page still averages out to the brand's), and what the patient reads on smooth white panels, each under a quiet label;
- Sage's column on the right, which holds the conversation: the care team's opening words and greeting, then a note that reads along with the section in view. The middle keeps to content.

Every rounded corner is Apple's continuous one (`corner-shape: squircle`, in base.css's reset) where the browser draws it, and plain round elsewhere; circles stay circles. Controls share one rounding scaled to their size, as Apple's are: 8px for small ones (about 30px tall), 10px for buttons and fields, 12px for the sign-in's 48px controls (`--r-control-sm`, `--r-control`, `--r-control-lg`), so a field and the button under it always match. Headings are in Iowan Old Style, with Serova's own mark beside the name. Text is in Helvetica Neue, numbers included, with tabular figures. The one task gets a soft green panel rather than an alarm colour. A muted red is kept for a wrong file.

**Charts that are calm and say only what's measured.**

- *Values written in.* They're written on the charts, so there's no axis to decode.
- *Gaps are gaps.* A test that wasn't done breaks a line, or is hatched, and is labelled "not measured". A measured zero is an open dot.
- *One scale.* The immune charts share a scale so they can be compared.
- *Dot sizes.* The gene grid ranks each gene against every gene measured in the same sample, so samples with different preparation stay comparable. "More active than 93% of the 74,628 genes measured there" is a sentence a patient can read. The dot sizes use a log scale over the top 20%, because that's where every target sits.
- *Cell families.* The cell map folds the 20 supplied labels into five families a patient can hold in mind, and says what the map isn't: a picture of the tumor.

**Written for someone worried.**

- *Say how much is asked.* Today's first lines say who is looking at the results, when, and that one thing is needed (or, once sent, nothing more). Every date says how far away it is.
- *Words before numbers.* Each result leads with the care team's words or a plain line, then the value. Definitions are a press away rather than a paragraph in the way.
- *Never leave them wondering.* The request says why it's asked. Sending takes a visible moment, then the thank-you, the status and the next step as the rules word it. Today, the updates and Scans all show the same status.
- *Always a way back.* A draft can be continued from Today, or discarded after a confirmation.
- *What's not known is said.* The latest scan's findings aren't available yet, and the page says so.

**Signing in.**

- *Nothing to remember.* A code by email or a passkey, never a password: someone tired from treatment shouldn't be kept from their results by a password they've forgotten.
- *Say where, and for how long.* The code step names the email it went to, masked, and says the code works for 10 minutes. Another can be sent after 30 seconds, and the wait is shown. A wrong code is the code's fault in the wording, never the patient's.
- *Private first.* Both steps end with who can see the record, by a lock.
- *One card, framed by something alive.* The sign-in is a single card of the portal's cream paper, 90% of the window each way. Behind it, the cloud inside Sage's orb is spread across the window (`pages/loginField.ts`, sharing the orb's noise and mood), in the colours of a painted landscape, each at the green button's chroma (OKLCH 0.084) so it's exactly as colourful as the UI: sky and cloud above, lake and hills through the middle, flowers below, the edges drifting. It's drawn at a third of the resolution and 30 frames a second, and flows a little faster while signing in. Where WebGL isn't available the painting itself shows (`public/images/meadow.webp`, fetched only then). Under 1100px there's no background at all, and the card is the screen.
- *Signed by Serova.* The card ends with Serova's name and "Personalized cancer care platform", over the demo's note.
- *No empty strip.* The portal keeps room for a scroll bar so its pages don't shift (`scrollbar-gutter: stable`); the sign-in, which doesn't scroll, drops it while it's alone and takes it back the moment signing in begins, so the portal drawing underneath is laid out as it will stay.
- *The orb arrives as the mark.* Sage's orb starts with only Serova's stripes (`cut` 1) and fills them in to the living cloud (`awaken` on `LiveOrb`), then rises, and the sign-in rises in a line at a time once it has cleared. It plays once a session (sessionStorage), skips on any key or press, and after signing out the screen just fades in.
- *One orb, start to finish.* Signing in, the form folds away and the orb returns to the middle, stirring, over "Signing you in". Then it flies to its place in the portal, lifting first and gliding in as it shrinks, while the screen clears around it. On a wide screen it lands at the top of Sage's column; on a phone, in the orb above Today's greeting or the Sage button. The orb it lands on waits hidden (`data-arriving`) and every orb shares one clock, so the hand-over doesn't show.
- *No empty frame.* The portal draws underneath while "Signing you in" shows, so its long first frame is hidden. The flight starts from the first frame after that, uses the Web Animations API on transforms (smooth even when the page is busy), and the screen goes when the flight has landed.
- *Keyboard and phone.* The email field takes the focus on a wide screen only, so a phone's keyboard doesn't cover the screen before anything is read.

**Sage, the assistant.**

- *A word, not a person.* It's called Sage rather than a person's name, so it can't be mistaken for someone on the care team. The name is in one place, `assistant/name.ts`.
- *At rest, alive.* On Today it waits above the greeting as a live orb, the way voice assistants show they're there: a sphere of slowly turning viridian cloud with Serova's stripes as faint slices through it, breathing at six breaths a minute (four seconds in, six out). It stirs when pointed at, and more while its panel is open or reading. It's a small WebGL shader (`assistant/fluid.ts`, no library); where WebGL isn't available, the flat mark breathes instead.
- *Into its column.* As the page scrolls it lifts off, holds its height while the page scrolls away under it, and lands in the orb at the top of Sage's column. Every orb shares one clock, so the hand-over doesn't show. Scrolling back lifts it out again. On a phone it lands in the floating Sage button instead.

- *Reading along.* Sage's column is the page's right margin, so it never covers the page. Its header says only its name at rest; a status opens under it only while it's reading or following. Each section hands it a note through a portal (`components/Section.tsx`): Sage's line about the section (`sectionSummary` in `assistant/explain.ts`) and whatever helps with it, like the updates, the dot-size key, the cell filters or the report check. On a phone the notes follow their panels instead.
- *Ask about anything you can see.* Things Sage can explain are marked in the page (`data-sage="blood:2026-10-23"`, `"target:NF1"`, `"gene:…:…"` and so on), and `explain()` answers about them from the record, like its answers to typed questions. The ring (`SageLens.tsx`) marks the thing while the answer is open. Its corners follow the thing's own, 5px out, so around a panel it runs parallel to the panel's edge (18px corners take a 23px ring); square things get the card's corners, small ones a circle.
- *Follow mode* (`assistant/Companion.tsx`). The orb shrinks and follows the cursor a little behind it, so it never covers what you point at. Nothing is said until you click: pointing only rings the thing and stirs the orb. A click opens a card on the thing, which stays put so its buttons can be reached; anything that moves the conversation on sends it to Sage's column, and the orb flies home to its place there.
- *Working it out.* Sage reads before it answers: the orb stirs faster, its mark scans, and it says what it's reading. Then the answer arrives a word at a time behind a little blur, and its buttons once the words are in. Answers in Sage's column arrive the same way.
- *Answers in place.* An answer replaces the reading note until it's closed (× or Escape). When the answer lives on another page, it offers "Show me" rather than moving you.
- *A moment to read.* It shows its mark scanning for under half a second, then the answer arrives a sentence at a time, in the serif the care team writes in.
- *What to ask next.* One or two follow-up questions under each answer; it isn't an open-ended chat.
- *Short and sourced.* Each answer echoes the question, gives two or three sentences from the record, and names its source.
- *No judgements.* It never says what a result means for the patient's health. Those questions go to the care team, with an offer to add them to the questions for the case review.
- *Acts only on a press.* It acts only through a button that names the action. Even "get the report for me" fills in the help path for the patient to check and send.
- *Scripted for now, with a seam for the LLM.* In this prototype the answers are written, not generated: `topicOf()` matches a question to a topic, and `answer()` builds the reply from `case.json`. The real Sage is an LLM in their place. It returns the same `Answer` (the words, their source, the place and the buttons), so it can act only through the portal's own actions, and the rules above become its tests.

**The report check.**

- *What it reads.* Sage reads only the lines a report states about itself (patient, scan, date), with a small PDF reader in `lib/pdf.ts`, and compares them with the request.
- *Never blocks.* It never reads findings and never blocks sending, since a reading could be wrong and the care team checks every report.
- *Images.* For a JPG or PNG it says it can't read photos and asks the patient to check.

**Keeping the draft.**

- *Text.* It goes to `localStorage` on every change, and "Draft saved" shows only when that worked.
- *The file.* Its bytes go to IndexedDB, so a reload can honestly bring it back. If the browser didn't keep them, the form says so and asks for the file again.
- *After sending.* File details are kept, and the bytes are deleted.

**Today is the record's date.** "Today" is the record's `as_of` (Fri 30 Oct 2026), never the viewer's calendar. The send time uses the viewer's clock.

**Nothing jumps.** The case is part of the app, so the first frame is the real page with no splash. The profile's large files load in the background from the moment the portal opens; if they aren't in yet, the profile waits as a whole and appears in one piece. Sage's panel lies over the page instead of pushing it, and a page fades in where it stays. The orb leaves its space behind when it flies.

**Motion.** It follows Emil Kowalski's rules:

- *Curves.* A strong ease-out for arrivals and presses. Ease-in-out for things moving on screen, like the rose, the rank markers and the cell map crossfade.
- *Presses* scale to 0.97.
- *Popovers* grow from their button and leave faster than they came, with `@starting-style` for entrances.
- *Pages* fade in where they stay; nothing slides into place.
- *Sage's notes* settle in with a short fade as each section comes into view, and its answers arrive a word at a time (26 ms apart) behind a little blur. The ring glides between things in 200 ms.
- *The sheet* (on a phone) slides up on the drawer curve and leaves faster.
- *Sage's orb* breathes on a sine curve and its cloud turns slowly, quickening smoothly (never jumping) when Sage is busy. Its flight follows the scroll, so it stops and reverses with it, and it pauses once it has landed. The button opens out from its mark in 280 ms and closes faster.
- *Hover* effects apply only with a real pointer.
- *Signing in*: the orb's moves are 640 ms on ease-in-out, since they cross the screen; the sign-in's lines rise in 55 ms apart. The orb's flight into the portal is 760 ms, with its rise and its glide on different curves so it travels in an arc.
- *Reduced motion* keeps only opacity: the orb is drawn once and keeps still, fading as you scroll while the button fades in. On the sign-in the picture keeps still, the orb doesn't travel, and signing in fades into the portal.

The curves and durations are variables in `tokens.css`. JavaScript uses the same curve, from `lib/motion.ts`, for the one tween CSS can't do.

**Accessibility.**

- Every chart has a hidden data table.
- The dots and dates can be reached by keyboard, and the date picker is a radio group with arrow keys.
- Each defined term is read with its definition, so nothing has to open for a screen reader. After sending, focus moves to the thank-you.
- On Today the orb is the way to Sage until it lands; the orb in Sage's column joins the tab order only then, so the keyboard never reaches something hidden.
- Right-click works from the keyboard's menu key too, opening beside the focused thing. Follow mode has a Follow button for anyone who can't double-click. The reading notes aren't announced as you scroll; answers are.
- On touch screens, buttons and chips are at least 44px tall.
- Body text meets 4.5:1 contrast.
- Focus is always visible, including on a field with an error.
- Dates never break across lines.
- Signing in: the code's six boxes are one labelled field, described by where the code went, so a paste or a phone's code suggestion fills it. Errors are announced; so are a new code being sent and "Signing you in", but not the countdown. The arrival skips on any key, and the sign-in is inert until it shows. The picture is decorative (empty alt); the name and the line say what the portal is.

## Tradeoffs

- **Sage is scripted only for this prototype**, so it matches words, not meaning. A question it doesn't recognise gets an honest fallback with the offer to add it for the case review.
- **The gene table is 6 MB of JSON.** It loads only on Your profile and is ranked in the browser (about 100 ms). A real portal would serve the eight target rows and the ranks from an API.
- **On a phone, the year line and the gene grid scroll sideways** rather than being redrawn for a narrow screen.
- **Signing in is a demo.** There's no server: the code is always 104 287, the passkey always works, and signing out keeps this browser's copy of the record. A real portal would send the code, check it on the server, and clear the record from the device on signing out.
- **Nothing is sent anywhere.** Sending changes only this browser's copy, as the rules ask: the request's status and response change, and nothing else in the record does.

## Next steps

I spent a few hours on this, so the next step is to sit down with patients, the care team and other stakeholders to refine the direction. For now the portal does one main job: sign in, look up the results and understand them.

- **Learn the range of patients**: how much they know about genes and the science, and how much they want to know. Some know a lot and want to dig in, some know little, and some would rather not look closely at all.
- **Evolve the interface so it adapts to each of them.** Sage's follow mode is a first stab at this: press **Follow** in Sage's column and the orb follows your cursor, then click anything on the screen for an explanation in place, with what you can do next. The curious can dig into anything, and the page stays simple for everyone else.
- **Put Sage on an LLM**, with tests of its answers against the same rules: sourced, short, never judging.
- Smaller: a vertical year line and a narrower gene grid for phones; messages from the care team, so "contact you if anything else is needed" has somewhere to land; and a dark theme, since the tokens are ready for one.

## Deploy

`npm run build` writes a static site to `dist/`. Its paths are relative, and the pages live in the URL's hash, so it works from any static host or subfolder (Netlify, Vercel, GitHub Pages, S3) with no server configuration.

The live site is on Vercel, deployed from this folder with `vercel deploy --prod`. A push to GitHub doesn't deploy it.
