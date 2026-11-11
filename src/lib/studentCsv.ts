import { StudentRecord } from "../data/knowledge";

export interface ParsedStudentRow {
  rowNumber: number;
  fullName: string;
  department: string;
  semester: string;
  usn: string;
  emailId: string;
  status: "valid" | "error";
  errorReason?: string;
}

export interface CsvParseSummary {
  rows: ParsedStudentRow[];
  validRows: ParsedStudentRow[];
  errorRows: ParsedStudentRow[];
  detectedHeaders: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses CSV text respecting quoted fields and escaped quotes ("").
 */
function parseCsvLines(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== "")) {
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeaderName(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function mapHeaderIndices(headers: string[]): {
  isHeaderRow: boolean;
  idx: {
    fullName: number;
    department: number;
    semester: number;
    usn: number;
    emailId: number;
  };
} {
  const normalized = headers.map(normalizeHeaderName);

  const findCol = (aliases: string[]): number =>
    normalized.findIndex((h) => aliases.includes(h));

  const fullNameIdx = findCol(["fullname", "name", "studentname", "student"]);
  const deptIdx = findCol(["department", "dept", "branch", "course"]);
  const semIdx = findCol(["semester", "sem"]);
  const usnIdx = findCol(["usn", "rollno", "rollnumber", "regno", "register"]);
  const emailIdx = findCol(["emailid", "email", "mail", "googleemail", "collegeemail"]);

  const matchedCount = [fullNameIdx, deptIdx, semIdx, usnIdx, emailIdx].filter(
    (idx) => idx !== -1
  ).length;

  if (matchedCount >= 2) {
    return {
      isHeaderRow: true,
      idx: {
        fullName: fullNameIdx,
        department: deptIdx,
        semester: semIdx,
        usn: usnIdx,
        emailId: emailIdx,
      },
    };
  }

  // Fallback to exact positional schema: fullname,department,semester,usn,email_id
  return {
    isHeaderRow: false,
    idx: {
      fullName: 0,
      department: 1,
      semester: 2,
      usn: 3,
      emailId: 4,
    },
  };
}

/**
 * Parses and validates student CSV rows against expected schema and existing students.
 * Enforces unique non-empty email_id (one student = one email) and unique non-empty USN.
 */
export function parseStudentsCsv(
  csvText: string,
  existingStudents: StudentRecord[]
): CsvParseSummary {
  const matrix = parseCsvLines(csvText);
  if (matrix.length === 0) {
    return {
      rows: [],
      validRows: [],
      errorRows: [],
      detectedHeaders: false,
    };
  }

  const { isHeaderRow, idx } = mapHeaderIndices(matrix[0]);
  const dataRows = isHeaderRow ? matrix.slice(1) : matrix;

  const existingEmails = new Map<string, string>();
  const existingUsns = new Map<string, string>();

  for (const stu of existingStudents) {
    const email = stu.emailId?.trim().toLowerCase();
    if (email) {
      existingEmails.set(email, stu.fullName);
    }
    const usn = stu.usn?.trim().toUpperCase();
    if (usn) {
      existingUsns.set(usn, stu.fullName);
    }
  }

  const seenEmailsInCsv = new Set<string>();
  const seenUsnsInCsv = new Set<string>();

  const parsedRows: ParsedStudentRow[] = dataRows.map((cols, index) => {
    const rowNumber = isHeaderRow ? index + 2 : index + 1;
    const getCell = (colIndex: number) =>
      colIndex >= 0 && colIndex < cols.length ? cols[colIndex].trim() : "";

    const fullName = getCell(idx.fullName);
    const department = getCell(idx.department);
    const semester = getCell(idx.semester);
    const usn = getCell(idx.usn).toUpperCase();
    const emailId = getCell(idx.emailId).toLowerCase();

    if (!fullName) {
      return {
        rowNumber,
        fullName,
        department,
        semester,
        usn,
        emailId,
        status: "error",
        errorReason: "Missing fullname",
      };
    }

    if (!usn && !emailId) {
      return {
        rowNumber,
        fullName,
        department,
        semester,
        usn,
        emailId,
        status: "error",
        errorReason: "Provide at least USN or Email ID",
      };
    }

    if (emailId && !EMAIL_REGEX.test(emailId)) {
      return {
        rowNumber,
        fullName,
        department,
        semester,
        usn,
        emailId,
        status: "error",
        errorReason: `Invalid email format (${emailId})`,
      };
    }

    if (emailId) {
      const existingOwner = existingEmails.get(emailId);
      if (existingOwner) {
        return {
          rowNumber,
          fullName,
          department,
          semester,
          usn,
          emailId,
          status: "error",
          errorReason: `Email already linked to ${existingOwner} (1 student = 1 email)`,
        };
      }
      if (seenEmailsInCsv.has(emailId)) {
        return {
          rowNumber,
          fullName,
          department,
          semester,
          usn,
          emailId,
          status: "error",
          errorReason: `Duplicate email inside CSV (${emailId})`,
        };
      }
      seenEmailsInCsv.add(emailId);
    }

    if (usn) {
      const existingOwner = existingUsns.get(usn);
      if (existingOwner) {
        return {
          rowNumber,
          fullName,
          department,
          semester,
          usn,
          emailId,
          status: "error",
          errorReason: `USN already exists (${existingOwner})`,
        };
      }
      if (seenUsnsInCsv.has(usn)) {
        return {
          rowNumber,
          fullName,
          department,
          semester,
          usn,
          emailId,
          status: "error",
          errorReason: `Duplicate USN inside CSV (${usn})`,
        };
      }
      seenUsnsInCsv.add(usn);
    }

    return {
      rowNumber,
      fullName,
      department,
      semester,
      usn,
      emailId,
      status: "valid",
    };
  });

  return {
    rows: parsedRows,
    validRows: parsedRows.filter((r) => r.status === "valid"),
    errorRows: parsedRows.filter((r) => r.status === "error"),
    detectedHeaders: isHeaderRow,
  };
}

export const SAMPLE_STUDENTS_CSV = [
  "fullname,department, semester, usn,email_id",
  "Nived Shaji,Computer Science & Engineering,5th,1GC22CS001,",
  "Aditi Rao,Electronics & Communication Engineering,5th,1GC22EC014,",
  "Rohan Kumar,Computer Science & Engineering,7th,,rohan.cse@gcem.edu.in",
  "Sneha Patil,Aeronautical Engineering,3rd,1GC23AE022,sneha.ae@gcem.edu.in",
].join("\n");

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportStudentsToCsv(students: StudentRecord[]): string {
  const header = "fullname,department,semester,usn,email_id,status,mapped_at";
  const lines = students.map((s) =>
    [
      s.fullName,
      s.department,
      s.semester,
      s.usn,
      s.emailId,
      s.isMapped ? "Mapped" : "Pending Mapping",
      s.mappedAt || "",
    ]
      .map((cell) => escapeCsvCell(cell || ""))
      .join(",")
  );
  return [header, ...lines].join("\n");
}

