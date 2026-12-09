/**
 * serves as a sort of index for removing ambiguity and improving readability for some data fields and types
 * for example, ISODate and ISODateTime are both strings, but they have different formats and meanings, so we define them as separate types to avoid confusion
 * of course, single-line comments could do the same thing, but i would rather not have to comment "the money value is in cents" or "ISO 8601 date-time" for every single relevant field
 * does not actually provide any real benefit at runtime
 */

export type ID = string;

// ISO 8601 format for date and time
export type ISODate = string;           // YYYY-MM-DD
export type ISODateTime = string;       // YYYY-MM-DDTHH:mm:ss.sssZ

export type Money = number; // in cents, to avoid floating point issues
export type Rate = number;  // a percentage expressed as a decimal, e.g. 0.07 = 7% rate