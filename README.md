# Laurier Loop

I built this because keeping up with campus events at Laurier usually means digging through scattered club emails and Instagram posts. Laurier Loop puts everything in one place so you can see what's coming up, check RSVP deadlines, and keep track of the stuff you actually want to go to without making an account.

![Laurier Loop preview](assets/preview.jpg)

## What it does

- **Browse & search events** — filter by category tabs or search by title, location, or club.
- **Calendar & quick stats** — see how many events are up and how many you've RSVP'd to, plus click dates on the calendar to filter down to that day.
- **No-login RSVPs** — hit RSVP to save events to **My RSVPs** right in your browser.
- **Deadline countdowns** — shows how long you have left to RSVP and flags anything within 48 hours.
- **Organizer mode** — add or delete events through the same REST API the rest of the app uses.
- **Ask about events** — a small RAG chat widget where you can ask stuff like *"any free food events this week?"* Event text gets embedded with Voyage AI and saved in SQLite, your question gets matched with cosine similarity, and Claude answers using the real events instead of making things up.

## Stack

- **Backend:** Java (built-in `HttpServer`, no framework) + SQLite
- **Frontend:** TypeScript compiled straight to browser JS, HTML, CSS
- **Chat:** Voyage AI embeddings + Claude API
- **Hosting:** Docker + Render

## Running it locally

1. Clone the repo:
   ```bash
   git clone https://github.com/KrishTday/laurier-loop.git
   cd laurier-loop
   ```
2. Build the frontend:
   ```bash
   cd frontend && npm install && npm run build
   ```
3. Build and run the backend:
   ```bash
   cd ../backend
   javac -cp libs/sqlite-jdbc-3.53.4.0.jar -d out $(find src -name "*.java")
   java -cp "out:libs/sqlite-jdbc-3.53.4.0.jar" com.laurier.events.Main
   ```
4. Open `http://localhost:8080`. It seeds sample Laurier events automatically on the first run.

If you don't have Voyage AI or Claude keys set up locally, everything else still works — the chat widget just lets you know it isn't configured.
