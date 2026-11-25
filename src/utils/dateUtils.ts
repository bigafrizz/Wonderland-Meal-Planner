// Parse a "YYYY-MM-DD" string into a local Date object (avoiding UTC offset shift)
export const parseLocalDate = (dateStr: string): Date => {
  if (!dateStr) return new Date();
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }
  return new Date(dateStr);
};

// Format a Date object into a local "YYYY-MM-DD" string
export const formatLocalDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Format "YYYY-MM-DD" into a friendly date string (e.g. "Fri, Jul 31" or "July 31, 2026")
export const formatFriendlyDate = (
  dateStr: string, 
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = parseLocalDate(dateStr);
  const defaultOpts: Intl.DateTimeFormatOptions = { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  };
  return date.toLocaleDateString('en-US', options || defaultOpts);
};
