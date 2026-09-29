/**
 * Demo task data: only for the browser preview and interface demos when the real question bank is empty.
 * Clearly labeled as demo data, never written to the local database or counted in any statistics.
 */

export interface DemoTask {
  id: string;
  source: string;
  number: string;
  title: string;
  text: string;
  tags: string[];
  difficulty: string;
  points: number;
  status: string;
}

export const demoTasks: DemoTask[] = [
  {
    id: "E-2025-07b",
    source: "Euclid 2025",
    number: "Question 7 (b)",
    title: "Invariants in recurrences",
    text: "Let a sequence be defined by a given recurrence. Prove that the required expression holds for all positive integers n.",
    tags: ["Sequences", "Recurrences", "Proof"],
    difficulty: "Medium-high",
    points: 4,
    status: "To answer",
  },
  {
    id: "POTM-26-04",
    source: "Problem of the Month",
    number: "April",
    title: "Counting and invariants",
    text: "In a construction satisfying the given constraints, find a quantity that stays invariant under the operations, and use it to complete the count.",
    tags: ["Counting", "Invariants"],
    difficulty: "High",
    points: 10,
    status: "In focused training",
  },
  {
    id: "E-2024-10",
    source: "Euclid 2024",
    number: "Question 10",
    title: "Existence of a geometric construction",
    text: "Under the given geometric conditions, prove that the required construction exists, and explain its key properties.",
    tags: ["Geometry", "Construction", "Hard"],
    difficulty: "Highest",
    points: 10,
    status: "To review",
  },
];
