# Laurier Loop

A full-stack campus events and RSVP tracker built for Wilfrid Laurier University students. Surfaces club events, deadlines, and campus happenings in one clean place instead of scattered emails — with no account required.

![Laurier Loop preview](assets/preview.jpg)

## Features

- **Minimal Dark Events Feed**: Hairline-bordered event rows with month/day badges, subtle Laurier purple and gold category dots, inline category tabs, and live search.
- **Interactive Monthly Calendar & Stats**: Right sidebar tracks total events and your RSVPs, highlights event dates on the calendar, and lets you click any day to filter.
- **No-Account RSVP Tracking**: Save events to **My RSVPs** (`• Going`) persisted per browser with no login needed.
- **RSVP Countdowns**: Highlights upcoming deadlines and flags urgent ones within 48 hours.
- **Organizer Mode**: Add or delete events through the same REST API the UI uses.
- **Ask About Events (RAG Chat)**: Embedded events are stored in SQLite via Voyage AI vectors; questions are matched by cosine similarity and grounded with Claude so answers stay tied to real campus events. Matched events appear as clickable chips that jump straight to them in the list.

## Tech Stack

- **Backend**: Java (built-in `HttpServer`, zero framework) + SQLite via JDBC
- **Frontend**: TypeScript (compiled straight to browser JS, no bundler), HTML, CSS
- **AI Chat**: Voyage AI embeddings + Claude API (RAG pipeline)
- **Hosting**: Docker + Render

## Running Locally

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
4. Open `http://localhost:8080` — sample Laurier events seed automatically on first run.

> Without Voyage AI / Claude keys set locally, everything except the chat widget works normally and the widget falls back to a friendly "not configured" message.
