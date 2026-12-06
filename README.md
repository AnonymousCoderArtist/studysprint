# StudySprint 📚

A smart study planner for students. Log your daily study sessions, see where your time actually goes, spot your weakest subject, and get reminders before a subject goes cold.

**Live app:** https://anonymouscoderartist.github.io/studysprint/

Made for **IAIB 2026** (Ignite AI Buildathon, upGrad) - Problem statement: StudySprint, Smart Study Planner.

## What it does

You log four things after each study session: the **date**, the **subject**, how many **minutes** you studied, and your **confidence** (1 to 5). You also set a **weekly study-hours goal**. The app turns that into feedback.

### The six required features

- **F1 - Add an entry:** a form to log a session. It rejects blank fields, zero or negative minutes, fractions, more minutes than a day has, missing confidence, and impossible dates (future or ancient).
- **F2 - Saved history:** every session is listed newest first, with the date, subject, topic, minutes and confidence stars. Data is saved in the browser (localStorage), so it survives refresh and reopening. No account, no server.
- **F3 - Edit and delete:** every entry has Edit and Delete buttons. The dashboard, chart, progress bar and alerts update immediately.
- **F4 - Filter and search:** filter history by subject, by a from/to date range, and search across subject and topic text.
- **F5 - Goal and dashboard:** set your weekly hours target. The dashboard shows total hours in the last 7 days, a per-subject time chart, your weakest subject (lowest average confidence), and a progress bar towards the goal.
- **F6 - Smart alerts:**
  - *"You haven't studied Science for 3 days. Time to revise it!"* - fires for any subject untouched for 3+ days, and disappears when you log that subject again.
  - *"You're 7 hours short of this week's target."* - calculated live from the current week's total, replaced by a celebration when you reach the goal.

### Bonus extras

- **Exam countdown:** save your next exam and see days left on the dashboard.
- **Study streak:** consecutive days with at least one session, shown as 🔥 in the header.
- **Focus timer:** 15/25/50 min or custom. When it ends, the Add form opens prefilled with the subject and minutes so you can save the session.
- **Smart coach:** short rule-based suggestions generated from your own dashboard data (weakest subject, time balance, daily pace needed, longest session).

## Screenshots

See the [screenshots](screenshots/) folder:

- [Dashboard - phone](screenshots/dashboard-phone.png)
- [Dashboard - laptop](screenshots/dashboard-laptop.png)
- [Add session form with validation](screenshots/add-form.png)
- [History with filters](screenshots/history.png)
- [Focus timer](screenshots/timer.png)

## Tech

- Plain **HTML, CSS and JavaScript**. No frameworks, no libraries, no build step.
- Data stored in **localStorage** in your browser.
- Works on phone and laptop (responsive layout, bottom navigation on small screens).
- Hosted on **GitHub Pages**.

## Tools used

- **Instinct** (AI assistant) - helped write and test the code.
- **GitHub** - code hosting.
- **GitHub Pages** - live app hosting.
- **Google Chrome** - testing on laptop and phone-sized screens.
- **Node.js** - ran the logic test suite (`test.js`, 42 checks).

No app builder, framework, chart library or other third-party library was used.

## Run it yourself

It's a static site. Either open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

then visit http://localhost:8000.

To run the logic tests:

```bash
node test.js
```

## Notes

- All sample data in the app is fictional. No real personal details are used.
- "This week" means the last 7 days, including today.
- No passwords, API keys or secrets anywhere in this repo.
