import React, { useState } from "react";
import {
  MessageSquareText,
  FileUp,
  FileText,
  AlertCircle,
  Loader2,
  Zap,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  CheckCircle2,
  BookmarkCheck,
  IndianRupee,
  MapPin,
} from "lucide-react";
import { ingestFile, ingestText, createDrive } from "../services/api";
import { ExtractionAPIResponse } from "../types/extraction";
import { ApplicationStatus, WorkMode } from "../types/drive";

interface IngestInputProps {
  onExtractionSuccess: (data: ExtractionAPIResponse, isOffCampus: boolean) => void;
  onDirectSaveSuccess?: () => void;
  onCancel?: () => void;
}

const SAMPLE_NOTICE = `*CAMPUS RECRUITMENT DRIVE 2026 - GOOGLE INDIA*
Dear Final Year B.Tech Students (CSE / IT / ECE),

Google India is visiting our campus for hiring Software Development Engineers (SDE - 1).

*Key Details:*
• *Role:* Software Development Engineer (Full Time)
• *Package (CTC):* 34.50 LPA (18.00 LPA Base + 12L Stocks + Relocation & Benefits)
• *Eligibility Criteria:*
  - B.Tech CSE / IT / ECE
  - Minimum CGPA: 8.00 and above (No active backlogs)
• *Registration Deadline:* 09th September 2026, strictly by 11:59 PM.
• *OA Date:* 12th September 2026 (HackerEarth link will be emailed to registered students).

*Registration Link:* https://forms.gle/GooglePlacement2026Drive
Late submissions will *NOT* be entertained under any circumstances.

Regards,
Training & Placement Officer (TPO)`;

export const IngestInput: React.FC<IngestInputProps> = ({
  onExtractionSuccess,
  onDirectSaveSuccess,
  onCancel,
}) => {
  // Top-level entry type ("campus" vs "off_campus") and input method ("parser" vs "manual")
  const [entryType, setEntryType] = useState<"campus" | "off_campus">("campus");
  const [entryMethod, setEntryMethod] = useState<"parser" | "manual">("parser");

  // Campus Drive Ingest States
  const [activeTab, setActiveTab] = useState<"text" | "file">("text");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Off-Campus Direct Entry States
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus>("applied");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [minCgpa, setMinCgpa] = useState("");
  const [ctcDisplay, setCtcDisplay] = useState("");
  const [applicationLink, setApplicationLink] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState<WorkMode | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Campus Handlers
  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const result = await ingestText(rawText);
      onExtractionSuccess(result, entryType === "off_campus");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to extract placement notice details.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const result = await ingestFile(selectedFile);
      onExtractionSuccess(result, entryType === "off_campus");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to parse document file.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  // Direct Manual Entry Handler
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isOffCampus = entryType === "off_campus";
    const hasDeadline = deadlineDate.trim().length > 0;

    if (!companyName.trim() || !roleTitle.trim() || !jobDescription.trim()) {
      setErrorMsg("Company Name, Role Title, and Job Description are required.");
      return;
    }
    if (!isOffCampus && !hasDeadline) {
      setErrorMsg("Application Deadline is required for On-Campus drives.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await createDrive({
        company_name: companyName.trim(),
        role_title: roleTitle.trim(),
        job_description: jobDescription.trim(),
        eligibility_raw: jobDescription.trim(),
        min_cgpa: minCgpa ? parseFloat(minCgpa) : null,
        ctc_display: ctcDisplay.trim() || null,
        location: location.trim() || null,
        work_mode: workMode,
        eligible_branches: [],
        application_link: applicationLink.trim() || null,
        application_status: applicationStatus,
        is_off_campus: isOffCampus,
        dates: hasDeadline
          ? [
              {
                id: `manual-deadline-${Date.now()}`,
                date_type: "application_deadline",
                label: "Application Deadline",
                date_iso: new Date(deadlineDate).toISOString(),
                date_raw: isOffCampus ? "Manual Off-Campus Entry" : "Manual Campus Entry",
                source: "user_added",
                confirmed_by_user: true,
                is_primary_deadline: true,
              },
            ]
          : [],
      });

      if (onDirectSaveSuccess) {
        onDirectSaveSuccess();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save off-campus application.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 space-y-6 max-w-3xl mx-auto shadow-xs transition-colors">
      {/* Top Segmented Mode Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-[1.5px] text-neutral-500 dark:text-neutral-400">
            Drive Type
          </label>
          <div className="grid grid-cols-2 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-300 dark:border-neutral-700 gap-1">
            <button
              type="button"
              onClick={() => {
                setEntryType("campus");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold uppercase tracking-[0.5px] rounded-md transition-all cursor-pointer ${
                entryType === "campus"
                  ? "bg-white dark:bg-neutral-900 text-tpo-cobalt dark:text-blue-400 shadow-xs border border-neutral-200 dark:border-neutral-700"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
              <span>On-Campus</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType("off_campus");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold uppercase tracking-[0.5px] rounded-md transition-all cursor-pointer ${
                entryType === "off_campus"
                  ? "bg-white dark:bg-neutral-900 text-tpo-cobalt dark:text-blue-400 shadow-xs border border-neutral-200 dark:border-neutral-700"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
              <span>Off-Campus</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-[1.5px] text-neutral-500 dark:text-neutral-400">
            Entry Method
          </label>
          <div className="grid grid-cols-2 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-300 dark:border-neutral-700 gap-1">
            <button
              type="button"
              onClick={() => {
                setEntryMethod("parser");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold uppercase tracking-[0.5px] rounded-md transition-all cursor-pointer ${
                entryMethod === "parser"
                  ? "bg-white dark:bg-neutral-900 text-tpo-cobalt dark:text-blue-400 shadow-xs border border-neutral-200 dark:border-neutral-700"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
              <span>AI Auto-Parse</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMethod("manual");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold uppercase tracking-[0.5px] rounded-md transition-all cursor-pointer ${
                entryMethod === "manual"
                  ? "bg-white dark:bg-neutral-900 text-tpo-cobalt dark:text-blue-400 shadow-xs border border-neutral-200 dark:border-neutral-700"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
              <span>Manual Entry</span>
            </button>
          </div>
        </div>
      </div>

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-tpo-navy rounded-md flex items-center justify-center text-white shrink-0">
            {entryMethod === "parser" ? (
              <FileText className="w-5 h-5 text-tpo-accent" />
            ) : (
              <Briefcase className="w-5 h-5 text-tpo-cobalt dark:text-blue-400" />
            )}
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-serif font-bold text-neutral-900 dark:text-white tracking-tight">
              {entryMethod === "parser"
                ? entryType === "campus"
                  ? "TPO Circular & Placement Notice Parser"
                  : "Off-Campus Job Description Parser"
                : entryType === "campus"
                  ? "Manual On-Campus Drive Entry"
                  : "Manual Off-Campus Application"}
            </h2>
            <p className="text-xs font-normal text-neutral-500 dark:text-neutral-400 mt-0.5">
              {entryMethod === "parser"
                ? "Paste announcement text or upload PDF / DOCX circular to extract deadlines & criteria."
                : "Directly log a job application with role description and pipeline status (no AI parsing)."}
            </p>
          </div>
        </div>

        {/* Tab Selection for AI Auto-Parse */}
        {entryMethod === "parser" && (
          <div className="flex items-center border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("text");
                setErrorMsg(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.5px] rounded-sm transition-all cursor-pointer ${
                activeTab === "text"
                  ? "bg-tpo-cobalt text-white shadow-xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>Paste Text</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("file");
                setErrorMsg(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.5px] rounded-sm transition-all cursor-pointer ${
                activeTab === "file"
                  ? "bg-tpo-cobalt text-white shadow-xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Upload File</span>
            </button>
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-4 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Parser Mode - Tab 1: Text Ingest Form */}
      {entryMethod === "parser" && activeTab === "text" && (
        <form onSubmit={handleTextSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-[1px] text-neutral-800 dark:text-neutral-200">
              Raw WhatsApp Notice / Email Text
            </label>
            <button
              type="button"
              onClick={() => setRawText(SAMPLE_NOTICE)}
              className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.5px] text-tpo-cobalt dark:text-blue-400 hover:underline transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Load WhatsApp Sample</span>
            </button>
          </div>

          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste announcement text here... (e.g., Company name, role, 11:59 PM deadline, CGPA criteria, Google form link)"
            className="w-full p-4 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-tpo-cobalt dark:focus:border-blue-400 leading-relaxed font-sans"
            disabled={loading}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] font-light text-neutral-500 dark:text-neutral-400">
              Dates, eligibility, and links are extracted with verification confidence gates.
            </span>

            <button
              type="submit"
              disabled={loading || !rawText.trim()}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.5px] text-white bg-tpo-cobalt hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors cursor-pointer shadow-xs"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Extracting Entities...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>Extract Placement Details</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Parser Mode - Tab 2: File Ingest Form */}
      {entryMethod === "parser" && activeTab === "file" && (
        <form onSubmit={handleFileSubmit} className="space-y-4">
          <div className="border-2 border-dashed border-neutral-300 dark:border-neutral-700 hover:border-tpo-cobalt dark:hover:border-blue-400 rounded-lg p-8 sm:p-10 text-center space-y-3 transition-colors bg-neutral-50 dark:bg-neutral-800/40">
            <div className="w-12 h-12 rounded-md bg-white dark:bg-neutral-800 text-tpo-cobalt dark:text-blue-400 border border-neutral-300 dark:border-neutral-700 flex items-center justify-center mx-auto">
              <FileUp className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white">
                Upload Placement Brochure or Circular
              </p>
              <p className="text-[11px] font-light text-neutral-500 dark:text-neutral-400">
                Supports .PDF or .DOCX official circulars up to 10MB
              </p>
            </div>

            <input
              type="file"
              accept=".pdf,.docx"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setSelectedFile(e.target.files[0]);
                }
              }}
              className="block w-full text-xs text-neutral-600 dark:text-neutral-400 file:mr-4 file:py-2 file:px-4 file:border-0 file:rounded-md file:text-xs file:font-bold file:uppercase file:tracking-[0.5px] file:bg-tpo-cobalt file:text-white hover:file:bg-blue-700 file:cursor-pointer max-w-xs mx-auto pt-2"
              disabled={loading}
            />

            {selectedFile && (
              <div className="pt-2 text-xs font-mono text-tpo-cobalt dark:text-blue-400">
                Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading || !selectedFile}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.5px] text-white bg-tpo-cobalt hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors cursor-pointer shadow-xs"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing File...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>Parse Circular Document</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Manual Entry Mode (On-Campus & Off-Campus) */}
      {entryMethod === "manual" && (
        <form onSubmit={handleManualSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Company Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Company Name *</span>
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Stripe, Amazon, Microsoft"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>

            {/* Role Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Job Role / Title *</span>
              </label>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Software Engineer, Backend Intern"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>
          </div>

          {/* Job Description */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200">
                Job Description & Requirements *
              </label>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {jobDescription.length} characters
              </span>
            </div>
            <textarea
              rows={5}
              required
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste or write the job description, required skills, responsibilities, compensation details, etc..."
              className="w-full p-3.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt leading-relaxed font-sans"
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Current Application Status */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <BookmarkCheck className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Current Status *</span>
              </label>
              <select
                value={applicationStatus}
                onChange={(e) => setApplicationStatus(e.target.value as ApplicationStatus)}
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-tpo-cobalt cursor-pointer"
                disabled={loading}
              >
                <option value="applied">Applied (In Pipeline)</option>
                <option value="oa">Online Assessment (OA)</option>
                <option value="interview">Interview Stage</option>
                <option value="offer">Job Offer Received</option>
                <option value="rejected">Rejected</option>
                <option value="not_applied">Saved / Not Applied Yet</option>
              </select>
            </div>

            {/* Application Deadline / Applied Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>
                  {entryType === "campus" ? "Application Deadline *" : "Deadline / Applied Date"}
                </span>
              </label>
              <input
                type="date"
                required={entryType === "campus"}
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>

            {/* Min CGPA (Optional) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200">
                Min CGPA Cutoff (Optional)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={minCgpa}
                onChange={(e) => setMinCgpa(e.target.value)}
                placeholder="e.g. 7.5"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Salary / Package (CTC) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Salary / Package CTC (Optional)</span>
              </label>
              <input
                type="text"
                value={ctcDisplay}
                onChange={(e) => setCtcDisplay(e.target.value)}
                placeholder="e.g. ₹18 LPA or 12-15 LPA"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>

            {/* Application Portal Link */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Application Portal URL (Optional)</span>
              </label>
              <input
                type="url"
                value={applicationLink}
                onChange={(e) => setApplicationLink(e.target.value)}
                placeholder="https://company.careers/job/12345"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Job Location */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Job Location (Optional)</span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Bangalore / Hyderabad / Pune"
                className="w-full px-3.5 py-2.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-tpo-cobalt"
                disabled={loading}
              />
            </div>

            {/* Work Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-[0.5px] text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-tpo-cobalt dark:text-blue-400" />
                <span>Work Mode (Optional)</span>
              </label>
              <div className="inline-flex bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 p-0.5 rounded-md gap-1">
                {(["onsite", "remote", "hybrid"] as WorkMode[]).map((mode) => {
                  const isSelected = workMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={loading}
                      onClick={() => setWorkMode(isSelected ? null : mode)}
                      className={`px-3 py-2 text-xs font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer disabled:opacity-50 ${
                        isSelected
                          ? "bg-tpo-cobalt text-white shadow-xs"
                          : "text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700"
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 text-xs font-bold uppercase tracking-[0.5px] text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-md transition-colors cursor-pointer"
                disabled={loading}
              >
                Cancel
              </button>
            ) : (
              <span className="text-[11px] font-light text-neutral-500 dark:text-neutral-400">
                Off-campus entries are added directly to your active dashboard.
              </span>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                !companyName.trim() ||
                !roleTitle.trim() ||
                !jobDescription.trim() ||
                (entryType === "campus" && !deadlineDate.trim())
              }
              className="inline-flex items-center gap-2 px-7 py-2.5 text-xs font-bold uppercase tracking-[0.5px] text-white bg-tpo-cobalt hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors cursor-pointer shadow-xs ml-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Job Entry...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {entryType === "campus"
                      ? "Save On-Campus Drive"
                      : "Save Off-Campus Application"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
