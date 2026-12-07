const format = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});

// "7 December 2026"
export const formatDate = (date: Date) => format.format(date);
