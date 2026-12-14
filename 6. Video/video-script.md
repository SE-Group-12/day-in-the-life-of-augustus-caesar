# Day in the Life of Augustus Caesar

## Full Project Demo Script

**Target length:** about 8 minutes

**Format:** show the project documents, then walk through the live website and supporting implementation.

### Before Recording

- Open the live app at <http://localhost:5173/>.
- Open the [Personas PDF](../1.%20Understanding%20and%20Requirements/3.%20User%20Research/1.%20Personas.pdf) and [User Stories PDF](../1.%20Understanding%20and%20Requirements/3.%20User%20Research/2.%20User%20Stories.pdf).
- Pick one real user story to highlight. Be ready to point out the app feature that addresses it.
- Keep a clean browser session for the first-time visitor walkthrough. Prepare a second session if you want to show a completed chapter or ending without playing the whole story during the recording.
- Keep passwords, private `.env` values, and personal information off screen.

---

## 1. Introduction — 0:00–0:20

**Show**

- Project title
- The live app on its opening screen

**Say**

> “This is *Day in the Life of Augustus Caesar*, an interactive history project where visitors talk with Augustus in AD 12. I’ll start with the people and needs behind the design, then give you a full tour of the experience and how we built it.”

## 2. Personas — 0:20–0:55

**Show**

- Open the Personas PDF.
- Zoom in so the persona profiles are easy to read.
- Point out each persona’s goals and needs.

**Say**

> “We used personas to keep the project grounded in its intended visitors. Here are the profiles we designed for. I’ll focus on **[name or role of one persona]**: **[briefly describe their main goal or need from the PDF]**. That gives us a practical way to check whether the experience is clear and useful for different kinds of visitors.”

## 3. User Stories — 0:55–1:30

**Show**

- Open the User Stories PDF.
- Show one or two relevant stories clearly.
- Point out the story you selected and its connection to the persona.

**Say**

> “The user stories turn those needs into things a visitor should be able to do. Here’s one from the document: **[read or briefly summarize one exact user story]**. We can see how that need appears in the app when I **[name the feature you’ll demonstrate next]**.”

## 4. Project Overview — 1:30–2:00

**Show**

- Show the architecture diagram from the report, if available.
- Briefly show the client and server running in their terminals.
- Return to the app.

**Say**

> “The project uses a React and Vite frontend with an Express API. The client sends messages to the server, which validates them, finds a matching historical topic, updates the game state, and returns a sourced response. The historical content is stored as structured data. It runs locally without an external AI service.”

## 5. First-Time Visitor and Guided Tour — 2:00–2:30

**Show**

- Step through the opening **How to play** tour.
- Point out the questions, favour, chapters and chat log as they’re introduced.
- Close the tour and show the opening screen.

**Say**

> “A new visitor starts in Rome in AD 12 with a short guided tour. It explains the main parts of the experience before the visitor begins. The guide can be opened again later with the Help button, so visitors can find their way without needing someone to explain the interface.”

## 6. Ask Augustus a Question — 2:30–3:20

**Show**

- Choose one of the suggested questions on screen.
- Let Augustus’s answer finish.
- Point out the source, favour change and any Annals notification.

**Say**

> “Visitors can begin with a suggested question. I’ll choose this one and let Augustus answer. The response gives the visitor historical context, shows its source, and updates favour. When a topic unlocks new material, the Annals lets the visitor explore it further.”

## 7. Explore Freely — 3:20–3:55

**Show**

- Type **“How did you rebuild Rome?”**
- Let the response finish.
- Point out any source or quote marker shown with the answer.

**Say**

> “Visitors aren’t limited to the suggestions. They can ask their own question and move between topics. Here I’m asking about rebuilding Rome. The answer connects the conversation to historical sources, and the interface marks quoted material where applicable.”

## 8. Choices, Favour and Recovery — 3:55–4:30

**Show**

- If time allows, ask **“So you're a king in all but name?”** and point out the favour change.
- Enter **“asdfgh”** to show how the app handles an unclear message.

**Say**

> “The conversation responds to the visitor’s choices: some answers can raise favour and others can lower it. If a message isn’t understood, Augustus asks the visitor to try again rather than inventing an answer. The app also handles unsuitable requests and limits overly long messages.”

## 9. Chapters and Endings — 4:30–5:10

**Show**

- Open the Chapters panel and point to chapter progress and any requirements.
- Show the ending screen from a prepared session, if available.
- Point out its reward and the endings-reached count.

**Say**

> “The story is divided into chapters, and progress carries through the day. Favour affects what the visitor can access and how Augustus’s story ends. Here’s a completed session: the ending screen shows the outcome and reward. Preparing this session ahead of time lets me show the full arc without rushing through every exchange.”

## 10. Annals and Chat Log — 5:10–5:45

**Show**

- Open the Annals and show unlocked entries and further-reading information.
- Open the chat log and scroll through the conversation.

**Say**

> “The Annals collects historical topics as visitors discover them and points to sources and further reading. The chat log keeps the conversation available to review, so visitors can revisit what Augustus said.”

## 11. Privacy and Shared Devices — 5:45–6:25

**Show**

- Open the privacy notice.
- Show the saved conversations and the **New chat**, **Restart** and **Clear my data** controls.
- Do not clear the recording session’s data.

**Say**

> “The project is designed for places like classrooms and museums, where people may share a device. Visitors don’t need accounts, and the app provides ways to start again or remove saved data. The privacy notice explains what is stored and how visitors can clear it when they finish.”

## 12. Responsive Design and Accessibility — 6:25–6:50

**Show**

- Narrow the browser window and show how the side panels adapt.
- Widen it again.
- Point out the sound control and keyboard or screen-reader guidance.

**Say**

> “The layout adapts to a narrower screen, which is useful on tablets. Visitors can control sound, and the interface includes accessibility support such as reduced-motion behavior and screen-reader announcements.”

## 13. Staff Tools — 6:50–7:25

**Show**

- If staff access is enabled, open `/#admin`.
- Sign in using the prepared private password.
- Show the conversation list and moderation controls, then sign out.

**Say**

> “There’s also a staff page for reviewing and moderating saved conversations. Staff access is disabled unless it’s configured on the server. I’m using a prepared local setup here; I won’t show the password or any private visitor information.”

## 14. How the Team Built and Checked It — 7:25–8:00

**Show**

- Show a few project requirements or acceptance criteria.
- Show one relevant code file, such as `matching.js`, and a structured content record.
- Briefly show a reviewed pull request or a successful lint/build result.

**Say**

> “The team connected project requirements to implementation, built features in separate branches, and reviewed changes through pull requests. The matching logic and structured historical content make it possible to update the material without rewriting the interface. We also checked the project with **[briefly state the tests your team actually ran]**.”

## 15. Closing — 8:00–8:15

**Show**

- Return to the conversation screen.
- Finish on the project title.

**Say**

> “The personas and user stories shaped a guided, sourced experience where visitors can explore Roman history through conversation. That’s *Day in the Life of Augustus Caesar*. Thank you for watching.”
