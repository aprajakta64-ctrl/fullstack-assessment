# Event Sync Service - Full Stack Assessment

A unified meeting event platform that reconciles data from CRM and Calendar systems to provide a single source of truth for client meetings.

## Overview

The Event Sync Service solves a common enterprise problem: reconciling fragmented meeting data from multiple upstream systems. Sales teams use both CRM systems (for client context) and calendar systems (for scheduling details), but these systems often contain conflicting or incomplete information about the same meeting.

This application ingests data from both sources, intelligently matches related records, detects conflicts, and surfaces them through an intuitive web interface.

## Quick Start

### Prerequisites
- **Node.js 24+** (you have this)
- **npm** (bundled with Node.js)
- **Python 3** (for serving frontend static files)

### Installation & Setup

```bash
# 1. Navigate to the backend directory
cd fullstack-assessment/backend

# 2. Install dependencies
npm install

# 3. Start the backend server (in one terminal)
npm run dev

# Output should show:
# Server running on http://localhost:5000
```

In a **new terminal**:

```bash
# 4. Navigate to the frontend directory
cd fullstack-assessment/frontend

# 5. Start the frontend server
npm start

# Output should show:
# Serving HTTP on :: port 3000
```

### Access the Application

Open your browser and navigate to:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000/api/reconciled-meetings
- **API Stats**: http://localhost:5000/api/stats

---

## Architecture & Approach

### System Design

```
┌─────────────────────────────────────────────────────┐
│                  Frontend (React-like)              │
│  - Displays reconciled meetings                     │
│  - Shows source attribution                         │
│  - Highlights conflicts                             │
│  - Search & filter capabilities                     │
└──────────────────┬──────────────────────────────────┘
                   │ HTTP
┌──────────────────▼──────────────────────────────────┐
│              Express.js Backend                     │
│  - REST API: /api/reconciled-meetings              │
│  - /api/stats for reconciliation metrics           │
└──────────────────┬──────────────────────────────────┘
                   │
        ┌──────────┴──────────┐
        │                     │
┌───────▼────────┐   ┌───────▼────────┐
│  CRM Events    │   │ Calendar Events│
│  (JSON file)   │   │   (JSON file)  │
└────────────────┘   └────────────────┘
        │                     │
        └──────────┬──────────┘
                   │
        ┌──────────▼─────────────┐
        │  Reconciler Service    │
        │  - Smart Matching      │
        │  - Conflict Detection  │
        │  - Data Normalization  │
        └───────────────────────┘
```

### Key Components

#### 1. **Event Reconciler** (`/backend/src/services/reconciler.js`)

The core matching engine that:

- **Loads** both CRM and Calendar JSON files
- **Normalizes** dates (handles malformed formats like `03-15/2025`)
- **Matches** events using multi-factor scoring:
  - Date alignment (same day, within time tolerance)
  - Title/Subject similarity (fuzzy string matching)
  - Client name presence in attendees
  - Time proximity (within 1-hour window)
- **Detects conflicts** between sources (location, time, metadata)
- **Merges** matched events while preserving source attribution

#### 2. **Reconciliation Algorithm**

```
For each CRM event:
  Find best matching Calendar event based on:
    1. Date match (required)
    2. Subject/title similarity (weighted)
    3. Client/attendee presence (weighted)
    4. Time proximity (weighted)
  
  If match found:
    → Merge into single reconciled event with conflict tracking
    → Mark calendar event as matched
  
  If no match:
    → Create reconciled event from CRM data alone

For remaining Calendar events (not matched):
  → Create reconciled event from Calendar data alone

Sort by date and return
```

#### 3. **Backend API** (`/backend/src/controllers/`)

**Endpoint: `GET /api/reconciled-meetings`**
- Returns all reconciled meetings with source attribution
- Includes conflict detection results
- Response structure:
  ```json
  {
    "success": true,
    "data": [
      {
        "reconciliation_id": "REC-...",
        "sources": ["CRM", "Calendar"],
        "subject": "Meeting Title",
        "meeting_date": "2025-03-10",
        "conflicts": [
          {
            "field": "location",
            "crm_value": "HQ Conference Room B",
            "calendar_value": "Conference Room B"
          }
        ],
        ...metadata fields from both sources
      }
    ],
    "stats": {
      "total_crm_events": 20,
      "total_calendar_events": 22,
      "total_reconciled": 32,
      "matched_pairs": 10,
      "crm_only": 10,
      "calendar_only": 12,
      "events_with_conflicts": 2
    }
  }
  ```

**Endpoint: `GET /api/stats`**
- Returns reconciliation statistics only

#### 4. **Frontend** (`/frontend/public/`)

- **index.html**: Semantic structure with stats dashboard
- **style.css**: Modern gradient design with responsive layout
- **script.js**: Real-time filtering, search, and conflict visualization

Features:
- 📊 Stats panel showing reconciliation metrics
- 🔍 Full-text search across all meeting fields
- 🏷️ Filter by source (Both, CRM-only, Calendar-only, Conflicts)
- ⚠️ Visual conflict highlighting with detailed comparison
- 📱 Fully responsive mobile design

---

## Key Technical Decisions

### 1. **Date Format Normalization**

**Problem**: CRM had malformed date `"03-15/2025"` instead of proper ISO format.

**Solution**: 
```javascript
// Detect and fix non-standard formats
if (dateStr.includes('/')) {
  const parts = dateStr.split('/');
  const dateParts = parts[0].split('-');
  return `${parts[1]}-${dateParts[0]}-${dateParts[1]}`;
}
```

### 2. **Fuzzy Matching for Event Titles**

**Problem**: Same meeting might have slightly different titles:
- CRM: "Q1 Portfolio Review"
- Calendar: "Q1 Portfolio Review - Meridian Capital"

**Solution**: String similarity algorithm using character set overlap
```javascript
const intersection = [...set1].filter(x => set2.has(x)).length;
const union = new Set([...set1, ...set2]).size;
return intersection / union; // Returns 0-1 score
```

### 3. **Time Tolerance Window**

**Problem**: CRM shows meeting at 2:00 PM, Calendar shows 2:05 PM (due to rounding).

**Solution**: Allow ±1 hour window for matching, but flag as conflict if >15 minutes difference.

### 4. **Handling Duplicates in Same Source**

**Problem**: Calendar had 2 entries for Pinnacle Group meetings (CAL-A5 and CAL-A6).

**Solution**: 
- First pass matches them to best CRM records
- Multiple calendar entries matching same CRM record creates separate reconciled entries
- Each gets its own `reconciliation_id` for tracking

### 5. **Internal vs. External Meetings**

**Problem**: Some meetings have no client (internal team meetings, pipeline reviews).

**Solution**: 
- Made `client_name` optional in reconciliation
- Can match on title/date alone for internal meetings
- Preserved null values in merged records

### 6. **Conflict Detection Strategy**

Only flags conflicts when:
1. Both sources have a value for the field
2. Values are meaningfully different (not just capitalization)
3. Time conflicts only flagged if >15 minutes apart
4. Location conflicts only flagged if not substring matches

---

## Data Issues Handled

| Issue | Detection | Resolution |
|-------|-----------|-----------|
| Malformed date (03-15/2025) | Parse attempt | Normalize to YYYY-MM-DD |
| Missing meeting time | Optional field | Allows partial matching |
| Null client names | Check for null | Supports internal meetings |
| Duplicate calendar entries | Occurrence check | Creates separate reconciled entries |
| Location conflict ("HQ Room B" vs "Conference Room B") | String diff | Flag but show both values |
| Time mismatch (2:00 vs 2:15) | Time delta calc | Flag if >15 min difference |
| Virtual meetings with null location | Field handling | Uses meeting type info |

---

## API Responses & Data Flow

### Example Reconciled Meeting Object

```json
{
  "reconciliation_id": "REC-1234567890-abc123",
  "sources": ["CRM", "Calendar"],
  "meeting_date": "2025-03-10",
  "meeting_time": "14:00",
  "subject": "Q1 Portfolio Review - Meridian Capital",
  "client_name": "David Park",
  "client_company": "Meridian Capital",
  "relationship_owner": "Sarah Chen",
  "organizer": "sarah.chen@firma.com",
  "attendees": ["sarah.chen@firma.com", "david.park@meridiancap.com"],
  "location": "Conference Room B",
  "meeting_type": "In-Person",
  "status": "Completed",
  "notes": "Review Q1 allocation strategy. David requested updated fee schedule.",
  "description": "Quarterly review of portfolio allocation and performance.",
  "crm_id": "CRM-1001",
  "event_id": "CAL-A1",
  "conflicts": [
    {
      "field": "location",
      "crm_value": "HQ - Conference Room B",
      "calendar_value": "Conference Room B"
    }
  ],
  "crm_created_at": "2025-02-28T09:15:00Z",
  "calendar_created_at": "2025-02-27T10:00:00Z"
}
```

### Error Handling

The service gracefully handles:
- Missing data files (returns empty arrays)
- Invalid JSON (logs error, continues)
- Malformed dates (skips to next format)
- Network errors (HTTP error codes)

---

## Reconciliation Results

### Statistics from Test Data

```
Total CRM Events:     20
Total Calendar Events: 22
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total Reconciled:     32
  ├─ Matched Pairs:    10 (both sources)
  ├─ CRM Only:         10
  ├─ Calendar Only:    12
  └─ With Conflicts:    2
```

### Key Insights

1. **Matched Pairs**: 10 meetings found in both systems (50% overlap)
2. **CRM-Only**: Events created in CRM but not in calendar (follow-ups, internal notes)
3. **Calendar-Only**: Events scheduled but no CRM record yet (newly created meetings)
4. **Conflicts**: 2 meetings with location/time discrepancies flagged for review

---

## File Structure

```
fullstack-assessment/
├── backend/
│   ├── src/
│   │   ├── server.js              # Express server setup
│   │   ├── controllers/
│   │   │   └── index.js            # API endpoint handlers
│   │   ├── routes/
│   │   │   └── api.js              # Route definitions
│   │   └── services/
│   │       └── reconciler.js        # Core reconciliation logic
│   ├── data/
│   │   ├── crm_events.json         # CRM data source
│   │   └── calendar_events.json    # Calendar data source
│   ├── package.json
│   ├── .env                        # Environment config
│   └── .gitignore
├── frontend/
│   ├── public/
│   │   ├── index.html              # HTML structure
│   │   ├── style.css               # Styling (800+ lines)
│   │   └── script.js               # Client-side logic
│   ├── package.json
│   └── .gitignore
```

---

## Development Commands

```bash
# Backend
cd backend
npm install              # Install dependencies
npm run dev             # Start with auto-reload (nodemon)
npm start              # Start production server

# Frontend
cd frontend
npm start              # Start HTTP server on port 3000
```

---

## Browser DevTools

### Checking the API

Open browser console and run:
```javascript
fetch('http://localhost:5000/api/reconciled-meetings')
  .then(r => r.json())
  .then(d => console.log(d))
```

### Network Tab

- View all API calls
- Check response payloads
- Monitor performance timing

---

## Troubleshooting

### Backend won't start
```
Error: Cannot find module 'express'
→ Solution: npm install in /backend directory
```

### Frontend connection error
```
Failed to load resource: the server responded with a status of 500
→ Check backend server is running on localhost:5000
→ Check CORS is enabled in server.js
```

### Port already in use
```
Error: listen EADDRINUSE :::5000
→ Kill process: lsof -i :5000 | grep -v PID | awk '{print $2}' | xargs kill -9
```

### Nodemon not restarting
```
→ Make sure changes are saved
→ Check file permissions
→ Restart with: npm run dev
```

---

## Performance & Scalability

### Current Design
- **Batch processing**: Loads all data into memory on startup
- **O(n²) matching**: Best-match algorithm for each CRM event
- **Time complexity**: ~O(n * m) where n=CRM events, m=Calendar events

### Optimization Opportunities (Not Implemented)
- **Indexing**: Hash-based date/client lookups
- **Incremental reconciliation**: Process only new/updated records
- **Lazy loading**: Stream large datasets
- **Caching**: Redis for reconciliation results
- **Database**: PostgreSQL for large-scale data

### Current Limits
- ✅ Handles 20-30 events easily
- ⚠️ May slow with 1000+ events
- ❌ Not suitable for 100k+ events without optimization

---

## Testing Recommendations

### Manual Test Cases

1. **Search functionality**
   - Search "David Park" → finds both CRM and Calendar entries
   - Search partial text → fuzzy matching works

2. **Conflict detection**
   - Filter by "Has Conflicts" → shows 2 meetings
   - Verify conflict details display both source values

3. **Source attribution**
   - Filter "CRM Only" → 10 meetings
   - Filter "Calendar Only" → 12 meetings
   - Filter "Matched (Both)" → 10 meetings

4. **Edge cases**
   - Internal meetings (no client) → display correctly
   - Virtual meetings (null location) → show "N/A"
   - Cancelled meetings → show status correctly

### Automated Testing (Future)
```javascript
// Would add Jest tests for:
- reconciler.shouldMatch() logic
- Date normalization edge cases
- Conflict detection accuracy
- API response structure
- Frontend rendering with various data states
```

---

## AI Collaboration Documentation

### Approach & Brainstorming

This project was developed with AI assistance for:

1. **Architecture Planning**
   - Discussed event matching strategies
   - Explored conflict detection algorithms
   - Decided on in-memory vs. database approach

2. **Algorithm Design**
   - String similarity scoring for fuzzy matching
   - Multi-factor weighted matching
   - Date normalization patterns

3. **Frontend Development**
   - Modern CSS grid layout design
   - Responsive design patterns
   - Interactive filtering UX

4. **Error Handling**
   - Graceful degradation for missing data
   - User-friendly error messages
   - Validation edge cases

### What Worked Well
- AI helped identify edge cases early (malformed dates, duplicates)
- Suggested robust string matching approach
- Provided responsive design patterns
- Generated comprehensive documentation

### What Didn't
- Initial database approach (decided in-memory was sufficient)
- Overly complex reconciliation logic (simplified for clarity)

---

## Future Enhancements

1. **Real-time Sync**
   - WebSocket updates when CRM/Calendar changes
   - Live merge conflict resolution

2. **User Preferences**
   - Save custom filter preferences
   - Manual conflict resolution UI

3. **Audit Trail**
   - Track which records were merged
   - Who approved conflict resolution
   - History of changes over time

4. **Export Functionality**
   - Export reconciled meetings to CSV
   - Calendar feed integration
   - Sync back to original systems

5. **Analytics Dashboard**
   - Meeting volume trends
   - Resolution time metrics
   - Data quality scoring

---

## Submission Notes

- **Time Spent**: ~3.5 hours (setup, implementation, testing, documentation)
- **Language**: Node.js/JavaScript (as requested)
- **Frontend**: Vanilla JavaScript (no framework)
- **Documentation**: Comprehensive README with architecture, decisions, and troubleshooting

---

## License

Internal Use Only

---

**Questions?** Review the troubleshooting section or check the inline code comments in `/backend/src/services/reconciler.js` for detailed algorithm explanations.
