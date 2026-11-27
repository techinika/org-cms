"use client";

import { useState, useEffect, useRef } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Users,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Application } from "@/types/company";
import { ApplicantScore } from "@/lib/ai";
import { getProgressLabel, getProgressColor, getLatestApplicationFeedback } from "./shared";

const APPLICATIONS_PER_PAGE = 50;
const SEARCH_DEBOUNCE_MS = 300;

interface ApplicationListProps {
  filteredApps: Application[];
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  setSearchQuery: (v: string) => void;
  initialSearch?: string;
  currentPage: number;
  totalApps: number;
  totalPages: number;
  showAIScoreModal: boolean;
  applicantScores: ApplicantScore[];
  onSelectApp: (app: Application) => void;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onBulkAction: (status: string) => void;
  onClearSelection: () => void;
  isBulkUpdating: boolean;
  newAppsNoticeCount?: number;
  onJumpToLatest?: () => void;
}

export default function ApplicationList({
  filteredApps,
  statusFilter,
  setStatusFilter,
  setSearchQuery,
  initialSearch = "",
  currentPage,
  totalApps,
  totalPages,
  showAIScoreModal,
  applicantScores,
  onSelectApp,
  onPageChange,
  isLoading,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onBulkAction,
  onClearSelection,
  isBulkUpdating,
  newAppsNoticeCount = 0,
  onJumpToLatest,
}: ApplicationListProps) {
  const [localSearch, setLocalSearch] = useState(initialSearch);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (value: string) => {
    setLocalSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchQuery(value);
    }, SEARCH_DEBOUNCE_MS);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const visibleIds = filteredApps.map((a) => a.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  return (
    <div className="mb-8">
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, email, location..."
            value={localSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-sm bg-white w-full sm:w-52"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="in_review">In Review</option>
          <option value="interview_pending">Interview Pending</option>
          <option value="technical_exam_pending">Technical Exam</option>
          <option value="contract_signing_pending">Contract Signing</option>
          <option value="hired">Hired</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {newAppsNoticeCount > 0 && currentPage > 1 && onJumpToLatest && (
        <div className="mb-4 px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-sm text-blue-800">
          <span>
            {newAppsNoticeCount} new application{newAppsNoticeCount === 1 ? "" : "s"} arrived.
          </span>
          <button
            type="button"
            onClick={onJumpToLatest}
            className="font-medium text-[#3182ce] hover:underline"
          >
            Jump to Page 1
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-12">
          <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin mx-auto" />
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-xl">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No applications found</p>
        </div>
      ) : (
        <>
          <div className="px-4 py-3 mb-3 bg-gray-50 border border-gray-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-3 text-sm font-medium text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={onToggleSelectAll}
                aria-label="Select all visible applications"
                className="w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce]"
              />
              <span>
                {selectedIds.length > 0
                  ? `${selectedIds.length} selected`
                  : `Select all (${filteredApps.length})`}
              </span>
            </label>
            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onBulkAction("in_review")}
                  disabled={isBulkUpdating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3182ce] text-white rounded-lg text-xs font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
                >
                  {isBulkUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Move to In Review
                </button>
                <button
                  type="button"
                  onClick={() => onBulkAction("interview_pending")}
                  disabled={isBulkUpdating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-700 transition-colors disabled:opacity-50"
                >
                  Shortlist Interview
                </button>
                <button
                  type="button"
                  onClick={() => onBulkAction("rejected")}
                  disabled={isBulkUpdating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={onClearSelection}
                  disabled={isBulkUpdating}
                  className="px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200/70 rounded-lg transition-colors disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {filteredApps.map((app) => {
              const score = applicantScores.find((s) => s.id === app.id);
              const latestFeedback = getLatestApplicationFeedback(app.feedback);
              const isSelected = selectedIds.includes(app.id);
              return (
                <div
                  key={app.id}
                  className={`p-4 border rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#3182ce] bg-blue-50/40"
                      : "border-gray-200 hover:border-[#3182ce]/30"
                  }`}
                  onClick={() => onSelectApp(app)}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(app.id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Select ${app.name || app.company_name || "applicant"}`}
                        className="mt-1 sm:mt-0 w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce] flex-shrink-0 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 truncate">
                          {app.name || app.company_name || "Anonymous"}
                        </h3>
                        <p className="text-sm text-gray-500 truncate">
                          {app.email || app.tender_email}
                        </p>
                        {app.location && (
                          <p className="text-xs text-gray-400 mt-1">{app.location}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap pl-7 sm:pl-0">
                      {app.resume_url && (
                        <a
                          href={app.resume_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#3182ce] hover:underline text-sm flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText className="w-4 h-4" />
                          Resume
                        </a>
                      )}
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${getProgressColor(
                          latestFeedback?.status
                        )}`}
                      >
                        {getProgressLabel(latestFeedback?.status)}
                      </span>
                      {showAIScoreModal && score && (
                        <span
                          className={`text-xs px-2 py-1 rounded-full ${
                            score.score >= 80
                              ? "bg-green-100 text-green-700"
                              : score.score >= 60
                              ? "bg-blue-100 text-blue-700"
                              : score.score >= 40
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {score.score}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                Showing {(currentPage - 1) * APPLICATIONS_PER_PAGE + 1} -{" "}
                {Math.min(currentPage * APPLICATIONS_PER_PAGE, totalApps)} of {totalApps}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-gray-600 px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => onPageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}