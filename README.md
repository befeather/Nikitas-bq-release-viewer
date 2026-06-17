# BigQuery Release Notes Explorer

A premium, modern web application built using a Python Flask backend and a responsive, glassmorphic vanilla HTML/CSS/JavaScript frontend. It fetches, parses, and formats the official Google Cloud BigQuery release notes feed, providing searchable analytics, dynamic filtering, and interactive calendar exporting features.

> [!NOTE]
> All feed data is processed locally and formatted on the fly. The application is completely self-contained and does not require complex setup or API credentials.

---

## 🚀 Key Features

* **Real-time Feed Sync & Parsing**: Fetches the official Atom release notes feed and splits clustered entries into individual updates on-the-fly.
* **Premium Night-Mode Design**: A visually stunning UI featuring glassmorphic container cards, custom category color styling, and smooth transition animations.
* **Smart Filter & Search**: Instantly filters updates by category (Features, Announcements, Issues, Changes, Breaking) and searches text across all update content.
* **Interactive Calendar Integration**: Offers a customized popup modal to review and edit release updates, with exports to **Google Calendar** (direct link) and **iCalendar (.ics file)** downloads.
* **Resilient Cache System**: Caches the feed in-memory for 15 minutes to maximize loading speeds and prevent feed rate-limiting, with automatic cache bypass on manual sync.

---

## 📂 Project Architecture

The workspace is organized with a clean, standard Flask directory structure:

```
bq-releases-notes/
├── app.py                     # Flask backend server (handles feed parsing, routing, caching)
├── templates/
│   └── index.html             # Responsive layout, control panels, modal portals
└── static/
    ├── css/
    │   └── styles.css         # Glassmorphism, animations, custom theme styling
    └── js/
        └── app.js             # State management, filter actions, Google Cal & ICS generation
```

* Backend parsing leverages Python's built-in `xml.etree.ElementTree` and regular expressions to parse XML safely without extra heavy libraries.
* Calendar event preparation calculates date offsets accurately to construct perfect all-day calendar events (inclusive start, exclusive end).

---

## 💻 How to Run Locally

Follow these simple steps to start the application:

1. **Verify Dependencies**:
   Ensure Python 3 and Flask are installed:
   ```bash
   python3 -c "import flask"
   ```

2. **Launch the Flask Server**:
   From your workspace root `/home/nikita/agy-cli-kgl-projects/bq-releases-notes`, run:
   ```bash
   python3 app.py
   ```

3. **Open the Application**:
   Navigate to the local URL in your web browser:
   * **[http://localhost:5000](http://localhost:5000)**

---

## 📅 Calendar Export Integrations

When you select an update and click **Add to Calendar**, a customization modal opens where you can tweak the title, date, and description.

### 1. Google Calendar
* Triggers a secure URL template containing pre-populated metadata:
  ```
  https://calendar.google.com/calendar/render?action=TEMPLATE&text={TITLE}&dates={START_DATE}/{END_DATE}&details={DETAILS}...
  ```
* Configured as an **All-Day Event** on the day of the release. The app automatically shifts the end date (exclusive) ahead by one day to meet Google's API specification.

### 2. iCalendar (.ics File)
* Generates standard RFC 5545 format directly in the client browser:
  ```
  BEGIN:VCALENDAR
  VERSION:2.0
  BEGIN:VEVENT
  DTSTART;VALUE=DATE:20260615
  DTEND;VALUE=DATE:20260616
  SUMMARY:[BigQuery] Feature: Gemini Cloud Assist...
  END:VEVENT
  END:VCALENDAR
  ```
* Downloads instantly without any backend round-trips. Files can be imported directly into Outlook, Apple Calendar, or Thunderbird.
