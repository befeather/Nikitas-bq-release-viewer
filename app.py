from flask import Flask, jsonify, render_template, request
import urllib.request
import xml.etree.ElementTree as ET
import re
import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache_data = None
cache_expiry = None
CACHE_DURATION_MINUTES = 15

def clean_html_to_text(html_content):
    """Remove HTML tags and clean whitespace for calendar descriptions."""
    if not html_content:
        return ""
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', html_content)
    # Decode HTML entities
    text = re.sub(r'&nbsp;', ' ', text)
    text = re.sub(r'&lt;', '<', text)
    text = re.sub(r'&gt;', '>', text)
    text = re.sub(r'&amp;', '&', text)
    text = re.sub(r'&quot;', '"', text)
    text = re.sub(r'&#39;', "'", text)
    # Clean multiple spaces/newlines
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_feed_data(xml_data):
    """Parse the Atom feed XML and split entries into structured individual updates."""
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    root = ET.fromstring(xml_data)
    
    updates = []
    entries = root.findall('atom:entry', ns)
    
    for entry in entries:
        entry_title = entry.find('atom:title', ns).text or ''
        entry_id = entry.find('atom:id', ns).text or ''
        updated = entry.find('atom:updated', ns).text or ''
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href', '') if link_elem is not None else ''
        
        # Format the ISO date (YYYY-MM-DD)
        iso_date = updated.split('T')[0] if 'T' in updated else updated
        
        content_elem = entry.find('atom:content', ns)
        if content_elem is None or not content_elem.text:
            continue
            
        content_html = content_elem.text
        
        # Parse individual sections within the entry
        # Standard format is <h3>Category</h3> followed by paragraphs/lists until the next <h3> or end of string
        pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL)
        matches = pattern.findall(content_html)
        
        if not matches:
            # Fallback if no <h3> tags are found
            text_content = clean_html_to_text(content_html)
            words = text_content.split(' ')
            short_title = ' '.join(words[:8]) + ('...' if len(words) > 8 else '')
            updates.append({
                'id': f"{entry_id}-0",
                'date': entry_title,
                'iso_date': iso_date,
                'category': 'Announcement',
                'title': short_title or "BigQuery Update",
                'content_html': content_html,
                'content_text': text_content,
                'link': link
            })
        else:
            for idx, (category, sub_content) in enumerate(matches):
                category = category.strip()
                sub_content = sub_content.strip()
                
                # Text-only content for calendar descriptions
                text_content = clean_html_to_text(sub_content)
                
                # Auto-generate a descriptive title from the first sentence
                sentence_match = re.split(r'(?<=[.!?])\s+|\n', text_content)
                first_sentence = sentence_match[0].strip() if sentence_match else ''
                
                # Format a good header title
                if not first_sentence:
                    first_sentence = text_content[:60] + '...' if len(text_content) > 60 else text_content
                elif len(first_sentence) > 85:
                    first_sentence = first_sentence[:82] + '...'
                
                # Clean title if it ends with unresolved chars
                if first_sentence.endswith('...'):
                    pass
                elif first_sentence and first_sentence[-1] not in ['.', '!', '?']:
                    first_sentence += '.'
                
                updates.append({
                    'id': f"{entry_id}-{idx}",
                    'date': entry_title,
                    'iso_date': iso_date,
                    'category': category,
                    'title': first_sentence or f"BigQuery {category} Update",
                    'content_html': sub_content,
                    'content_text': text_content,
                    'link': link
                })
                
    return updates

def fetch_feed():
    """Fetch the feed from the URL."""
    req = urllib.request.Request(
        FEED_URL, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesApp/1.0'}
    )
    with urllib.request.urlopen(req, timeout=15) as response:
        return response.read()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/feed', methods=['GET'])
def get_feed():
    global cache_data, cache_expiry
    
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = datetime.datetime.now()
    
    # Check if cache is still valid
    if not force_refresh and cache_data is not None and cache_expiry is not None and now < cache_expiry:
        logging.info("Serving feed from cache")
        return jsonify({
            'status': 'success',
            'source': 'cache',
            'last_fetched': (cache_expiry - datetime.timedelta(minutes=CACHE_DURATION_MINUTES)).isoformat(),
            'updates': cache_data
        })
        
    try:
        logging.info(f"Fetching feed from {FEED_URL}...")
        xml_data = fetch_feed()
        parsed_updates = parse_feed_data(xml_data)
        
        # Update cache
        cache_data = parsed_updates
        cache_expiry = now + datetime.timedelta(minutes=CACHE_DURATION_MINUTES)
        
        return jsonify({
            'status': 'success',
            'source': 'network',
            'last_fetched': now.isoformat(),
            'updates': parsed_updates
        })
    except Exception as e:
        logging.error(f"Error fetching/parsing feed: {str(e)}")
        
        # If cache exists, fall back to it rather than crashing
        if cache_data is not None:
            logging.warning("Fetch failed, serving expired cache as fallback")
            return jsonify({
                'status': 'success',
                'source': 'expired_cache_fallback',
                'error_msg': str(e),
                'last_fetched': (cache_expiry - datetime.timedelta(minutes=CACHE_DURATION_MINUTES)).isoformat(),
                'updates': cache_data
            })
            
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch release notes from Google Cloud.',
            'error_details': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
