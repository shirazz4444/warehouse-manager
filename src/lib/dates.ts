const DAY = 24 * 60 * 60 * 1000;

// today's date as YYYY-MM-DD (UTC)
export function today(): string {
    return new Date().toISOString().slice(0, 10);
}

// whole calendar days between two dates (e.g., between march 5 and march 7 is 2 days)
export function calendarDays(start: string | Date, end: string | Date): number {
    return Math.round((new Date(end).getTime() - new Date(start).getTime()) / DAY);
}

export function dateOf(value: Date): string {
    return value.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
    const d = new Date(`${date}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

export function eachDay(start: string, end: string): string[] {
    const days: string[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
    return days;
}

export function weekStart(date: string): string {
    const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    return addDays(date, -((day + 6) % 7));
}

export function monthStart(date: string): string {
    return `${date.slice(0, 7)}-01`;
}

export function nextMonthStart(date: string): string {
    const d = new Date(`${monthStart(date)}T00:00:00.000Z`);
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 10);
}

// the first and last moments of a YYYY-MM-DD date (UTC), for filtering timestamps by an inclusive date range
export const startOfDay = (date: string) => new Date(`${date}T00:00:00.000Z`);
export const endOfDay = (date: string) => new Date(`${date}T23:59:59.999Z`);