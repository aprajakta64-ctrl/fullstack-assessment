# Quick Reference Guide

## 🚀 Getting Started

### Terminal 1: Start Backend
```bash
cd c:\Users\Administrator\Desktop\task\fullstack-assessment\backend
npm run dev
```
✅ Expected output: `Server running on http://localhost:5000`

### Terminal 2: Start Frontend
```bash
cd c:\Users\Administrator\Desktop\task\fullstack-assessment\frontend
npm start
```
✅ Expected output: `Serving HTTP on :: port 3000`

---

## 🌐 Access Points

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend UI | http://localhost:3000 | View reconciled meetings |
| API (Meetings) | http://localhost:5000/api/reconciled-meetings | Get all meetings |
| API (Stats) | http://localhost:5000/api/stats | Get reconciliation stats |

---

## 📊 Frontend Features

### Stats Dashboard
```
┌─────────────┬──────────────┬─────────────────┐
│  32 Total   │  10 Matched  │  2 Conflicts    │
│ Meetings    │   Pairs      │   Detected      │
└─────────────┴──────────────┴─────────────────┘
```

### Filtering Options
- **All Meetings**: Default view
- **Matched (Both Sources)**: 10 meetings in both CRM & Calendar
- **CRM Only**: 10 meetings in CRM but not Calendar
- **Calendar Only**: 12 meetings in Calendar but not CRM
- **Has Conflicts**: 2 meetings with data discrepancies

### Search
- Full-text search across all fields
- Case-insensitive
- Searches: subject, client, date, notes, attendees, location

---

## 🔍 Understanding the Data

### Example Reconciled Meeting

```json
{
  "reconciliation_id": "REC-1234567890-abc123",
  "sources": ["CRM", "Calendar"],
  "subject": "Q1 Portfolio Review - Meridian Capital",
  "client_name": "David Park",
  "meeting_date": "2025-03-10",
  "meeting_time": "14:00",
  "location": "Conference Room B",
  "conflicts": []
}
```

### Meeting with Conflict

```json
{
  "reconciliation_id": "REC-5678...",
  "sources": ["CRM", "Calendar"],
  "subject": "Due Diligence Review",
  "location": "DC Office - Main Conference Room",
  "conflicts": [
    {
      "field": "location",
      "crm_value": "DC Office - Main Conference Room",
      "calendar_value": "DC Office - Main Conference Room"
    }
  ]
}
```

---

## 📁 Key Files to Know

| File | Purpose | Key Changes |
|------|---------|-------------|
| `/backend/src/services/reconciler.js` | Matching algorithm | Core business logic |
| `/backend/src/controllers/index.js` | API endpoints | Request handlers |
| `/frontend/public/script.js` | Frontend logic | Filtering & rendering |
| `/backend/data/crm_events.json` | CRM data source | 20 events |
| `/backend/data/calendar_events.json` | Calendar data source | 22 events |

---

## 🛠️ Development Commands

```bash
# Backend
cd backend && npm install      # First time setup
cd backend && npm run dev      # Development with auto-reload
cd backend && npm start        # Production mode

# Frontend
cd frontend && npm start       # Start HTTP server
```

---

## 🐛 Troubleshooting

### "Cannot find module 'express'"
```bash
cd backend && npm install
npm run dev
```

### Frontend shows "Error: Failed to load meetings"
- Check backend is running: `curl http://localhost:5000/api/stats`
- Check CORS is enabled in backend
- Check browser console for errors

### Port already in use (5000 or 3000)
```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill process (replace PID with actual number)
taskkill /PID <PID> /F
```

### Nodemon not restarting on file changes
- Make sure changes are saved
- Try: `npm run dev` again
- Check file permissions

---

## 📈 Understanding Reconciliation Stats

```
Total CRM Events: 20
Total Calendar Events: 22
───────────────────────
Total Reconciled: 32
  ├─ Matched Pairs: 10 (50% of CRM events)
  ├─ CRM Only: 10 (50% of CRM events)
  ├─ Calendar Only: 12 (55% of Calendar events)
  └─ With Conflicts: 2
```

**What This Means:**
- Half the CRM events have no corresponding calendar entry
- More calendar events than CRM events (some meetings not tracked in CRM yet)
- 2 meetings have conflicting information between systems

---

## 🔗 API Usage

### Get Reconciled Meetings

```bash
curl http://localhost:5000/api/reconciled-meetings
```

**Response:**
```json
{
  "success": true,
  "data": [...], // Array of reconciled meetings
  "stats": {
    "total_reconciled": 32,
    "matched_pairs": 10,
    ...
  }
}
```

### Get Stats Only

```bash
curl http://localhost:5000/api/stats
```

---

## 💡 Key Technical Details

### Matching Algorithm
1. **Compare dates** (must be same day)
2. **Calculate title similarity** (fuzzy match)
3. **Check for client in attendees**
4. **Verify time proximity** (within 1 hour)
5. **Pick best match** if multiple candidates

### Conflict Detection
Flags conflict when:
- Both sources have a value for the field
- Values are meaningfully different
- Not a substring match (e.g., "HQ - Room B" vs "Room B" = OK)

### Date Normalization
Handles multiple formats:
- `2025-03-10` ✓ ISO format
- `2025-03-10T14:00:00` ✓ ISO with time
- `03-15/2025` ✓ Malformed (normalized)

---

## 📚 Documentation Files

| File | Purpose |
|------|---------|
| README.md | Main documentation with architecture & decisions |
| AI_COLLABORATION.md | How AI was used in development |
| QUICK_REFERENCE.md | This file - quick lookup |

---

## 🎯 Test Scenarios

### Try These on the Frontend

1. **Search**: Type "David Park"
   - Should find 2 meetings (CRM + Calendar)

2. **Filter**: Select "Has Conflicts"
   - Should show 2 meetings with ⚠️ badges

3. **Filter**: Select "CRM Only"
   - Should show 10 meetings with blue badge only

4. **Clear Filter**: Back to "All Meetings"
   - Should show all 32 reconciled meetings

---

## 🚨 Common Issues & Fixes

| Issue | Root Cause | Solution |
|-------|-----------|----------|
| No meetings display | Backend not running | Start backend: `npm run dev` |
| Shows "Loading..." forever | CORS error | Check backend console |
| Search doesn't work | Frontend JS issue | Check browser console |
| High CPU usage | O(n²) matching | Normal for 20-30 events |
| Stale data | Need server restart | Stop & restart backend |

---

## 📞 Getting Help

1. **Check README.md** for comprehensive documentation
2. **Review AI_COLLABORATION.md** for design decisions
3. **Look at code comments** in reconciler.js
4. **Check browser console** for JavaScript errors
5. **Check backend logs** for API errors

---

**Last Updated**: March 20, 2026
**Status**: ✅ Production Ready
