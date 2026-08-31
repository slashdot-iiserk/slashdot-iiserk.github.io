const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const eventsDir = path.join(__dirname, '../content/events');

if (!fs.existsSync(eventsDir)) {
  console.error("Events directory not found!");
  process.exit(1);
}

// Time parsing helper matching eventUtils.ts logic
function parseTimeRange(dateStr, timeStr) {
  if (!timeStr) return null;
  const timeMatch = timeStr.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*(IST)?/);
  if (!timeMatch) return null;
  const [_, start, end, tz] = timeMatch;

  const createDate = (d, t) => {
    const datePart = d.trim();
    const timePart = t.trim().padStart(5, '0');
    let isoStr = `${datePart}T${timePart}:00`;
    
    if (tz && tz.toUpperCase() === 'IST') isoStr += '+05:30';
    else isoStr += 'Z';
    return new Date(isoStr);
  };

  return {
    start: createDate(dateStr, start),
    end: createDate(dateStr, end)
  };
}

// Status calculator matching eventUtils.ts getEventStatus
function calculateEventStatus(frontmatter) {
  const now = new Date();

  // Option B: Custom Schedule
  if (frontmatter.schedule && frontmatter.schedule.length > 0) {
    let hasUpcoming = false;

    for (const session of frontmatter.schedule) {
      const dates = session.date.split(' - ');
      const startDateStr = dates[0];
      const endDateStr = dates.length > 1 ? dates[1] : dates[0];
      
      const parsedStart = parseTimeRange(startDateStr, session.time);
      const parsedEnd = parseTimeRange(endDateStr, session.time);
      
      if (!parsedStart || !parsedEnd) continue;

      if (now >= parsedStart.start && now <= parsedEnd.end) {
        return 'Live';
      }
      if (now < parsedStart.start) {
        hasUpcoming = true;
      }
    }

    if (hasUpcoming) {
      return 'Upcoming';
    }
    return 'Past';
  }

  // Option A: Continuous range or single day
  const dates = (frontmatter.date || '').split(' - ');
  const startDateStr = dates[0];
  const endDateStr = dates.length > 1 ? dates[1] : dates[0];

  const parsedStart = parseTimeRange(startDateStr, frontmatter.time);
  const parsedEnd = parseTimeRange(endDateStr, frontmatter.time);

  if (!parsedStart || !parsedEnd) {
    if (!startDateStr) return 'Past';
    const startOfDay = new Date(startDateStr);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(endDateStr);
    endOfDay.setHours(23, 59, 59, 999);

    if (now >= startOfDay && now <= endOfDay) return 'Live';
    if (now < startOfDay) return 'Upcoming';
    return 'Past';
  }

  if (now >= parsedStart.start && now <= parsedEnd.end) {
    return 'Live';
  }
  if (now < parsedStart.start) {
    return 'Upcoming';
  }
  return 'Past';
}

// Read and process all files
const files = fs.readdirSync(eventsDir).filter(f => f.endsWith('.md') || f.endsWith('.mdx'));
let updatedCount = 0;

files.forEach(file => {
  const filePath = path.join(eventsDir, file);
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  
  try {
    const { data: frontmatter, content } = matter(fileContent);
    const currentStatus = frontmatter.status;
    const computedStatus = calculateEventStatus(frontmatter);

    if (currentStatus !== computedStatus) {
      frontmatter.status = computedStatus;
      const newFileContent = matter.stringify(content, frontmatter);
      fs.writeFileSync(filePath, newFileContent, 'utf-8');
      console.log(`Updated status for ${file}: ${currentStatus || 'undefined'} -> ${computedStatus}`);
      updatedCount++;
    }
  } catch (err) {
    console.error(`Failed to process ${file}:`, err.message);
  }
});

if (updatedCount === 0) {
  console.log("All event statuses are up to date.");
} else {
  console.log(`Successfully updated ${updatedCount} event file(s).`);
}
