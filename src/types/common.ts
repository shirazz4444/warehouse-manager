/**
 * defines shared data types for consistency and readability.
 */

export type ID = string;

// ISO 8601 format for date and time
export type ISODate = string;           // YYYY-MM-DD
export type ISODateTime = string;       // YYYY-MM-DDTHH:mm:ss.sssZ

export type Money = number; // in cents, to avoid floating point issues