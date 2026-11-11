"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { User } from "firebase/auth";
import {
  Search,
  CheckCircle2,
  Lock,
  AlertCircle,
  GraduationCap,
  LogOut,
  ArrowRight,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { StudentRecord } from "../data/knowledge";
import {
  subscribeToStudents,
  mapStudentWithGoogleInFirestore,
} from "../lib/firestore";
import { useAuth } from "../context/AuthContext";

function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 1) return trimmed;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"•".repeat(Math.max(3, Math.min(6, local.length - visible.length)))}${domain}`;
}

export const StudentMapperView: React.FC = () => {
  const { user, isSigningIn, isTrainer, signInWithGoogle, logOut } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [mappingStudentId, setMappingStudentId] = useState<string | null>(null);
  const [confirmStudent, setConfirmStudent] = useState<StudentRecord | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToStudents(
      (list) => {
        setStudents(list);
        setLoadingStudents(false);
        setLoadError("");
      },
      (err) => {
        setLoadingStudents(false);
        setLoadError(err.message || "Could not load student directory.");
      }
    );
    return () => unsubscribe();
  }, []);

  const availableDepartments = useMemo(() => {
    return Array.from(
      new Set(
        students
          .map((s) => s.department?.trim())
          .filter((d): d is string => Boolean(d))
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const mappedForCurrentUser = useMemo(() => {
    const email = user?.email?.trim().toLowerCase();
    if (!email) return null;
    return (
      students.find((s) => s.emailId?.trim().toLowerCase() === email) || null
    );
  }, [students, user]);

  const filteredStudents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesDept =
        selectedDept === "All" || (s.department?.trim() || "") === selectedDept;
      if (!matchesDept) return false;
      if (!term) return true;
      return (
        s.fullName.toLowerCase().includes(term) ||
        s.usn.toLowerCase().includes(term) ||
        s.department.toLowerCase().includes(term) ||
        s.semester.toLowerCase().includes(term)
      );
    });
  }, [students, searchQuery, selectedDept]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 || selectedDept !== "All";
  const visibleStudents = hasActiveFilter
    ? filteredStudents.slice(0, 100)
    : filteredStudents.slice(0, 30);

  const mappedCount = students.filter((s) => s.isMapped).length;
  const pendingCount = students.length - mappedCount;

  const executeMapWithAccount = async (
    student: StudentRecord,
    account: User
  ) => {
    if (!account.email) {
      setFeedbackBanner({
        type: "error",
        message: "The signed-in Google account has no email address.",
      });
      return;
    }

    setMappingStudentId(student.id);
    setConfirmStudent(null);
    setFeedbackBanner(null);

    try {
      const updated = await mapStudentWithGoogleInFirestore(student.id, {
        email: account.email,
        uid: account.uid,
        displayName: account.displayName,
        photoURL: account.photoURL,
      });
      setFeedbackBanner({
        type: "success",
        message: `Successfully mapped ${updated.fullName}${updated.usn ? ` (${updated.usn})` : ""} to ${updated.emailId}. Your profile is now saved and locked.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: "error",
        message:
          (err as Error).message ||
          "Could not complete Google mapping. Please try again.",
      });
    } finally {
      setMappingStudentId(null);
    }
  };

  const handleConnectClick = async (student: StudentRecord) => {
    if (student.isMapped || mappingStudentId || isSigningIn) return;
    setFeedbackBanner(null);

    // If visitor is already signed in with an UNMAPPED Google account, confirm first to prevent accidental wrong-account linking
    if (user && user.email && !mappedForCurrentUser) {
      setConfirmStudent(student);
      return;
    }

    // Otherwise open Google account selector popup and map immediately once signed in
    const signedInUser = await signInWithGoogle();
    if (!signedInUser) return;
    await executeMapWithAccount(student, signedInUser);
  };

  const handleConfirmCurrentUserMap = async () => {
    if (!confirmStudent || !user) return;
    await executeMapWithAccount(confirmStudent, user);
  };

  const handleSwitchAccountAndMap = async () => {
    if (!confirmStudent) return;
    const target = confirmStudent;
    setConfirmStudent(null);
    const freshUser = await signInWithGoogle();
    if (!freshUser) return;
    await executeMapWithAccount(target, freshUser);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-brand-line shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
              Link Your College Profile with Google
            </h1>
            <p className="text-xs sm:text-sm text-brand-muted max-w-2xl leading-relaxed">
              Search by your <strong>Full Name</strong>, <strong>USN</strong>, or{" "}
              <strong>Department</strong>, then click{" "}
              <strong>Connect with Google</strong>. Each Google email can only
              be linked to one student, and once mapped it is automatically saved
              and locked.
            </p>
          </div>

          {isTrainer && (
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3 flex-shrink-0">
              <div className="px-4 py-2.5 rounded-2xl bg-brand-surfaceSoft border border-brand-line text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                  Pending
                </div>
                <div className="text-lg sm:text-xl font-black text-amber-600">
                  {pendingCount}
                </div>
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Mapped
                </div>
                <div className="text-lg sm:text-xl font-black text-emerald-700">
                  {mappedCount}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Active Google Session Strip */}
        {user && (
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              mappedForCurrentUser
                ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
                : "bg-brand-surfaceSoft border-brand-line text-brand-ink"
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              {user.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.photoURL}
                  alt={user.displayName || "Google User"}
                  className="w-9 h-9 rounded-full border border-white shadow-sm flex-shrink-0 object-cover"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-brand-primary text-white font-black text-xs flex items-center justify-center flex-shrink-0">
                  {(user.displayName || user.email || "U")[0].toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                {mappedForCurrentUser ? (
                  <>
                    <div className="text-xs sm:text-sm font-black flex items-center gap-1.5 flex-wrap">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>
                        Mapped to {mappedForCurrentUser.fullName}
                        {mappedForCurrentUser.usn
                          ? ` (${mappedForCurrentUser.usn})`
                          : ""}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-emerald-800 truncate">
                      {user.email} · {mappedForCurrentUser.department || "Department N/A"}
                      {mappedForCurrentUser.semester
                        ? ` · ${mappedForCurrentUser.semester} Sem`
                        : ""}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-xs sm:text-sm font-black truncate">
                      Signed in as {user.email}
                    </div>
                    <p className="text-[11px] text-brand-muted">
                      Not linked yet — find your profile below and click Connect with Google.
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              {mappedForCurrentUser && !isTrainer && (
                <Link
                  href="/?panel=ask"
                  className="px-3.5 py-2 rounded-xl bg-brand-primary text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-brand-primary/90 transition-colors"
                >
                  <span>Ask Trainer</span>
                  <ArrowRight className="w-3.5 h-3.5 text-brand-accent" />
                </Link>
              )}
              {isTrainer && (
                <Link
                  href="/?panel=admin"
                  className="px-3.5 py-2 rounded-xl bg-brand-primary text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-brand-primary/90 transition-colors"
                >
                  <span>Back to Trainer Dashboard</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => logOut()}
                className="px-3 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-brand-muted" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 text-xs sm:text-sm animate-fadeIn ${
            feedbackBanner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedbackBanner.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            )}
            <span className="font-bold leading-relaxed">
              {feedbackBanner.message}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 flex-shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Department Filter */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-brand-line shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-8">
          <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type your Name, USN, or Department (e.g. Nived Shaji, 1GC22CS001)..."
            aria-label="Search student by name, USN, or department"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm focus:border-brand-primary outline-none bg-brand-background/30 focus:bg-white transition-all"
          />
        </div>

        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          aria-label="Filter by department"
          className="md:col-span-4 w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-xs font-semibold bg-white text-brand-ink outline-none"
        >
          <option value="All">All Departments ({availableDepartments.length})</option>
          {availableDepartments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      {/* Results Info */}
      {!loadingStudents && students.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-brand-muted px-1">
          <span>
            Showing <strong>{visibleStudents.length}</strong> of{" "}
            <strong>{filteredStudents.length}</strong> matching students
            {!hasActiveFilter && filteredStudents.length > 30
              ? " (type your Name or USN to narrow results)"
              : ""}
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedDept("All");
              }}
              className="text-brand-primary font-bold hover:underline"
            >
              Clear Search
            </button>
          )}
        </div>
      )}

      {/* Results List */}
      {loadingStudents ? (
        <div className="bg-white p-10 rounded-3xl border border-brand-line text-center text-sm text-brand-muted">
          Loading student directory...
        </div>
      ) : loadError ? (
        <div className="bg-red-50 p-6 rounded-2xl border border-red-200 text-xs sm:text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white p-10 sm:p-14 rounded-3xl border border-brand-line text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-secondary text-brand-primary flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-black text-brand-ink">
            No Students Onboarded Yet
          </h3>
          <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto leading-relaxed">
            Your trainer hasn&apos;t uploaded the student roster yet. Once
            students are onboarded from the Trainer Dashboard, you can search
            your Name or USN here and connect your Google account.
          </p>
        </div>
      ) : visibleStudents.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-brand-line text-center space-y-2">
          <p className="font-bold text-brand-ink text-sm">
            No matching student found for &ldquo;{searchQuery}&rdquo;.
          </p>
          <p className="text-xs text-brand-muted">
            Try searching only your first name, USN (e.g. 1GC22CS001), or choose
            your department from the dropdown.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {visibleStudents.map((student) => {
            const isSelfMapped =
              Boolean(user?.email) &&
              student.emailId.toLowerCase() ===
                user!.email!.trim().toLowerCase();
            const isConnecting = mappingStudentId === student.id;

            return (
              <div
                key={student.id}
                className={`bg-white p-4 sm:p-5 rounded-2xl border shadow-sm transition-all flex flex-col justify-between gap-4 ${
                  student.isMapped
                    ? isSelfMapped
                      ? "border-emerald-300 bg-emerald-50/30"
                      : "border-brand-line bg-white/80"
                    : "border-brand-line hover:border-brand-primary/40 hover:shadow-md"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-black text-brand-ink text-base sm:text-lg truncate">
                        {student.fullName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-brand-muted">
                        {student.usn && (
                          <span className="px-2 py-0.5 rounded-md bg-brand-surfaceSoft border border-brand-line text-brand-ink font-mono font-bold text-[11px]">
                            {student.usn}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5 text-brand-primary flex-shrink-0" />
                          <span>
                            {student.department || "Department N/A"}
                            {student.semester
                              ? ` · ${student.semester} Sem`
                              : ""}
                          </span>
                        </span>
                      </div>
                    </div>

                    {student.isMapped ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 flex-shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Mapped</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200 flex-shrink-0">
                        <span>Not Mapped</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Bottom Action */}
                <div className="pt-3 border-t border-brand-line/70">
                  {student.isMapped ? (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-emerald-800 font-bold min-w-0">
                        <Lock className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">
                          {isSelfMapped
                            ? `Linked to you (${student.emailId})`
                            : `Locked (${maskEmail(student.emailId)})`}
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider flex-shrink-0">
                        Done
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isConnecting || Boolean(mappingStudentId) || isSigningIn}
                      onClick={() => handleConnectClick(student)}
                      className="w-full py-2.5 px-4 rounded-xl border border-brand-line bg-white hover:bg-brand-primary hover:text-white hover:border-brand-primary text-brand-ink font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50 group"
                    >
                      <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.9c2.28-2.1 3.64-5.2 3.64-9.15z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.9-3.05c-1.08.72-2.45 1.16-4.03 1.16-3.1 0-5.73-2.1-6.67-4.93H1.27v3.13C3.25 21.3 7.34 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.33 14.27c-.24-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.6H1.27C.46 8.22 0 10.05 0 12s.46 3.78 1.27 5.4l4.06-3.13z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.7 1.27 6.6l4.06 3.13c.94-2.83 3.57-4.98 6.67-4.98z"
                        />
                      </svg>
                      <span>
                        {isConnecting
                          ? "Connecting & Saving..."
                          : "Connect with Google"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal when already signed into an unmapped Google account */}
      {confirmStudent && user && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-brand-line relative space-y-4">
            <button
              type="button"
              onClick={() => setConfirmStudent(null)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
              aria-label="Close confirmation dialog"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pr-8">
              <div className="w-10 h-10 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center flex-shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-brand-ink">
                  Confirm Student Mapping
                </h3>
                <p className="text-[11px] text-brand-muted">
                  Once mapped, this profile cannot be changed by students.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-brand-surfaceSoft border border-brand-line space-y-1.5 text-xs">
              <div className="font-black text-brand-ink text-sm">
                {confirmStudent.fullName}
              </div>
              <div className="text-brand-muted">
                {confirmStudent.usn ? `USN: ${confirmStudent.usn} · ` : ""}
                {confirmStudent.department}
                {confirmStudent.semester
                  ? ` (${confirmStudent.semester} Sem)`
                  : ""}
              </div>
              <div className="pt-1.5 border-t border-brand-line/70 font-bold text-brand-primary">
                Google Account: {user.email}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmCurrentUserMap}
                disabled={Boolean(mappingStudentId)}
                className="w-full py-2.5 px-4 rounded-xl bg-brand-primary text-white font-extrabold text-xs sm:text-sm hover:bg-brand-primary/90 transition-colors"
              >
                Confirm &amp; Link as {user.email}
              </button>
              <button
                type="button"
                onClick={handleSwitchAccountAndMap}
                className="w-full py-2.5 px-4 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs transition-colors"
              >
                Use a Different Google Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

