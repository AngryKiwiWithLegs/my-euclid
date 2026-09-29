/**
 * Database facade: the implementation is split by domain in the db/ directory (connection/review/questionBank/mockExam/adaptive/tutor/practice/assessment/ink).
 * This barrel is kept so the existing `from "./database.js"` import path stays unchanged.
 */
export * from "./db/connection.js";
export * from "./db/review.js";
export * from "./db/questionBank.js";
export * from "./db/mockExam.js";
export * from "./db/adaptive.js";
export * from "./db/tutor.js";
export * from "./db/practice.js";
export * from "./db/assessment.js";
export * from "./db/ink.js";
