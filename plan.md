# Analysis: How WebTime Tracker Works & Relevance to Parent Buddy

## How WebTime Tracker Works

WebTime Tracker (by Peta Sittek) is a Chrome extension that tracks how much time you spend on each website. Here's its complete technical breakdown:

### Architecture (Manifest V2)

```
webtime-tracker/
├── manifest.json          # Extension config (MV2)
├── background.js          # Persistent background page - core tracking engine
├── popup.html / popup.js  # Toolbar popup - displays charts & stats
├── js/                    # Utility modules (config, storage, helpers)
├── css/                   # Styles for popup UI
├── html/                  # Additional HTML templates
└── icon/                  # Extension icons
```

### Chrome APIs Used

| API | Purpose |
|-----|---------|
| `chrome.tabs.onActivated` | Detect when user switches tabs |
| `chrome.tabs.query` | Get the URL/domain of the active tab |
| `chrome.idle.queryState()` | Detect if user is idle (configurable threshold) |
| `chrome.windows.onFocusChanged` | Detect when Chrome window loses/gains focus |
| `chrome.storage.local` | Persist all tracking data locally |
| `unlimitedStorage` permission | Store data without quota limits |

### Core Tracking Algorithm

1. **Active Tab Detection**: Listens to `chrome.tabs.onActivated` to know which tab is in the foreground. Extracts the domain from the URL via `parseDomainFromUrl()`.

2. **Time Counting Loop**: Two intervals run continuously:
   - `INTERVAL_UPDATE_MS` (~1 second): Calls `updateDomains()` to increment the active domain's second counter
   - `INTERVAL_SAVE_MS` (~periodic): Flushes accumulated data to `chrome.storage.local`

3. **Idle Detection**: Before incrementing time, the extension calls `chrome.idle.queryState(idleThreshold)`. Time is ONLY counted when:
   - Idle state === `"active"` (user is not idle)
   - Chrome window is focused (not minimized or behind other apps)
   - The domain is not in the blacklist

4. **Blacklist Filtering**: Internal URLs (`chrome://`, `chrome-extension://`, `about:`, etc.) are excluded from tracking via `BLACKLIST_DOMAIN` and `BLACKLIST_PROTOCOL` arrays.

### Data Storage Schema

```javascript
domains = {
  "youtube.com": {
    name: "youtube.com",
    alltime: 123456,         // total seconds ever
    days: {
      "2024-01-15": {
        seconds: 3600,       // seconds spent this day
        // per-day breakdown
      }
    }
  }
}

seconds = {
  today: 7200,               // total seconds today across all sites
  alltime: 500000            // total seconds tracked ever
}
```

### Statistics & Visualization (popup.js)

- **Three views**: Today, Daily Average, All-Time
- **Doughnut charts**: Color-coded domain breakdown with percentages
- **Interactive tables**: Sortable domain rankings, hover sync with charts
- **Per-domain detail**: Weekly distribution, first/last visit, min/max usage days
- **Daily averages**: Computed as `alltime_seconds / days_since_install`
- **Export**: CSV export and JSON backup/restore with SHA-256 integrity check
- **Screenshot mode**: Captures popup for sharing

### Key Design Decisions

1. **100% local** - No server, no accounts, no data leaves the browser
2. **Offline capable** - Works without internet
3. **Passive tracking** - No user action needed; runs silently in background
4. **Precision via idle detection** - Doesn't count time when user walks away
5. **Minimal permissions** - Only `tabs` + `idle` + `storage` (no `<all_urls>` content scripts)

---

## Implementation Plan: Add Time Tracking to Parent Buddy

### Goal
Integrate WebTime Tracker-style per-domain time tracking into the Parent Buddy extension so parents can see how much time their child spends on each website/domain, visualized in the dashboard.

### Step 1: Add Domain Time Tracking to background.js

**What to do:**
- Add a time tracking module that records seconds spent per domain
- Use the same algorithm as WebTime Tracker:
  - Track the currently active tab's domain
  - Use `chrome.idle.queryState()` to detect if user is idle
  - Use `chrome.windows.onFocusChanged` to detect window focus
  - Increment seconds every ~1 second only when active + focused
- Store accumulated time locally in `chrome.storage.local` as a fallback
- Report time data to the backend periodically (alongside existing tab reports)

**Changes to `background.js`:**
- Add idle detection listener
- Add window focus listener
- Add a 1-second interval that increments the active domain's counter
- Modify the existing tab-reporting interval (every 3 seconds) to also send accumulated time data to a new endpoint

### Step 2: Add Backend Endpoint for Time Data

**New endpoint: `POST /api/time`**
- Receives: `{ deviceId, domainTimes: { "youtube.com": 120, "google.com": 45, ... } }`
- Stores cumulative per-domain time in a new database table

**New endpoint: `GET /api/time`**
- Query params: `?deviceId=...&since=timestamp`
- Returns per-domain time data for dashboard display

### Step 3: Add Database Table

**New table: `domain_time`**
```sql
CREATE TABLE domain_time (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  date TEXT NOT NULL,           -- YYYY-MM-DD
  seconds INTEGER DEFAULT 0,
  updated_at INTEGER,
  UNIQUE(device_id, domain, date)
);
CREATE INDEX idx_domain_time_device_date ON domain_time(device_id, date);
```

### Step 4: Add Time Stats to Dashboard

**Changes to `dashboard.html`:**
- Add a "Screen Time" section with:
  - Today's total browsing time
  - Per-domain breakdown (sorted by time spent)
  - Simple bar chart or table showing top domains
  - Daily/weekly trends

### Step 5: Add Telegram Commands for Time Stats

**New commands in `handlers.js`:**
- "how much time on youtube?" -> Returns time spent on youtube.com today
- "screen time today" -> Returns total + per-domain breakdown
- "screen time this week" -> Returns weekly summary

**Update `commandParser.js`:**
- Add new action type: `GET_SCREEN_TIME`
- Parse params: `{ domain?: string, period: 'today' | 'week' | 'month' }`

### Step 6: Update manifest.json

- Add `"idle"` permission (not currently present)
- The `tabs` permission is already present

---

### File Change Summary

| File | Action | Description |
|------|--------|-------------|
| `manifest.json` | Edit | Add `"idle"` permission |
| `background.js` | Edit | Add time tracking loop, idle detection, window focus, domain time reporting |
| `backend/db.js` | Edit | Add `domain_time` table, CRUD functions |
| `backend/routes/index.js` | Edit | Mount new time routes |
| `backend/routes/time.js` | Create | New route for POST/GET time data |
| `backend/dashboard.html` | Edit | Add screen time visualization section |
| `backend/telegram/handlers.js` | Edit | Add screen time command handler |
| `backend/ai/commandParser.js` | Edit | Add GET_SCREEN_TIME action type |

### Implementation Order

1. `manifest.json` - Add idle permission
2. `background.js` - Core time tracking logic
3. `backend/db.js` - Database table and functions
4. `backend/routes/time.js` - API endpoints
5. `backend/routes/index.js` - Mount routes
6. `backend/dashboard.html` - Dashboard UI
7. `backend/ai/commandParser.js` - Parse screen time commands
8. `backend/telegram/handlers.js` - Handle screen time queries
