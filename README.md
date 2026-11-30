# CampusPulse

A centralized full-stack campus community platform built with **HTML5, CSS3, Vanilla JavaScript**, **Node.js + Express**, **MongoDB Atlas (Mongoose)**, and **Google Gemini AI (`@google/genai`)**.

CampusPulse brings campus announcements, event registrations, lost & found reports, issue tracking, and AI-powered notice summaries into a single modern SaaS dashboard.

---

## Project Structure

```text
CampusPulse/
├── .gitignore
├── README.md
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── backend/
    ├── .env.example
    ├── package.json
    ├── server.js
    ├── middleware/
    │   └── requireDb.js
    ├── models/
    │   ├── Announcement.js
    │   ├── Event.js
    │   ├── Issue.js
    │   ├── LostItem.js
    │   └── Registration.js
    └── routes/
        ├── ai.js
        ├── announcements.js
        ├── dashboard.js
        ├── events.js
        ├── issues.js
        └── lostFound.js
```

---

## Features

1. **Live Campus Dashboard**
   - Real-time counts from MongoDB (announcements, upcoming events, registrations, open lost & found items, active issues).
   - Recent announcements and upcoming events panels.
   - Live system health indicator (`/api/health`) for API, MongoDB, and Gemini AI.
2. **Announcements**
   - Publish announcements with title, category, author, and description.
   - Filter by category or search keyword.
   - One-click **AI Summarize** button on every announcement card.
3. **Campus Events & Duplicate-Safe Registration**
   - Create events with title, venue, date/time, optional capacity, organizer, and description.
   - Register students with name, college email, and optional student ID.
   - Prevents duplicate registrations per event + email at both API and MongoDB unique-index levels (`409 Conflict`).
   - View live registration counts and registered attendees list.
4. **Lost & Found Board**
   - Submit `lost` or `found` item reports with item name, location, contact details, and description.
   - Filter by All / Lost / Found / Resolved and toggle item status.
5. **Report an Issue**
   - Submit campus complaints with category, location, optional reporter name, and description.
   - Track and update complaint status (`Open`, `In Progress`, `Resolved`).
6. **Google Gemini AI Announcement Summarizer**
   - Summarizes lengthy campus notices securely on the backend using the official `@google/genai` SDK (`gemini-2.5-flash` by default).
   - If `GEMINI_API_KEY` is missing, displays a clear configuration message without simulated/fake output.

---

## Prerequisites

- **Node.js** v18+ (tested on Node v24)
- **MongoDB Atlas** cluster (or local MongoDB URI)
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey) (optional, required for AI Summarizer)

---

## Setup & Running Locally

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```bash
cp .env.example .env
```

Required variables in `backend/.env`:

```env
PORT=5001
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/campuspulse?retryWrites=true&w=majority
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

### 3. Start the Backend Server (Port 5001)

```bash
cd backend
npm start
```

The backend runs on **`http://localhost:5001`** and automatically serves the `frontend/` application as well.

- Open **`http://localhost:5001`** in your browser to use CampusPulse.
- You can also open `frontend/index.html` via a local static server; `frontend/app.js` connects to `http://localhost:5001/api`.

---

## REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server, MongoDB connection, and Gemini AI configuration status |
| `GET` | `/api/dashboard` | Live MongoDB counts, recent announcements, and upcoming events |
| `GET` | `/api/announcements` | List announcements (supports `?category=` and `?search=`) |
| `POST` | `/api/announcements` | Create a new announcement |
| `DELETE` | `/api/announcements/:id` | Delete an announcement |
| `GET` | `/api/events` | List events with live registration counts |
| `POST` | `/api/events` | Create a new campus event |
| `POST` | `/api/events/:id/register` | Register a student (duplicate-protected) |
| `GET` | `/api/events/:id/registrations` | List registered students for an event |
| `GET` | `/api/lost-found` | List lost/found items (`?type=lost\|found`, `?status=open\|resolved`) |
| `POST` | `/api/lost-found` | Submit a lost/found report |
| `PATCH` | `/api/lost-found/:id/status` | Update lost/found item status (`open` or `resolved`) |
| `GET` | `/api/issues` | List campus issues (`?status=`, `?category=`) |
| `POST` | `/api/issues` | Submit a campus complaint |
| `PATCH` | `/api/issues/:id/status` | Update issue status (`Open`, `In Progress`, `Resolved`) |
| `POST` | `/api/ai/summarize` | Summarize announcement text via Google Gemini |
