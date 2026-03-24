const API_URL = 'http://localhost:5000/api';

let allMeetings = [];

document.addEventListener('DOMContentLoaded', () => {
  loadMeetings();
  setupEventListeners();
});

function setupEventListeners() {
  document.getElementById('searchInput').addEventListener('input', filterMeetings);
  document.getElementById('filterSelect').addEventListener('change', filterMeetings);
}

async function loadMeetings() {
  try {
    console.log('Fetching from:', `${API_URL}/reconciled-meetings`);
    const response = await fetch(`${API_URL}/reconciled-meetings`);
    console.log('Response status:', response.status);
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const result = await response.json();
    console.log('API response:', result);
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to load meetings');
    }
    
    allMeetings = result.data || [];
    console.log('Loaded meetings:', allMeetings.length);
    updateStats(result.stats);
    renderMeetings(allMeetings);
  } catch (error) {
    console.error('Error loading meetings:', error);
    document.getElementById('meetings-container').innerHTML = `
      <div class="error">
        ❌ Failed to load meetings: ${error.message}
      </div>
    `;
  }
}

function updateStats(stats) {
  document.getElementById('total-meetings').textContent = stats.total_reconciled;
  document.getElementById('matched-pairs').textContent = stats.matched_pairs;
  document.getElementById('conflicts').textContent = stats.events_with_conflicts;
}

function filterMeetings() {
  const searchTerm = document.getElementById('searchInput').value.toLowerCase();
  const filterValue = document.getElementById('filterSelect').value;
  
  let filtered = allMeetings;
  
  // Filter by search term
  if (searchTerm) {
    filtered = filtered.filter(meeting => {
      const searchable = [
        meeting.subject,
        meeting.client_name,
        meeting.client_company,
        meeting.meeting_date,
        meeting.notes,
        meeting.description,
        meeting.relationship_owner,
        meeting.organizer,
        meeting.location,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      
      return searchable.includes(searchTerm);
    });
  }
  
  // Filter by source
  if (filterValue === 'both') {
    filtered = filtered.filter(m => m.sources.length === 2);
  } else if (filterValue === 'crm') {
    filtered = filtered.filter(m => m.sources.length === 1 && m.sources[0] === 'CRM');
  } else if (filterValue === 'calendar') {
    filtered = filtered.filter(m => m.sources.length === 1 && m.sources[0] === 'Calendar');
  } else if (filterValue === 'conflicts') {
    filtered = filtered.filter(m => m.conflicts.length > 0);
  }
  
  renderMeetings(filtered);
}

function renderMeetings(meetings) {
  const container = document.getElementById('meetings-container');
  
  if (meetings.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-text">No meetings found</div>
      </div>
    `;
    return;
  }
  
  container.innerHTML = meetings.map(meeting => createMeetingCard(meeting)).join('');
}

function createMeetingCard(meeting) {
  const hasConflict = meeting.conflicts && meeting.conflicts.length > 0;
  const sourceClass = meeting.sources.length === 2 ? 'both' : 
                      meeting.sources[0] === 'CRM' ? 'crm-only' : 'calendar-only';
  
  let cardClass = `meeting-card ${sourceClass}`;
  if (hasConflict) cardClass += ' has-conflict';
  
  const conflictHtml = hasConflict ? createConflictSection(meeting.conflicts) : '';
  const notesHtml = meeting.notes || meeting.description 
    ? `<div class="notes-section">
        <div class="notes-title">📝 Notes & Description</div>
        <div>${escapeHtml(meeting.notes || meeting.description)}</div>
      </div>`
    : '';
  
  return `
    <div class="${cardClass}">
      <div class="meeting-header">
        <div class="meeting-title">${escapeHtml(meeting.subject)}</div>
        <div class="source-badges">
          ${meeting.sources.map(source => `
            <span class="source-badge ${source === 'CRM' ? 'crm' : 'calendar'} ${hasConflict ? 'conflict' : ''}">
              ${source}
            </span>
          `).join('')}
          ${hasConflict ? `<span class="source-badge conflict">⚠ Conflict</span>` : ''}
        </div>
      </div>
      
      <div class="meeting-meta">
        ${meeting.meeting_date ? `
          <div class="meta-item">
            <div class="meta-label">📅 Date</div>
            <div class="meta-value">${formatDate(meeting.meeting_date)}</div>
            ${meeting.meeting_time ? `<div class="source-indicator">Time: ${meeting.meeting_time}</div>` : ''}
          </div>
        ` : ''}
        
        ${meeting.client_name ? `
          <div class="meta-item">
            <div class="meta-label">👤 Client</div>
            <div class="meta-value">${escapeHtml(meeting.client_name)}</div>
            ${meeting.client_company ? `<div class="source-indicator">${escapeHtml(meeting.client_company)}</div>` : ''}
          </div>
        ` : ''}
        
        ${meeting.location ? `
          <div class="meta-item">
            <div class="meta-label">📍 Location</div>
            <div class="meta-value">${escapeHtml(meeting.location)}</div>
          </div>
        ` : ''}
        
        ${meeting.meeting_type ? `
          <div class="meta-item">
            <div class="meta-label">🎯 Type</div>
            <div class="meta-value">${escapeHtml(meeting.meeting_type)}</div>
          </div>
        ` : ''}
        
        ${meeting.relationship_owner ? `
          <div class="meta-item">
            <div class="meta-label">👔 Owner (CRM)</div>
            <div class="meta-value">${escapeHtml(meeting.relationship_owner)}</div>
          </div>
        ` : ''}
        
        ${meeting.organizer ? `
          <div class="meta-item">
            <div class="meta-label">📧 Organizer</div>
            <div class="meta-value">${escapeHtml(meeting.organizer)}</div>
          </div>
        ` : ''}
        
        ${meeting.status ? `
          <div class="meta-item">
            <div class="meta-label">✅ Status</div>
            <div class="meta-value">${escapeHtml(meeting.status)}</div>
          </div>
        ` : ''}
        
        ${meeting.attendees && meeting.attendees.length > 0 ? `
          <div class="meta-item">
            <div class="meta-label">👥 Attendees</div>
            <div class="meta-value" style="font-size: 0.9em;">
              ${meeting.attendees.map(a => escapeHtml(a)).join(', ')}
            </div>
          </div>
        ` : ''}
      </div>
      
      ${conflictHtml}
      ${notesHtml}
      
      <div style="margin-top: 15px; font-size: 0.85em; color: #999;">
        IDs: CRM ${meeting.crm_id || 'N/A'} | Calendar ${meeting.event_id || 'N/A'}
      </div>
    </div>
  `;
}

function createConflictSection(conflicts) {
  return `
    <div class="conflicts-section">
      <div class="conflicts-title">⚠️ Data Conflicts Detected</div>
      ${conflicts.map(conflict => `
        <div class="conflict-item">
          <div class="conflict-field">${formatFieldName(conflict.field)}</div>
          <div class="conflict-values">
            <div class="conflict-value">
              <div class="conflict-label">CRM</div>
              ${escapeHtml(conflict.crm_value || 'N/A')}
            </div>
            <div class="conflict-value">
              <div class="conflict-label">Calendar</div>
              ${escapeHtml(conflict.calendar_value || 'N/A')}
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { 
    weekday: 'short', 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
}

function formatFieldName(field) {
  return field.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
