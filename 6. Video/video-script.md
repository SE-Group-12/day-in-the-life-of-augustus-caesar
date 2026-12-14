1. # Day in the Life of Augustus Caesar

## Video Script

### 1. Introduction <small>(0:00–0:15)</small>

**Show**

- A short title card
- The opening screen

**Say**

> “This is *Day in the Life of Augustus Caesar*, a historical chatbot where visitors spend a day in AD 12 talking with Rome's first emperor. I'll cover who it's for, how it's built, and how it works.”

### 2. Personas and Context of Use <small>(0:15–0:45)</small>

**Show**

- The opening scene

**Say**

> “We designed for three personas: a history teacher who wants students learning actively, a museum visitor using a shared tablet without help, and an enthusiast who wants to explore freely and revisit answers. Their needs became user stories, acceptance criteria and over a hundred numbered requirements. That shaped the guided start, the short in-character answers, and the ways to review and clear a conversation.”

### 3. Architecture and Running Locally <small>(0:45–1:20)</small>

**Show**

- The architecture diagram from the report
- The two running terminals
- The app loading

**Say**

> “A React frontend, built with Vite, talks to an Express API using JSON. The server validates each message, matches it to one of seventy-eight topics using weighted keywords, updates favour and progress, and returns Augustus's reply with its source. All the content is structured JSON, so history can be corrected without touching code. Here it's running locally: the server on port 3001, the client on 5173, configured with `.env` files and no external AI service.”

### 4. Guided Tour <small>(1:20–1:35)</small>

**Show**

- The first and last steps of the guided tour

**Say**

> “New visitors get a short guided tour of questions, favour, chapters and the chat log. The Help button replays it, which suits a museum where every visitor is new.”

### 5. Interaction One: His Name <small>(1:35–2:00)</small>

**Show**

- Select the suggested question, **“Why are you called Augustus?”**
- Let the answer finish typing
- Point to the source line, the favour change and the Annals pop-up

**Say**

> “I'll pick a suggested question: ‘Why are you called Augustus?’ He explains he was born Gaius Octavius, and the Senate named him ‘the revered one’. The answer cites Suetonius and his own *Res Gestae*, favour rises by five, and a new Annals entry unlocks.”

### 6. Change of Topic <small>(2:00–2:25)</small>

**Show**

- Type **“How did you rebuild Rome?”**
- Point to the **“Quoted”** marker
- Point to the next rank under the favour bar

**Say**

> “Visitors can also type freely and change topic at any time. ‘How did you rebuild Rome?’ ‘I found Rome a city of brick and left it a city of marble.’ It's marked as quoted, because the sources attribute those words to him. Under the favour bar, the next rank, Citizen, is shown at thirty-five per cent.”

### 7. Consequences <small>(2:25–2:40)</small>

**Show**

- Type **“So you're a king in all but name?”**

**Say**

> “Choices cut both ways. Calling him a king earns a warning, a stern expression and five points lost. Low favour can lock a chapter and change how the day ends.”

### 8. Recovery and Safety <small>(2:40–3:00)</small>

**Show**

- Type nonsense, such as **“asdfgh”**

**Say**

> “If he can't understand a message, he asks you to try again rather than guessing. Small talk like ‘hello’ doesn't count as a question, graphic or offensive requests are politely refused, and the server rejects anything over two thousand characters.”

### 9. Progression and Endings <small>(3:00–3:45)</small>

**Show**

- The chapter panel with progress and the Chapter III requirement
- Switch to the pre-played window
- Finish Chapter IV
- Show the ending screen, its reward and the **“Endings reached”** counter

**Say**

> “The day has four chapters: First Light, The Senate, The House of Augustus and Legacy, each ten exchanges long. Chapter III needs fifty per cent favour, enforced by the server. Favour then decides the ending: below twenty per cent you're exiled, between twenty and eighty you leave as a citizen, and at eighty or above you become his friend. The day can also end early. Five questions in a row at zero favour means instant exile, and saying goodbye lets you leave as a citizen. Each ending earns a reward, and the game counts the endings you've found, which encourages replays.”

### 10. Annals and Sources <small>(3:45–4:05)</small>

**Show**

- The Annals:
  - **“Augustus at a glance”**
  - Unlocked entries
  - Locked hints
  - **“Find out more”**
- The chat log

**Say**

> “The Annals has eighteen entries that unlock as topics come up, with hints for what to ask next. It lists the ancient sources behind the dialogue, like Suetonius, Cassius Dio and the *Res Gestae*, and suggests further reading. The chat log keeps the full conversation.”

### 11. Privacy and Shared Devices <small>(4:05–4:35)</small>

**Show**

- The privacy notice
- Saved conversations
- **New chat**
- **Restart**
- **Clear my data**

> Do not actually clear data while recording.

**Say**

> “For shared classroom and museum devices, there are no accounts. Each browser gets a random identifier, so visitors can't see each other's chats, and personal details like emails and phone numbers are removed before saving. Visitors can delete a chat, start a new one or restart the story, and Clear my data wipes everything at the end of a session. Unused data is deleted after thirty days.”

### 12. Responsive and Accessible <small>(4:35–4:45)</small>

**Show**

- Narrow the window so the side panels collapse
- Widen the window again

**Say**

> “On tablets, the side panels collapse into buttons. Sound can be muted, animations respect reduced-motion settings, and replies are announced to screen readers.”

### 13. Staff Page and Security <small>(4:45–5:15)</small>

**Show**

- Navigate to `/#admin`
- Sign in
- Open a test conversation
- Delete one question and answer
- Sign out

**Say**

> “Staff can review and moderate saved conversations here. The password lives only in the server's `.env` file, and with none set, staff access is switched off. Wrong passwords are limited to ten every fifteen minutes, and visitors appear anonymously. Across the API, we also use security headers, restrict which sites can call it, and rate-limit chat messages.”

### 14. Engineering Process <small>(5:15–5:40)</small>

**Show**

- The GitHub repository's branches and closed pull requests
- The JSDoc comments in `matching.js`

**Say**

> “Each feature was built on its own branch and merged through pull requests, so teammates could review every change. Requirement IDs appear in code comments, linking features back to the specification, and significant functions are documented with JSDoc. We checked the frontend with ESLint and production builds. [TEAM: one sentence on how you actually tested.]”

### 15. Summary <small>(5:40–6:00)</small>

**Show**

- Return to the conversation screen
- Finish on the project title

**Say**

> “Guided, sourced and shaped by your choices, *Day in the Life of Augustus Caesar* makes Roman history something you take part in. Thank you for watching.”
