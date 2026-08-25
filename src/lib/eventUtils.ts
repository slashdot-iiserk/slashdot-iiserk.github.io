import type { EventData } from './events';

export const parseTimeRange = (dateStr: string, timeStr: string) => {
  if (!timeStr) return null;
  const timeMatch = timeStr.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*(IST)?/);
  if (!timeMatch) return null;
  const [_, start, end, tz] = timeMatch;

  const createDate = (d: string, t: string) => {
    // Ensure d is YYYY-MM-DD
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
};

export function getEventStatus(
  frontmatter: Pick<EventData['frontmatter'], 'date' | 'time' | 'schedule'>
): 'Live' | 'Upcoming' | 'Past' {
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
        hasUpcoming = true; // A future session exists
      }
    }

    if (hasUpcoming) {
      return 'Upcoming'; // Oscillate back to Upcoming between sessions
    }
    return 'Past'; // Only past when ALL sessions are exhausted
  }

  // Option A: Continuous range or single day
  const dates = frontmatter.date.split(' - ');
  const startDateStr = dates[0];
  const endDateStr = dates.length > 1 ? dates[1] : dates[0];

  const parsedStart = parseTimeRange(startDateStr, frontmatter.time);
  const parsedEnd = parseTimeRange(endDateStr, frontmatter.time);

  // If time parsing fails, fallback to date-only comparison (whole day)
  if (!parsedStart || !parsedEnd) {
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

export function isDayInEvent(targetDateStr: string, frontmatter: Pick<EventData['frontmatter'], 'date' | 'schedule'>) {
    const targetDate = new Date(targetDateStr);
    targetDate.setHours(0, 0, 0, 0);
    const target = targetDate.getTime();

    if (frontmatter.schedule && frontmatter.schedule.length > 0) {
        return frontmatter.schedule.some(s => {
             const sessionDate = new Date(s.date);
             sessionDate.setHours(0, 0, 0, 0);
             return target === sessionDate.getTime();
        });
    }

    const dates = frontmatter.date.split(' - ');
    const startDate = new Date(dates[0]);
    startDate.setHours(0, 0, 0, 0);
    
    const endDate = new Date(dates.length > 1 ? dates[1] : dates[0]);
    endDate.setHours(0, 0, 0, 0);
    
    return target >= startDate.getTime() && target <= endDate.getTime();
}

export function getResourceStyles(type: string, isDetail: boolean = false): string {
  const key = type.toLowerCase();
  
  if (key === 'youtube') {
    return isDetail
      ? 'bg-live/10 text-live border-live/20 hover:bg-live hover:text-white hover:border-live dark:text-live dark:hover:text-white'
      : 'bg-live/10 text-live dark:text-live/90 border-live/20 hover:bg-live/20 hover:border-live/40';
  }
  
  if (key === 'github') {
    return isDetail
      ? 'bg-foreground/5 text-foreground border-foreground/10 hover:bg-foreground hover:text-background hover:border-foreground dark:hover:text-black dark:hover:bg-white'
      : 'bg-foreground/5 text-foreground border-foreground/10 hover:bg-foreground/15 hover:border-foreground/30';
  }
  
  if (key === 'website') {
    return isDetail
      ? 'bg-[#0291B2]/10 text-[#0291B2] border-[#0291B2]/20 hover:bg-[#0291B2] hover:text-white hover:border-[#0291B2]'
      : 'bg-[#0291B2]/10 text-[#0291B2] border-[#0291B2]/20 hover:bg-[#0291B2]/20 hover:border-[#0291B2]/40';
  }

  // Documents, slides, guidelines
  if (['slides', 'docs', 'guidelines', 'juryguide', 'scoresheet'].includes(key)) {
    return isDetail
      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20 hover:bg-indigo-600 hover:text-white hover:border-indigo-600'
      : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20 hover:bg-indigo-500/20 hover:border-indigo-500/40';
  }

  // Submissions, links, drives
  if (['submissionform', 'drive'].includes(key)) {
    return isDetail
      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-600 hover:text-white hover:border-amber-600'
      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20 hover:border-amber-500/40';
  }

  // Default
  return isDetail
    ? 'bg-primary/5 text-primary border-primary/20 hover:bg-primary hover:text-white hover:border-primary'
    : 'bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 hover:border-primary/40';
}

export function stripMarkdown(md: string): string {
  if (!md) return "";
  return md
    // Remove HTML tags
    .replace(/<[^>]*>/g, '')
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code
    .replace(/`([^`]+)`/g, '$1')
    // Remove bold/italics
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
    // Remove links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove headers
    .replace(/^#+\s+/gm, '')
    // Remove blockquotes
    .replace(/^\s*>\s+/gm, '')
    // Remove hr lines
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    // Clean up multiple spaces and newlines
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderInlineMarkdown(md: string): string {
  if (!md) return "";
  
  // 1. Clean up block-level characters to make it flow as a paragraph
  let text = md
    // Remove headers
    .replace(/^#+\s+/gm, '')
    // Remove blockquote markers
    .replace(/^\s*>\s+/gm, '')
    // Remove list markers at the start of lines
    .replace(/^\s*[-*+]\s+/gm, '')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
    // Remove hr lines
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    // Clean up spacing
    .replace(/\s+/g, ' ')
    .trim();

  // Escape HTML to prevent injection
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 2. Parse inline formats
  // Parse bold **text** or __text__
  html = html.replace(/(\*\*|__)(.*?)\1/g, '<strong>$2</strong>');
  
  // Parse italics *text* or _text_
  html = html.replace(/(\*|_)(.*?)\1/g, '<em>$2</em>');
  
  // Parse inline code `text`
  html = html.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-foreground/10 font-mono text-[0.9em]">$1</code>');
  
  // Parse links [text](url) -> render as colored bold text (not actual anchors to avoid nesting <a> tags)
  html = html.replace(/\[([^\]]+)\]\([^)]+\)/g, '<strong class="text-primary">$1</strong>');

  return html;
}
