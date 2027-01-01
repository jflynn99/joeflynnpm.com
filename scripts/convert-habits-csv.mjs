#!/usr/bin/env node

/**
 * Converts habit tracking CSV data to yearly JSON files.
 *
 * Usage:
 *   node scripts/convert-habits-csv.mjs <input.csv>
 *
 * Output:
 *   public/data/habits-{year}.json (one file per year found in data)
 *
 * Expected CSV columns (others will be ignored):
 *   - Timestamp: Date in M/D/YYYY format
 *   - Sleep quality: 1-5 rating
 *   - Workout: Categorical (e.g., "Gym", "Run", "No")
 *   - Coffee count: Number
 *   - Meditation?: Yes/No
 *   - Bedtime reading?: Yes/No
 *   - Olive oil?: Yes/No
 *   - Shower: Categorical (e.g., "Cold", "Hot", "Both")
 *   - Alcohol: Yes/No (the form dropped this from 2027; without the column it comes from the count)
 *   - Phone time: Minutes
 *   - Alcohol Drink Count: Number (kept only on Alcohol = Yes days, as "Alcohol drinks")
 *
 * This is an allow-list. Columns left out (the day's ratings, "Anything off?", gratitude, notes,
 * and so on) are private and never reach the site.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Column name mappings (alternate names -> canonical names)
const COLUMN_ALIASES = {
  "Date": "Timestamp",
  "Timestamp": "Timestamp",
  "Sleep quality": "Sleep quality",
  "Sleep score": "Sleep quality",
  "Workout": "Workout",
  "Coffee count": "Coffee count",
  "Coffee": "Coffee count",
  "Meditation?": "Meditation?",
  "Medditation": "Meditation?",
  "Bedtime reading?": "Bedtime reading?",
  "Bedtime reading": "Bedtime reading?",
  "Olive oil?": "Olive oil?",
  "Olive Oil": "Olive oil?",
  "Shower": "Shower",
  "Alcohol": "Alcohol",
  "Phone time": "Phone time",
  "Alcohol Drink Count": "Alcohol drinks",
};

// Columns to keep (canonical names)
const COLUMNS_TO_KEEP = [
  "Timestamp",
  "Sleep quality",
  "Workout",
  "Coffee count",
  "Meditation?",
  "Bedtime reading?",
  "Olive oil?",
  "Shower",
  "Alcohol",
  "Phone time",
  "Alcohol drinks",
];

function parseCSV(content) {
  let lines = content.trim().split("\n");
  // Skip leading empty or all-comma rows (Google Sheets export artifact)
  while (lines.length > 0 && lines[0].replace(/[,\s]/g, "") === "") {
    lines = lines.slice(1);
  }
  if (lines.length < 2) return { headers: [], rows: [] };

  // Parse header with quote handling
  const parseRow = (line) => {
    const values = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    return values;
  };

  const headers = parseRow(lines[0]);
  const rows = lines.slice(1).map(parseRow);

  return { headers, rows };
}

function convertToJSON(csvContent) {
  const { headers, rows } = parseCSV(csvContent);

  // Find indices for columns, using aliases to map to canonical names
  const columnIndices = {};
  headers.forEach((header, idx) => {
    // Trim whitespace from header and check aliases
    const trimmedHeader = header.trim();
    const canonicalName = COLUMN_ALIASES[trimmedHeader];
    if (canonicalName && COLUMNS_TO_KEEP.includes(canonicalName)) {
      columnIndices[canonicalName] = idx;
    }
  });

  if (!("Timestamp" in columnIndices)) {
    throw new Error("CSV must have a 'Timestamp' or 'Date' column");
  }

  // Group data by year
  const dataByYear = {};

  rows.forEach((row) => {
    const timestamp = row[columnIndices["Timestamp"]];
    if (!timestamp) return;

    // Parse M/D/YYYY or M/D/YY format
    const datePart = timestamp.split(" ")[0];
    const [month, day, yearRaw] = datePart.split("/").map(Number);
    if (!month || !day || !yearRaw) return;

    // Handle 2-digit years (e.g., 24 -> 2024)
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;

    const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (!dataByYear[year]) {
      dataByYear[year] = {};
    }

    const dayData = {};
    Object.entries(columnIndices).forEach(([colName, idx]) => {
      if (colName !== "Timestamp" && row[idx]) {
        dayData[colName] = row[idx];
      }
    });

    // From 2027 the form asks only for a count, so the count says whether it was a drinking day.
    if (!("Alcohol" in columnIndices) && dayData["Alcohol drinks"] !== undefined) {
      dayData["Alcohol"] = parseFloat(dayData["Alcohol drinks"]) > 0 ? "Yes" : "No";
    }

    // Drink counts are only meaningful on drinking days (stray values on "No" days are mis-taps,
    // and before 2026 this column held a time)
    const drinks = parseFloat(dayData["Alcohol drinks"]);
    if (dayData["Alcohol"] !== "Yes" || !(drinks > 0)) {
      delete dayData["Alcohol drinks"];
    }

    dataByYear[year][dateKey] = dayData;
  });

  return dataByYear;
}

function main() {
  const args = process.argv.slice(2);

  const force = args.includes("--force");
  const positional = args.filter((a) => !a.startsWith("--"));

  if (positional.length === 0) {
    console.log("Usage: node scripts/convert-habits-csv.mjs <input.csv> [--force]");
    console.log("");
    console.log("Converts habit tracking CSV to yearly JSON files.");
    console.log("Output: public/data/habits-{year}.json");
    console.log("");
    console.log("By default, refuses to overwrite an existing year file.");
    console.log("Pass --force to overwrite (use with care — historical files were hand-cleaned).");
    process.exit(1);
  }

  const inputPath = positional[0];

  try {
    const csvContent = readFileSync(inputPath, "utf-8");
    const dataByYear = convertToJSON(csvContent);

    // Ensure output directory exists
    const outputDir = join(__dirname, "..", "public", "data");
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }

    // Write each year's data to a separate file
    const years = Object.keys(dataByYear).sort();
    const written = [];
    const skipped = [];
    years.forEach((year) => {
      const outputPath = join(outputDir, `habits-${year}.json`);
      const daysCount = Object.keys(dataByYear[year]).length;
      if (existsSync(outputPath) && !force) {
        console.log(`⊘ Skipped ${outputPath} (exists; pass --force to overwrite)`);
        skipped.push(year);
        return;
      }
      writeFileSync(outputPath, JSON.stringify(dataByYear[year], null, 2));
      console.log(`✓ Written ${outputPath} (${daysCount} days)`);
      written.push(year);
    });

    console.log("");
    if (written.length) {
      console.log(`Wrote ${written.length} file(s) for years: ${written.join(", ")}`);
    }
    if (skipped.length) {
      console.log(`Skipped ${skipped.length} existing file(s): ${skipped.join(", ")}. Re-run with --force to overwrite.`);
    }
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

main();
