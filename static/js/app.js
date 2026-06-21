// Global application state
let allUpdates = [];
let currentCategory = 'all';
let searchQuery = '';
let currentSort = 'newest';
let selectedUpdateForCalendar = null;

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const refreshIcon = document.getElementById('refresh-icon');
const feedStatus = document.getElementById('feed-status');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoryList = document.getElementById('category-list');
const updatesContainer = document.getElementById('updates-container');
const skeletonContainer = document.getElementById('skeleton-container');
const emptyState = document.getElementById('empty-state');
const resultsCount = document.getElementById('results-count');
const sectionTitle = document.getElementById('section-title');
const btnSort = document.getElementById('btn-sort');
const btnResetFilters = document.getElementById('btn-reset-filters');

// Stats elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const featureRatio = document.getElementById('feature-ratio');
const featureProgress = document.getElementById('feature-progress');
const metaSource = document.getElementById('meta-source');
const metaSyncTime = document.getElementById('meta-sync-time');

// Category badge count elements
const countAll = document.getElementById('count-all');
const countFeature = document.getElementById('count-feature');
const countAnnouncement = document.getElementById('count-announcement');
const countIssue = document.getElementById('count-issue');
const countChange = document.getElementById('count-change');
const countBreaking = document.getElementById('count-breaking');

// Modal Elements
const calendarModal = document.getElementById('calendar-modal');
const btnModalClose = document.getElementById('btn-modal-close');
const eventTitleInput = document.getElementById('event-title');
const eventDateInput = document.getElementById('event-date');
const eventDescInput = document.getElementById('event-description');
const btnExportGoogle = document.getElementById('btn-export-google');
const btnExportIcs = document.getElementById('btn-export-ics');

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    fetchUpdates(false);
    setupEventListeners();
});

// Event Listeners setup
function setupEventListeners() {
    // Refresh button
    btnRefresh.addEventListener('click', () => fetchUpdates(true));

    // Search input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
        applyFilters();
    });

    // Clear Search button
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
    });

    // Category filter clicks
    categoryList.addEventListener('click', (e) => {
        const filterBtn = e.target.closest('.filter-btn');
        if (!filterBtn) return;

        // Toggle active class
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        filterBtn.classList.add('active');

        currentCategory = filterBtn.dataset.category;
        applyFilters();
    });

    // Sort toggle click
    btnSort.addEventListener('click', () => {
        if (currentSort === 'newest') {
            currentSort = 'oldest';
            btnSort.textContent = 'Oldest';
        } else {
            currentSort = 'newest';
            btnSort.textContent = 'Newest';
        }
        applyFilters();
    });

    // Reset filters button
    btnResetFilters.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        currentCategory = 'all';
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === 'all');
        });
        applyFilters();
    });

    // Modal close handlers
    btnModalClose.addEventListener('click', closeModal);
    calendarModal.addEventListener('click', (e) => {
        if (e.target === calendarModal) closeModal();
    });

    // Calendar export handlers
    btnExportGoogle.addEventListener('click', exportToGoogleCalendar);
    btnExportIcs.addEventListener('click', downloadIcsFile);
}

// Fetch data from Flask API
async function fetchUpdates(forceRefresh = false) {
    showLoading(true);
    const url = `/api/feed${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === 'success') {
            allUpdates = data.updates;
            updateMetadata(data);
            updateStats();
            applyFilters();
            
            // Set sync status text
            const sourceText = data.source === 'cache' ? 'Cached' : 'Direct Sync';
            feedStatus.textContent = `Sync successful (${sourceText})`;
            feedStatus.className = 'status-text';
            document.querySelector('.status-dot').className = 'status-dot';
        } else {
            throw new Error(data.message || 'Error fetching feed data');
        }
    } catch (error) {
        console.error('Error fetching updates:', error);
        feedStatus.textContent = 'Sync failed. Local cache unavailable.';
        feedStatus.className = 'status-text text-issue';
        document.querySelector('.status-dot').className = 'status-dot error';
        
        // Show empty state if we have no data
        if (allUpdates.length === 0) {
            skeletonContainer.style.display = 'none';
            updatesContainer.style.display = 'none';
            emptyState.style.display = 'flex';
        }
    } finally {
        showLoading(false);
    }
}

// Show/Hide Loading animation state
function showLoading(isLoading) {
    if (isLoading) {
        btnRefresh.disabled = true;
        refreshIcon.classList.add('spin');
        skeletonContainer.style.display = 'flex';
        updatesContainer.style.display = 'none';
        emptyState.style.display = 'none';
        
        document.querySelector('.status-dot').className = 'status-dot loading';
        feedStatus.textContent = 'Fetching feed...';
    } else {
        btnRefresh.disabled = false;
        refreshIcon.classList.remove('spin');
        skeletonContainer.style.display = 'none';
    }
}

// Update System Metadata displays
function updateMetadata(data) {
    let sourceLabel = 'Official Feed';
    if (data.source === 'cache') {
        sourceLabel = 'Server Cache (15m)';
    } else if (data.source === 'expired_cache_fallback') {
        sourceLabel = 'Fallback Cache (Network Error)';
    }
    
    metaSource.textContent = sourceLabel;
    
    if (data.last_fetched) {
        const date = new Date(data.last_fetched);
        metaSyncTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } else {
        metaSyncTime.textContent = 'Never';
    }
}

// Compute statistics and filter count numbers
function updateStats() {
    const total = allUpdates.length;
    const features = allUpdates.filter(u => u.category === 'Feature').length;
    const announcements = allUpdates.filter(u => u.category === 'Announcement').length;
    const issues = allUpdates.filter(u => u.category === 'Issue').length;
    const changes = allUpdates.filter(u => u.category === 'Change').length;
    const breakings = allUpdates.filter(u => u.category === 'Breaking').length;

    // Set stats grid values
    statTotal.textContent = total;
    statFeatures.textContent = features;
    
    // Feature ratio
    const ratio = total > 0 ? Math.round((features / total) * 100) : 0;
    featureRatio.textContent = `${ratio}%`;
    featureProgress.style.width = `${ratio}%`;
    
    // Set count badges on filter list
    countAll.textContent = total;
    countFeature.textContent = features;
    countAnnouncement.textContent = announcements;
    countIssue.textContent = issues;
    countChange.textContent = changes;
    countBreaking.textContent = breakings;
}

// Filter and sort updates dynamically based on user selections
function applyFilters() {
    let filtered = [...allUpdates];
    
    // 1. Filter by category
    if (currentCategory !== 'all') {
        filtered = filtered.filter(u => u.category === currentCategory);
    }
    
    // 2. Filter by search query
    if (searchQuery) {
        filtered = filtered.filter(u => 
            u.title.toLowerCase().includes(searchQuery) || 
            u.content_text.toLowerCase().includes(searchQuery) ||
            u.category.toLowerCase().includes(searchQuery) ||
            u.date.toLowerCase().includes(searchQuery)
        );
    }
    
    // 3. Sort updates
    filtered.sort((a, b) => {
        const dateA = new Date(a.iso_date);
        const dateB = new Date(b.iso_date);
        return currentSort === 'newest' ? dateB - dateA : dateA - dateB;
    });
    
    // Update results meta labels
    resultsCount.textContent = `Showing ${filtered.length} of ${allUpdates.length} updates`;
    if (currentCategory !== 'all') {
        sectionTitle.textContent = `${currentCategory}s`;
    } else {
        sectionTitle.textContent = 'All Updates';
    }
    
    renderUpdates(filtered);
}

// Render filtered updates list
function renderUpdates(updates) {
    updatesContainer.innerHTML = '';
    
    if (updates.length === 0) {
        updatesContainer.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    updatesContainer.style.display = 'flex';
    
    updates.forEach(update => {
        const card = document.createElement('div');
        const categoryClass = getCategoryClass(update.category);
        card.className = `update-card ${categoryClass}`;
        
        // Build card inner HTML
        card.innerHTML = `
            <div class="card-header">
                <div class="card-badge-date">
                    <span class="badge">
                        ${getCategoryIcon(update.category)} ${update.category}
                    </span>
                    <span class="card-date">
                        <i class="fa-regular fa-calendar-days"></i> ${update.date}
                    </span>
                </div>
                <div class="card-actions">
                    <a href="${update.link}" target="_blank" class="btn-icon" title="View official release notes">
                        <i class="fa-solid fa-up-right-from-square"></i>
                    </a>
                </div>
            </div>
            
            <div class="card-body">
                <h3>${update.title}</h3>
                <div class="card-content-html">${update.content_html}</div>
            </div>
            
            <div class="card-footer">
                <button class="btn btn-outline btn-calendar" data-id="${update.id}">
                    <i class="fa-solid fa-calendar-check"></i> Add to Calendar
                </button>
            </div>
        `;
        
        updatesContainer.appendChild(card);
    });

    // Attach click listeners to calendar buttons
    document.querySelectorAll('.btn-calendar').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const updateId = e.target.closest('.btn-calendar').dataset.id;
            openCalendarModal(updateId);
        });
    });
}

// Help map category name to CSS class
function getCategoryClass(category) {
    const list = {
        'Feature': 'cat-feature',
        'Announcement': 'cat-announcement',
        'Issue': 'cat-issue',
        'Change': 'cat-change',
        'Breaking': 'cat-breaking'
    };
    return list[category] || 'cat-fallback';
}

// Help map category name to FontAwesome icon
function getCategoryIcon(category) {
    const list = {
        'Feature': '<i class="fa-solid fa-circle-star"></i>',
        'Announcement': '<i class="fa-solid fa-bullhorn"></i>',
        'Issue': '<i class="fa-solid fa-circle-exclamation"></i>',
        'Change': '<i class="fa-solid fa-circle-nodes"></i>',
        'Breaking': '<i class="fa-solid fa-triangle-exclamation"></i>'
    };
    return list[category] || '<i class="fa-solid fa-circle-info"></i>';
}

// Open and prepopulate Calendar Modal
function openCalendarModal(updateId) {
    const update = allUpdates.find(u => u.id === updateId);
    if (!update) return;
    
    selectedUpdateForCalendar = update;
    
    // Set fields
    eventTitleInput.value = `[BigQuery] ${update.category}: ${update.title.replace(/\.$/, '')}`;
    eventDateInput.value = update.iso_date;
    
    // Construct rich text description
    const rawLink = update.link;
    const descriptionText = `${update.content_text}\n\n---\nOfficial Release Note Link: ${rawLink}`;
    eventDescInput.value = descriptionText;
    
    // Show modal
    calendarModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock background scroll
}

// Close Calendar Modal
function closeModal() {
    calendarModal.style.display = 'none';
    document.body.style.overflow = 'auto'; // Unlock background scroll
    selectedUpdateForCalendar = null;
}

// Generate dates for Google Calendar URL in YYYYMMDD/YYYYMMDD format (all-day event)
function getGoogleCalendarDates(dateStr) {
    // Remove hyphens for start date
    const cleanStart = dateStr.replace(/-/g, '');
    
    // Add 1 day for end date (since all-day events in Google Calendar are start-inclusive, end-exclusive)
    const dateObj = new Date(dateStr + 'T00:00:00'); // Use T00:00:00 to avoid UTC timezone displacement
    dateObj.setDate(dateObj.getDate() + 1);
    
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const cleanEnd = `${year}${month}${day}`;
    
    return `${cleanStart}/${cleanEnd}`;
}

// Export event directly to Google Calendar (render URL)
function exportToGoogleCalendar() {
    const title = encodeURIComponent(eventTitleInput.value);
    const dateVal = eventDateInput.value;
    const details = encodeURIComponent(eventDescInput.value);
    
    if (!dateVal) {
        alert('Please specify a valid event date.');
        return;
    }
    
    const dates = getGoogleCalendarDates(dateVal);
    
    // Direct Google Calendar rendering template link
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=Google+Cloud+BigQuery`;
    
    window.open(url, '_blank');
    closeModal();
}

// Generate and Download standard iCalendar (.ics) file
function downloadIcsFile() {
    const title = eventTitleInput.value;
    const dateVal = eventDateInput.value;
    const details = eventDescInput.value;
    
    if (!dateVal) {
        alert('Please specify a valid event date.');
        return;
    }
    
    // Start date (inclusive)
    const cleanStart = dateVal.replace(/-/g, '');
    
    // End date (exclusive)
    const dateObj = new Date(dateVal + 'T00:00:00');
    dateObj.setDate(dateObj.getDate() + 1);
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const cleanEnd = `${year}${month}${day}`;
    
    // Escape standard ICS characters
    const escapeICS = (str) => {
        return str
            .replace(/\\/g, '\\\\')
            .replace(/;/g, '\\;')
            .replace(/,/g, '\\,')
            .replace(/\n/g, '\\n')
            .replace(/\r/g, '');
    };
    
    const icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Antigravity BigQuery Release Explorer//EN',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        `DTSTART;VALUE=DATE:${cleanStart}`,
        `DTEND;VALUE=DATE:${cleanEnd}`,
        `SUMMARY:${escapeICS(title)}`,
        `DESCRIPTION:${escapeICS(details)}`,
        'LOCATION:Google Cloud BigQuery',
        'TRANSP:TRANSPARENT', // Free time setting
        'END:VEVENT',
        'END:VCALENDAR'
    ].join('\r\n');
    
    // Trigger download
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    
    // Format filename from title
    const filename = title
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/__+/g, '_')
        .replace(/^_+|_+$/g, '') || 'bigquery_update';
        
    link.setAttribute('download', `${filename}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    closeModal();
}
