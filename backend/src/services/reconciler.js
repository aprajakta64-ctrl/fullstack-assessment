const fs = require('fs');
const path = require('path');

class EventReconciler {
  constructor() {
    this.crmEvents = this.loadJSON(path.join(__dirname, '../../data/crm_events.json'));
    this.calendarEvents = this.loadJSON(path.join(__dirname, '../../data/calendar_events.json'));
    this.reconciled = [];
  }

  loadJSON(filePath) {
    try {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error loading ${filePath}:`, error.message);
      return [];
    }
  }

  /**
   * Normalize date string to YYYY-MM-DD format
   */
  normalizeDate(dateStr) {
    if (!dateStr) return null;
    
    // Handle ISO format with time (2025-03-10T14:00:00)
    if (dateStr.includes('T')) {
      return dateStr.split('T')[0];
    }
    
    // Handle YYYY-MM-DD
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
      return dateStr;
    }
    
    // Handle MM-DD/YYYY or DD-MM/YYYY variants (malformed)
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 2) {
        const dateParts = parts[0].split('-');
        const year = parts[1];
        if (dateParts.length === 2) {
          // Assume MM-DD format
          return `${year}-${dateParts[0]}-${dateParts[1]}`;
        }
      }
    }
    
    return null;
  }

  /**
   * Extract normalized datetime for matching
   */
  getDateTimeKey(crm) {
    const date = this.normalizeDate(crm.meeting_date);
    if (!date) return null;
    
    // Time is optional - if missing, we'll be lenient in matching
    const time = crm.meeting_time ? crm.meeting_time.substring(0, 5) : null;
    return time ? `${date}T${time}` : date;
  }

  /**
   * Extract normalized datetime for calendar events
   */
  getCalendarDateTimeKey(cal) {
    if (!cal.start_time) return null;
    
    const datetime = cal.start_time.substring(0, 16); // YYYY-MM-DDTHH:MM
    return datetime;
  }

  /**
   * Calculate similarity score between two strings (0-1)
   */
  stringSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();
    
    if (s1 === s2) return 1;
    
    // Check if one contains the other
    if (s1.includes(s2) || s2.includes(s1)) return 0.9;
    
    // Simple character overlap score
    const set1 = new Set(s1);
    const set2 = new Set(s2);
    const intersection = [...set1].filter(x => set2.has(x)).length;
    const union = new Set([...set1, ...set2]).size;
    
    return union > 0 ? intersection / union : 0;
  }

  /**
   * Check if two events likely refer to the same meeting
   */
  shouldMatch(crmEvent, calEvent) {
    // Date/time matching (allowing 1-hour window for timezone/entry differences)
    const crmDateTime = this.getDateTimeKey(crmEvent);
    const calDateTime = this.getCalendarDateTimeKey(calEvent);
    
    if (!crmDateTime || !calDateTime) return false;
    
    const crmDate = crmDateTime.split('T')[0];
    const calDate = calDateTime.split('T')[0];
    
    if (crmDate !== calDate) return false;
    
    // If times exist, check they're within 1 hour
    if (crmDateTime.includes('T') && calDateTime.includes('T')) {
      const crmTime = crmDateTime.split('T')[1];
      const calTime = calDateTime.split('T')[1];
      
      const crmMinutes = parseInt(crmTime.split(':')[0]) * 60 + parseInt(crmTime.split(':')[1]);
      const calMinutes = parseInt(calTime.split(':')[0]) * 60 + parseInt(calTime.split(':')[1]);
      
      if (Math.abs(crmMinutes - calMinutes) > 60) return false;
    }
    
    // Subject/Title matching
    const titleSimilarity = this.stringSimilarity(crmEvent.subject, calEvent.title);
    if (titleSimilarity < 0.5) return false;
    
    // Client name in attendees check
    if (crmEvent.client_name) {
      const attendeeStr = (calEvent.attendees || []).join(' ').toLowerCase();
      const clientWords = crmEvent.client_name.toLowerCase().split(' ');
      const hasClientName = clientWords.some(word => attendeeStr.includes(word));
      
      if (!hasClientName) return false;
    }
    
    return true;
  }

  /**
   * Main reconciliation logic
   */
  reconcile() {
    const matched = new Set();
    this.reconciled = [];
    
    // First pass: match CRM events with calendar events
    this.crmEvents.forEach(crmEvent => {
      let matchedCalEvent = null;
      let bestScore = 0;
      
      this.calendarEvents.forEach((calEvent, calIndex) => {
        if (matched.has(calIndex)) return; // Already matched
        
        if (this.shouldMatch(crmEvent, calEvent)) {
          // Calculate a quality score to pick best match if multiple
          const titleScore = this.stringSimilarity(crmEvent.subject, calEvent.title);
          if (titleScore > bestScore) {
            bestScore = titleScore;
            matchedCalEvent = { event: calEvent, index: calIndex };
          }
        }
      });
      
      if (matchedCalEvent) {
        matched.add(matchedCalEvent.index);
        this.reconciled.push(this.mergeEvents(crmEvent, matchedCalEvent.event));
      } else {
        // CRM event with no calendar match
        this.reconciled.push(this.mergeEvents(crmEvent, null));
      }
    });
    
    // Second pass: add unmatched calendar events
    this.calendarEvents.forEach((calEvent, index) => {
      if (!matched.has(index)) {
        this.reconciled.push(this.mergeEvents(null, calEvent));
      }
    });
    
    // Sort by date
    this.reconciled.sort((a, b) => {
      const dateA = this.normalizeDate(a.meeting_date) || '9999-12-31';
      const dateB = this.normalizeDate(b.meeting_date) || '9999-12-31';
      return dateA.localeCompare(dateB);
    });
    
    return this.reconciled;
  }

  /**
   * Merge CRM and Calendar events, detecting conflicts
   */
  mergeEvents(crmEvent, calEvent) {
    const conflicts = [];
    const sources = [];
    
    if (crmEvent) sources.push('CRM');
    if (calEvent) sources.push('Calendar');
    
    // Build merged event, preferring non-null values
    const merged = {
      reconciliation_id: this.generateId(),
      sources: sources,
      conflicts: [],
      
      // Meeting identification
      meeting_date: crmEvent?.meeting_date || calEvent?.start_time?.split('T')[0],
      meeting_time: crmEvent?.meeting_time || calEvent?.start_time?.split('T')[1]?.substring(0, 5),
      subject: crmEvent?.subject || calEvent?.title,
      
      // Client info (from CRM)
      client_name: crmEvent?.client_name || null,
      client_company: crmEvent?.client_company || null,
      
      // People
      relationship_owner: crmEvent?.relationship_owner || null,
      organizer: calEvent?.organizer || null,
      attendees: calEvent?.attendees || [],
      
      // Location/Type
      location: crmEvent?.location || calEvent?.location || null,
      meeting_type: crmEvent?.meeting_type || null,
      
      // Details
      notes: crmEvent?.notes || null,
      description: calEvent?.description || null,
      
      // Status
      status: crmEvent?.status || calEvent?.status || null,
      
      // Timestamps
      crm_created_at: crmEvent?.created_at || null,
      calendar_created_at: calEvent?.created_at || null,
      
      // IDs
      crm_id: crmEvent?.crm_id || null,
      event_id: calEvent?.event_id || null,
    };
    
    // Detect conflicts
    if (crmEvent && calEvent) {
      // Location conflict
      if (crmEvent.location && calEvent.location) {
        const crmLoc = crmEvent.location.toLowerCase();
        const calLoc = calEvent.location.toLowerCase();
        if (crmLoc !== calLoc && !crmLoc.includes(calLoc) && !calLoc.includes(crmLoc)) {
          conflicts.push({
            field: 'location',
            crm_value: crmEvent.location,
            calendar_value: calEvent.location,
          });
          merged.location_conflict = true;
        }
      }
      
      // Meeting type conflict
      if (crmEvent.meeting_type && (crmEvent.meeting_type !== 'Virtual' && crmEvent.meeting_type !== 'In-Person')) {
        // No conflict for other types
      }
      
      // Time conflict (if both have specific times)
      if (crmEvent.meeting_time && calEvent.start_time) {
        const crmTime = crmEvent.meeting_time?.substring(0, 5) || '';
        const calTime = calEvent.start_time?.substring(11, 16) || '';
        if (crmTime && calTime && crmTime !== calTime) {
          const crmMin = parseInt(crmTime.split(':')[0]) * 60 + parseInt(crmTime.split(':')[1]);
          const calMin = parseInt(calTime.split(':')[0]) * 60 + parseInt(calTime.split(':')[1]);
          if (Math.abs(crmMin - calMin) > 15) {
            conflicts.push({
              field: 'time',
              crm_value: crmEvent.meeting_time,
              calendar_value: calEvent.start_time?.substring(11, 16),
            });
            merged.time_conflict = true;
          }
        }
      }
    }
    
    merged.conflicts = conflicts;
    return merged;
  }

  /**
   * Generate unique ID for reconciled event
   */
  generateId() {
    return 'REC-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * Get reconciled meetings
   */
  getMeetings() {
    return this.reconciled;
  }

  /**
   * Get statistics about reconciliation
   */
  getStats() {
    return {
      total_crm_events: this.crmEvents.length,
      total_calendar_events: this.calendarEvents.length,
      total_reconciled: this.reconciled.length,
      matched_pairs: this.reconciled.filter(m => m.sources.length === 2).length,
      crm_only: this.reconciled.filter(m => m.sources.length === 1 && m.sources[0] === 'CRM').length,
      calendar_only: this.reconciled.filter(m => m.sources.length === 1 && m.sources[0] === 'Calendar').length,
      events_with_conflicts: this.reconciled.filter(m => m.conflicts.length > 0).length,
    };
  }
}

module.exports = EventReconciler;
