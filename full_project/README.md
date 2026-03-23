# SynthAIze — Research Synthesizer

A full-stack Django web app that synthesizes multiple research documents into a structured AI-generated report. Built with Python, Django, and OpenRouter AI. Features user authentication, real-time streaming, and a dark editorial UI.

---

## Features

- **User Authentication** — Register, login, logout with session management
- **Multi-document Upload** — Drag & drop PDF, TXT, MD, CSV files
- **AI Synthesis** — Powered by DeepSeek R1 via OpenRouter (free)
- **Real-time Streaming** — Report streams token by token as it generates
- **3 Report Styles** — Comprehensive, Executive, Academic
- **Custom Focus** — Guide the AI with a specific research question
- **Export** — Copy or download the final report
- **Dark UI** — Clean, professional editorial design

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.10+, Django 4.2 |
| AI | OpenRouter API (DeepSeek R1 — free) |
| Frontend | Vanilla HTML, CSS, JavaScript |
| Auth | Django built-in auth system |
| Database | SQLite (built-in) |
| PDF parsing | PyPDF2 |
| Streaming | Server-Sent Events (SSE) |

---

## Project Structure

```
full_project/
├── manage.py
├── requirements.txt
├── .env                          ← your API key goes here
├── db.sqlite3                    ← auto-created on migrate
│
├── research_synthesizer/         ← Django project config
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
│
├── synthesizer/                  ← main app
│   ├── views.py                  ← core logic + AI streaming
│   └── urls.py
│
├── templates/
│   ├── auth/
│   │   ├── login.html
│   │   └── register.html
│   └── synthesizer/
│       └── index.html            ← main app UI
│
└── static/
    ├── css/style.css
    └── js/app.js
```

---

## Local Setup

### 1. Extract the ZIP and enter the folder
```cmd
cd full_project
```

### 2. Install dependencies
```cmd
pip install -r requirements.txt
```

### 3. Create a `.env` file in the project root
```
OPENROUTER_API_KEY=sk-or-your-key-here
```
Get a free key at: https://openrouter.ai/keys

### 4. Run database migrations
```cmd
python manage.py migrate
```

### 5. Start the server
```cmd
python manage.py runserver
```

### 6. Open in browser
```
http://localhost:8000
```

---

## Hosting on PythonAnywhere (Free)

1. Create a free account at **pythonanywhere.com**
2. Go to **Files** tab → upload your project folder
3. Open a **Bash** console and run:
   ```bash
   cd full_project
   pip install -r requirements.txt --user
   python manage.py migrate
   echo "OPENROUTER_API_KEY=sk-or-your-key" > .env
   ```
4. Go to **Web** tab → Add new web app → Manual config → Python 3.10
5. Set source code path: `/home/yourusername/full_project`
6. Edit the WSGI file — replace contents with:
   ```python
   import os, sys
   path = '/home/yourusername/full_project'
   if path not in sys.path:
       sys.path.append(path)
   os.environ['DJANGO_SETTINGS_MODULE'] = 'research_synthesizer.settings'
   from django.core.wsgi import get_wsgi_application
   application = get_wsgi_application()
   ```
7. Set static files: URL `/static/` → Directory `/home/yourusername/full_project/static`
8. Click **Reload** → visit `yourusername.pythonanywhere.com`

---

## Report Sections

Every synthesis produces:

| Section | Description |
|---|---|
| Executive Summary | 2-3 sentence overview |
| Key Findings | Most important points across all docs |
| Consensus & Agreements | What sources agree on |
| Contradictions & Debates | Where sources conflict |
| Gaps & Open Questions | What remains unanswered |
| Implications & Recommendations | What the reader should do |
| Document-by-Document Highlights | Quick summary per file |

---

## Supported File Types

`.pdf` `.txt` `.md` `.csv`

Max upload size: 50MB total

---

## Pages & Routes

| URL | Page |
|---|---|
| `/` | Main synthesizer (login required) |
| `/login/` | Sign in |
| `/register/` | Create account |
| `/logout/` | Sign out |
| `/synthesize/` | POST endpoint for AI synthesis |

---

## Environment Variables

| Variable | Description |
|---|---|
| `OPENROUTER_API_KEY` | Your OpenRouter API key (required) |

---

## Skills Demonstrated

- Django full-stack development
- REST API integration (OpenRouter / OpenAI SDK)
- Server-Sent Events (SSE) for real-time streaming
- Django authentication system
- PDF text extraction
- Responsive dark-theme UI with vanilla CSS
- Environment variable management
- Free cloud deployment (PythonAnywhere)
