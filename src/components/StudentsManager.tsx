"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { StudentRecord } from "../data/knowledge";
import {
  parseStudentsCsv,
  SAMPLE_STUDENTS_CSV,
  exportStudentsToCsv,
  CsvParseSummary,
} from "../lib/studentCsv";
import {
  bulkImportStudentsToFirestore,
  addSingleStudentToFirestore,
  resetStudentMappingInFirestore,
  deleteStudentFromFirestore,
} from "../lib/firestore";
import {
  Upload,
  FileSpreadsheet,
  Download,
  UserPlus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  RotateCcw,
  ExternalLink,
  Copy,
  X,
  Users,
  Check,
} from "lucide-react";

interface StudentsManagerProps {
  students: StudentRecord[];
  loading: boolean;
  onShowToast: (msg: string) => void;
}

export const StudentsManager: React.FC<StudentsManagerProps> = ({
  students,
  loading,
  onShowToast,
}) => {
  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [selectedSem, setSelectedSem] = useState("All");
  const [selectedMapStatus, setSelectedMapStatus] = useState<
    "All" | "Mapped" | "Pending"
  >("All");

  // CSV Modal State
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvRawText, setCsvRawText] = useState("");
  const [csvFileName, setCsvFileName] = useState("");
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [copiedMapperLink, setCopiedMapperLink] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Add Single Student Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [singleForm, setSingleForm] = useState({
    fullName: "",
    department: "",
    semester: "",
    usn: "",
    emailId: "",
  });
  const [singleError, setSingleError] = useState("");
  const [isAddingSingle, setIsAddingSingle] = useState(false);

  const availableDepartments = useMemo(() => {
    return Array.from(
      new Set(
        students
          .map((s) => s.department?.trim())
          .filter((v): v is string => Boolean(v))
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const availableSemesters = useMemo(() => {
    return Array.from(
      new Set(
        students
          .map((s) => s.semester?.trim())
          .filter((v): v is string => Boolean(v))
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const mappedCount = students.filter((s) => s.isMapped).length;
  const pendingCount = students.length - mappedCount;

  const filteredStudents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !term ||
        s.fullName.toLowerCase().includes(term) ||
        s.usn.toLowerCase().includes(term) ||
        s.emailId.toLowerCase().includes(term) ||
        s.department.toLowerCase().includes(term);

      const matchesDept =
        selectedDept === "All" || (s.department?.trim() || "") === selectedDept;
      const matchesSem =
        selectedSem === "All" || (s.semester?.trim() || "") === selectedSem;
      const matchesStatus =
        selectedMapStatus === "All" ||
        (selectedMapStatus === "Mapped" ? s.isMapped : !s.isMapped);

      return matchesSearch && matchesDept && matchesSem && matchesStatus;
    });
  }, [students, searchQuery, selectedDept, selectedSem, selectedMapStatus]);

  const csvSummary: CsvParseSummary | null = useMemo(() => {
    if (!csvRawText.trim()) return null;
    return parseStudentsCsv(csvRawText, students);
  }, [csvRawText, students]);

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvRawText(String(ev.target?.result || ""));
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_STUDENTS_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-onboarding-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportStudentsCsv = () => {
    const csv = exportStudentsToCsv(students);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dear-trainer-students-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(`Exported ${students.length} student records as CSV.`);
  };

  const handleCopyMapperLink = async () => {
    const mapperUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/mapper`
        : "/mapper";
    try {
      await navigator.clipboard.writeText(mapperUrl);
      setCopiedMapperLink(true);
      onShowToast("Copied /mapper student link to clipboard!");
      setTimeout(() => setCopiedMapperLink(false), 2000);
    } catch {
      onShowToast(`Share link: ${mapperUrl}`);
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!csvSummary || csvSummary.validRows.length === 0 || isImportingCsv) {
      return;
    }
    setIsImportingCsv(true);
    try {
      const result = await bulkImportStudentsToFirestore(
        csvSummary.validRows.map((r) => ({
          fullName: r.fullName,
          department: r.department,
          semester: r.semester,
          usn: r.usn,
          emailId: r.emailId,
        }))
      );
      onShowToast(
        result.skippedCount > 0
          ? `Onboarded ${result.importedCount} students (${result.skippedCount} duplicate rows skipped).`
          : `Successfully onboarded ${result.importedCount} students!`
      );
      setShowCsvModal(false);
      setCsvRawText("");
      setCsvFileName("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      alert("Failed to import students: " + (err as Error).message);
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleError("");
    setIsAddingSingle(true);
    try {
      await addSingleStudentToFirestore(singleForm);
      onShowToast(`Added student ${singleForm.fullName.trim()}!`);
      setSingleForm({
        fullName: "",
        department: "",
        semester: "",
        usn: "",
        emailId: "",
      });
      setShowAddModal(false);
    } catch (err) {
      setSingleError((err as Error).message || "Failed to add student.");
    } finally {
      setIsAddingSingle(false);
    }
  };

  const handleResetMapping = async (student: StudentRecord) => {
    if (
      !confirm(
        `Reset Google mapping for ${student.fullName} (${student.emailId})? They will be able to link another Google account on /mapper.`
      )
    ) {
      return;
    }
    try {
      await resetStudentMappingInFirestore(student.id);
      onShowToast(`Cleared mapping for ${student.fullName}.`);
    } catch (err) {
      alert("Could not reset mapping: " + (err as Error).message);
    }
  };

  const handleDeleteStudent = async (student: StudentRecord) => {
    if (
      !confirm(
        `Delete ${student.fullName}${student.usn ? ` (${student.usn})` : ""} permanently from the student directory?`
      )
    ) {
      return;
    }
    try {
      await deleteStudentFromFirestore(student.id);
      onShowToast(`Deleted student ${student.fullName}.`);
    } catch (err) {
      alert("Could not delete student: " + (err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Action Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-base sm:text-lg font-black text-brand-ink flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-primary" />
            <span>Student Roster &amp; Google Mapping Status</span>
          </h3>
          <p className="text-xs text-brand-muted">
            Upload CSV (<code className="text-[11px] bg-brand-surfaceSoft px-1.5 py-0.5 rounded">fullname,department, semester, usn,email_id</code>), inspect live mapping updates, or share{" "}
            <Link href="/mapper" className="text-brand-primary font-bold underline">
              /mapper
            </Link>{" "}
            with students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="px-3.5 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Upload className="w-3.5 h-3.5 text-brand-accent" />
            <span>Onboard CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSingleError("");
              setShowAddModal(true);
            }}
            className="px-3 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition-all"
          >
            <UserPlus className="w-3.5 h-3.5 text-brand-primary" />
            <span>Add Student</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMapperLink}
            className="px-3 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition-all"
            title="Copy /mapper link to share with students"
          >
            {copiedMapperLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-brand-muted" />
            )}
            <span>{copiedMapperLink ? "Copied /mapper" : "Copy Mapper Link"}</span>
          </button>

          <Link
            href="/mapper"
            className="px-3 py-2 rounded-xl border border-brand-line bg-brand-secondary/50 hover:bg-brand-secondary text-brand-primary font-bold text-xs inline-flex items-center gap-1.5 transition-all"
          >
            <span>Open /mapper</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={handleExportStudentsCsv}
            disabled={students.length === 0}
            className="px-3 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5 text-brand-muted" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] font-bold text-brand-muted uppercase tracking-wider mb-1">
            Total Onboarded
          </div>
          <div className="text-2xl sm:text-3xl font-black text-brand-ink">
            {students.length}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Mapped (Has Email)</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">
            {mappedCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Pending Mapping</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600">
            {pendingCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] font-bold text-brand-muted uppercase tracking-wider mb-1">
            Departments
          </div>
          <div className="text-2xl sm:text-3xl font-black text-brand-primary">
            {availableDepartments.length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-brand-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
        <div className="relative sm:col-span-2 lg:col-span-5">
          <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by full name, USN, email ID, or department..."
            className="w-full pl-10 pr-4 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-sm focus:border-brand-primary outline-none"
          />
        </div>

        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          aria-label="Filter students by department"
          className="w-full min-w-0 lg:col-span-3 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Departments</option>
          {availableDepartments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={selectedSem}
          onChange={(e) => setSelectedSem(e.target.value)}
          aria-label="Filter students by semester"
          className="w-full min-w-0 lg:col-span-2 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Semesters</option>
          {availableSemesters.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={selectedMapStatus}
          onChange={(e) =>
            setSelectedMapStatus(e.target.value as "All" | "Mapped" | "Pending")
          }
          aria-label="Filter students by mapping status"
          className="w-full min-w-0 lg:col-span-2 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Mapped">Mapped ({mappedCount})</option>
          <option value="Pending">Pending ({pendingCount})</option>
        </select>
      </div>

      {/* Directory Content */}
      {loading ? (
        <div className="bg-white p-12 rounded-3xl border border-brand-line text-center text-sm text-brand-muted">
          Loading student roster...
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white p-10 sm:p-14 rounded-3xl border border-brand-line text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-secondary text-brand-primary flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h4 className="text-base sm:text-lg font-black text-brand-ink">
            {students.length === 0
              ? "No Students Added Yet"
              : "No Students Match Current Filters"}
          </h4>
          <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto">
            {students.length === 0
              ? "Click 'Onboard CSV' to upload your class list in bulk (with empty email_id for Google mapping on /mapper), or add students manually."
              : "Try clearing your search term or changing department/status filters."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white rounded-2xl border border-brand-line shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-brand-surfaceSoft/80 border-b border-brand-line text-[11px] font-black uppercase tracking-wider text-brand-muted">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">USN</th>
                    <th className="py-3 px-4">Department &amp; Sem</th>
                    <th className="py-3 px-4">Email ID</th>
                    <th className="py-3 px-4">Mapping Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-line/70">
                  {filteredStudents.map((stu) => (
                    <tr
                      key={stu.id}
                      className="hover:bg-brand-background/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {stu.googlePhotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={stu.googlePhotoUrl}
                              alt={stu.fullName}
                              className="w-7 h-7 rounded-full border border-brand-line object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-brand-secondary text-brand-primary font-black text-[10px] flex items-center justify-center flex-shrink-0">
                              {stu.fullName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-extrabold text-brand-ink">
                              {stu.fullName}
                            </div>
                            {stu.googleDisplayName &&
                              stu.googleDisplayName.toLowerCase() !==
                                stu.fullName.toLowerCase() && (
                                <div className="text-[10px] text-brand-muted">
                                  Google: {stu.googleDisplayName}
                                </div>
                              )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-brand-ink">
                        {stu.usn || (
                          <span className="text-brand-muted font-sans font-normal italic">
                            Not provided
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-brand-ink">
                          {stu.department || "—"}
                        </div>
                        {stu.semester && (
                          <div className="text-[11px] text-brand-muted">
                            {stu.semester} Semester
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {stu.emailId ? (
                          <span className="font-bold text-brand-primary break-all">
                            {stu.emailId}
                          </span>
                        ) : (
                          <span className="text-amber-700 italic font-medium">
                            Awaiting Google sign-in
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {stu.isMapped ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>
                                Mapped
                                {stu.mappingSource === "google-mapper"
                                  ? " · Google"
                                  : stu.mappingSource === "csv"
                                    ? " · CSV"
                                    : ""}
                              </span>
                            </span>
                            {stu.mappedAt && (
                              <div className="text-[10px] text-brand-muted pl-1">
                                {new Date(stu.mappedAt).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {stu.isMapped && (
                            <button
                              type="button"
                              onClick={() => handleResetMapping(stu)}
                              className="p-1.5 rounded-lg text-brand-muted hover:text-amber-700 hover:bg-amber-50 transition-colors"
                              title="Reset student's Google email mapping"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(stu)}
                            className="p-1.5 rounded-lg text-brand-muted hover:text-brand-danger hover:bg-red-50 transition-colors"
                            title="Delete student record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredStudents.map((stu) => (
              <div
                key={stu.id}
                className="bg-white p-4 rounded-2xl border border-brand-line shadow-sm space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-brand-ink text-sm">
                      {stu.fullName}
                    </div>
                    <div className="text-brand-muted mt-0.5">
                      {stu.usn ? (
                        <span className="font-mono font-bold text-brand-ink mr-1.5">
                          {stu.usn}
                        </span>
                      ) : null}
                      <span>
                        {stu.department || "No Dept"}
                        {stu.semester ? ` · ${stu.semester} Sem` : ""}
                      </span>
                    </div>
                  </div>
                  {stu.isMapped ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 flex-shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Mapped</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200 flex-shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>Pending</span>
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-brand-line/60 flex items-center justify-between gap-2">
                  <div className="min-w-0 truncate">
                    {stu.emailId ? (
                      <span className="font-bold text-brand-primary">
                        {stu.emailId}
                      </span>
                    ) : (
                      <span className="italic text-amber-700">
                        Not mapped yet
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {stu.isMapped && (
                      <button
                        type="button"
                        onClick={() => handleResetMapping(stu)}
                        className="px-2 py-1 rounded-lg border border-brand-line text-[11px] font-bold text-brand-muted hover:text-amber-700"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteStudent(stu)}
                      className="p-1.5 rounded-lg border border-brand-line text-brand-muted hover:text-brand-danger"
                      aria-label={`Delete ${stu.fullName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* CSV Onboarding Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl border border-brand-line relative max-h-[92dvh] overflow-y-auto space-y-5">
            <button
              type="button"
              onClick={() => setShowCsvModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
              aria-label="Close CSV onboarding modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8 space-y-1.5">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-brand-primary" />
                <h3 className="text-lg sm:text-xl font-black text-brand-ink">
                  Onboard Students via CSV
                </h3>
              </div>
              <p className="text-xs text-brand-muted leading-relaxed">
                Expected CSV header order:{" "}
                <code className="px-1.5 py-0.5 rounded bg-brand-surfaceSoft font-bold text-brand-ink">
                  fullname,department, semester, usn,email_id
                </code>
                . Students may have only <strong>USN</strong> (with{" "}
                <code>email_id</code> left empty to map via Google on{" "}
                <code>/mapper</code>), only <strong>Email ID</strong>, or both.
                Duplicate emails are blocked strictly (1 student = 1 email).
              </p>
            </div>

            {/* File Upload + Template Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-brand-surfaceSoft border border-dashed border-brand-primary/35">
              <div className="space-y-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileChange}
                  className="block w-full text-xs text-brand-ink file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-brand-primary file:text-white hover:file:bg-brand-primary/90 cursor-pointer"
                />
                {csvFileName && (
                  <p className="text-[11px] text-brand-muted">
                    Loaded: <strong>{csvFileName}</strong>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="px-3.5 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-secondary/40 text-brand-primary font-bold text-xs inline-flex items-center gap-1.5 flex-shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Sample CSV</span>
              </button>
            </div>

            {/* Optional Paste Area */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-brand-muted uppercase tracking-wider block">
                CSV Content Preview / Paste Rows Directly
              </label>
              <textarea
                rows={4}
                value={csvRawText}
                onChange={(e) => setCsvRawText(e.target.value)}
                placeholder={SAMPLE_STUDENTS_CSV}
                className="w-full p-3 rounded-xl border border-brand-line bg-brand-background/30 focus:bg-white focus:border-brand-primary outline-none font-mono text-xs"
              />
            </div>

            {/* Live Parsed Validation Table */}
            {csvSummary && csvSummary.rows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-brand-surfaceSoft border border-brand-line font-bold text-brand-ink">
                    Parsed: {csvSummary.rows.length} rows
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-200 font-black text-emerald-800">
                    Ready to Import: {csvSummary.validRows.length}
                  </span>
                  {csvSummary.errorRows.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-red-100 border border-red-200 font-black text-red-800">
                      Skipped / Conflicts: {csvSummary.errorRows.length}
                    </span>
                  )}
                </div>

                <div className="border border-brand-line rounded-2xl max-h-56 overflow-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-brand-surfaceSoft sticky top-0 border-b border-brand-line">
                      <tr className="text-brand-muted font-black uppercase">
                        <th className="py-2 px-3">#</th>
                        <th className="py-2 px-3">Full Name</th>
                        <th className="py-2 px-3">Dept / Sem</th>
                        <th className="py-2 px-3">USN</th>
                        <th className="py-2 px-3">Email ID</th>
                        <th className="py-2 px-3">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-line/60">
                      {csvSummary.rows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            row.status === "error" ? "bg-red-50/60" : ""
                          }
                        >
                          <td className="py-2 px-3 text-brand-muted font-mono">
                            {row.rowNumber}
                          </td>
                          <td className="py-2 px-3 font-bold text-brand-ink">
                            {row.fullName || "—"}
                          </td>
                          <td className="py-2 px-3 text-brand-muted">
                            {row.department || "—"}
                            {row.semester ? ` (${row.semester})` : ""}
                          </td>
                          <td className="py-2 px-3 font-mono">
                            {row.usn || "—"}
                          </td>
                          <td className="py-2 px-3">
                            {row.emailId ? (
                              <span className="text-brand-primary font-bold">
                                {row.emailId}
                              </span>
                            ) : (
                              <span className="italic text-amber-700">
                                Empty (for /mapper)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            {row.status === "valid" ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  {row.emailId ? "Pre-mapped" : "Pending Map"}
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-700 font-bold">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                <span>{row.errorReason}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-brand-line flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="px-4 py-2.5 rounded-xl border border-brand-line text-xs font-bold text-brand-ink hover:bg-brand-surfaceSoft"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCsvImport}
                disabled={
                  isImportingCsv ||
                  !csvSummary ||
                  csvSummary.validRows.length === 0
                }
                className="px-5 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-brand-primary/90 disabled:opacity-45"
              >
                <Upload className="w-3.5 h-3.5 text-brand-accent" />
                <span>
                  {isImportingCsv
                    ? "Importing to Firestore..."
                    : `Import ${csvSummary?.validRows.length || 0} Students`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Single Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleAddSingleStudent}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-brand-line relative space-y-4 max-h-[92dvh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black text-brand-ink pr-8">
              Add Single Student
            </h3>

            {singleError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{singleError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-brand-ink uppercase tracking-wider block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={singleForm.fullName}
                  onChange={(e) =>
                    setSingleForm({ ...singleForm, fullName: e.target.value })
                  }
                  placeholder="Nived Shaji"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm outline-none focus:border-brand-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-brand-ink uppercase tracking-wider block mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={singleForm.department}
                    onChange={(e) =>
                      setSingleForm({
                        ...singleForm,
                        department: e.target.value,
                      })
                    }
                    placeholder="e.g. CSE"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm outline-none focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="font-bold text-brand-ink uppercase tracking-wider block mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    value={singleForm.semester}
                    onChange={(e) =>
                      setSingleForm({ ...singleForm, semester: e.target.value })
                    }
                    placeholder="e.g. 5th"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm outline-none focus:border-brand-primary"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-brand-ink uppercase tracking-wider block mb-1">
                  USN
                </label>
                <input
                  type="text"
                  value={singleForm.usn}
                  onChange={(e) =>
                    setSingleForm({ ...singleForm, usn: e.target.value })
                  }
                  placeholder="e.g. 1GC22CS001 (optional if email provided)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm outline-none focus:border-brand-primary uppercase"
                />
              </div>

              <div>
                <label className="font-bold text-brand-ink uppercase tracking-wider block mb-1">
                  Email ID (leave empty for /mapper)
                </label>
                <input
                  type="email"
                  value={singleForm.emailId}
                  onChange={(e) =>
                    setSingleForm({ ...singleForm, emailId: e.target.value })
                  }
                  placeholder="Optional — student can connect Google later"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl border border-brand-line text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAddingSingle}
                className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-extrabold disabled:opacity-50"
              >
                {isAddingSingle ? "Saving..." : "Add Student"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

