const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const eventsDir = path.join(__dirname, '../content/events');
const publicDir = path.join(__dirname, '../public');

if (!fs.existsSync(eventsDir)) {
  console.error("Events directory not found!");
  process.exit(1);
}

const files = fs.readdirSync(eventsDir).filter(f => f.endsWith('.md') || f.endsWith('.mdx'));

let errors = [];
let warnings = [];

// Helper to check if a local file exists
function checkLocalFile(filePath) {
  // strip base path if next.js config has basePath
  let cleanPath = filePath.replace(/^\/slashdot-website-2026/, '');
  if (cleanPath.startsWith('/')) {
    const fullPath = path.join(publicDir, cleanPath);
    if (!fs.existsSync(fullPath)) {
      return false;
    }
  }
  return true;
}

// Regex definitions
const dateRegex = /^\d{4}-\d{2}-\d{2}( - \d{4}-\d{2}-\d{2})?$/;
const timeRegex = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*(IST)?$/;

files.forEach(file => {
  const filePath = path.join(eventsDir, file);
  const content = fs.readFileSync(filePath, 'utf-8');
  let data;
  try {
    const parsed = matter(content);
    data = parsed.data;
    
    // Validate required fields
    if (!data.title) {
      errors.push({ file, msg: "Missing 'title'" });
    }
    if (!data.date) {
      errors.push({ file, msg: "Missing 'date'" });
    } else if (!dateRegex.test(data.date)) {
      errors.push({ file, msg: `Invalid 'date' format: "${data.date}". Expected YYYY-MM-DD or YYYY-MM-DD - YYYY-MM-DD` });
    }
    if (!data.time) {
      errors.push({ file, msg: "Missing 'time'" });
    } else if (!timeRegex.test(data.time)) {
      warnings.push({ file, msg: `Unusual 'time' format: "${data.time}". Standard is "HH:MM - HH:MM IST"` });
    }
    if (!data.category) {
      errors.push({ file, msg: "Missing 'category'" });
    } else if (!['Workshop', 'Seminar', 'Hackathon', 'Event', 'Competition', 'Student Talk', 'Student Talks', 'Discussion Session'].includes(data.category)) {
      errors.push({ file, msg: `Invalid 'category': "${data.category}". Must be Workshop, Seminar, Hackathon, Event, Competition, Student Talk, Student Talks, or Discussion Session` });
    }
    if (data.status && !['Live', 'Upcoming', 'Past'].includes(data.status)) {
      errors.push({ file, msg: `Invalid 'status': "${data.status}". Must be Live, Upcoming, or Past` });
    }

    // Validate coverImage
    if (data.coverImage) {
      if (typeof data.coverImage !== 'string') {
        errors.push({ file, msg: `'coverImage' must be a string` });
      } else {
        if (data.coverImage.startsWith('/')) {
          if (!checkLocalFile(data.coverImage)) {
            errors.push({ file, msg: `Cover image path "${data.coverImage}" does not exist in public directory` });
          }
        }
      }
    }

    // Validate gallery
    if (data.gallery) {
      if (!Array.isArray(data.gallery)) {
        errors.push({ file, msg: `'gallery' must be an array of strings` });
      } else {
        data.gallery.forEach(img => {
          if (img.startsWith('/')) {
            if (!checkLocalFile(img)) {
              errors.push({ file, msg: `Gallery image path "${img}" does not exist in public directory` });
            }
          }
        });
      }
    }

    // Validate schedule
    if (data.schedule) {
      if (!Array.isArray(data.schedule)) {
        errors.push({ file, msg: `'schedule' must be an array` });
      } else {
        data.schedule.forEach((session, idx) => {
          if (!session.date) {
            errors.push({ file, msg: `Schedule session at index ${idx} is missing 'date'` });
          } else if (!dateRegex.test(session.date)) {
            errors.push({ file, msg: `Schedule session date at index ${idx} has invalid format: "${session.date}"` });
          }
          if (!session.time) {
            errors.push({ file, msg: `Schedule session at index ${idx} is missing 'time'` });
          } else if (!timeRegex.test(session.time)) {
            warnings.push({ file, msg: `Schedule session time at index ${idx} has unusual format: "${session.time}"` });
          }
        });
      }
    }

    // Validate resources
    if (data.resources) {
      if (typeof data.resources !== 'object' || Array.isArray(data.resources)) {
        errors.push({ file, msg: `'resources' must be an object` });
      } else {
        const allowedKeys = ['youtube', 'github', 'slides', 'docs', 'website', 'submissionForm', 'guidelines', 'juryGuide', 'scoreSheet', 'drive'];
        Object.keys(data.resources).forEach(key => {
          if (!allowedKeys.includes(key)) {
            warnings.push({ file, msg: `Unknown resource key: "${key}"` });
          }
          const val = data.resources[key];
          if (typeof val !== 'string') {
            errors.push({ file, msg: `Resource "${key}" must be a string (URL or path)` });
          } else if (val.startsWith('/')) {
            if (!checkLocalFile(val)) {
              errors.push({ file, msg: `Resource "${key}" local path "${val}" does not exist in public directory` });
            }
          }
        });
      }
    }

    // Validate markdown body links and images
    const linkRegex = /\[([^\]]*?)\]\(([^)]+?)\)/g;
    const imgRegex = /!\[([^\]]*?)\]\(([^)]+?)\)/g;
    let match;

    // Check images first
    while ((match = imgRegex.exec(parsed.content)) !== null) {
      const imgPath = match[2];
      if (imgPath.startsWith('/')) {
        if (!checkLocalFile(imgPath)) {
          errors.push({ file, msg: `Body image path "${imgPath}" does not exist in public directory` });
        }
      }
    }

    // Check links
    while ((match = linkRegex.exec(parsed.content)) !== null) {
      const linkUrl = match[2];
      // Skip absolute URLs, mailto, etc.
      if (!linkUrl.startsWith('http://') && !linkUrl.startsWith('https://') && !linkUrl.startsWith('mailto:') && !linkUrl.startsWith('#')) {
        if (linkUrl.startsWith('/')) {
          if (!checkLocalFile(linkUrl)) {
            // Wait, does it point to another page? E.g., /events/slug or /blog/slug
            const routes = ['/events', '/blog', '/projects', '/team', '/fun-zone', '/'];
            const matchedRoute = routes.some(r => linkUrl === r || linkUrl.startsWith(r + '/'));
            if (!matchedRoute) {
              errors.push({ file, msg: `Relative link "${linkUrl}" does not exist as a public asset or known route` });
            }
          }
        } else {
          // Relative link, like `./some-file` or `some-file`
          // Let's resolve relative to content/events
          const resolvedPath = path.resolve(eventsDir, linkUrl);
          if (!fs.existsSync(resolvedPath)) {
            errors.push({ file, msg: `Relative link "${linkUrl}" does not resolve to an existing file` });
          }
        }
      }
    }

  } catch (e) {
    errors.push({ file, msg: `YAML frontmatter parsing failed: ${e.message}` });
  }
});

console.log(JSON.stringify({ errors, warnings }, null, 2));
process.exit(errors.length > 0 ? 1 : 0);
