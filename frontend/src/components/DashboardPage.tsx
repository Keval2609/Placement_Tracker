import React, { Suspense, lazy, useCallback, useEffect, useState, useMemo } from "react";
import { useAuth } from "@clerk/react";
import { AlertCircle, Sparkles, FolderArchive, Layers, Trash2, Loader2 } from "lucide-react";
import { DashboardFilterBar, DashboardViewMode, DeadlineFilterType } from "./DashboardFilterBar";
import { DriveCardComponent } from "./DriveCardComponent";
import { DashboardMetricsStrip } from "./DashboardMetricsStrip";
import {
  DriveCardSkeletonGrid,
  DashboardTableSkeleton,
  DashboardFunnelSkeleton,
  DriveDetailModalSkeleton,
} from "./Skeleton";
import { ApplicationStatus, DriveCard } from "../types/drive";
import { bulkDeleteDrives, fetchDashboardDrives } from "../services/api";

const PIPELINE_ACTIVE_STATUSES: ApplicationStatus[] = ["applied", "oa", "interview"];
const TERMINAL_STATUSES: ApplicationStatus[] = ["offer", "rejected", "withdrawn"];

function isDriveActive(drive: DriveCard): boolean {
  if (TERMINAL_STATUSES.includes(drive.application_status)) {
    return false;
  }
  return !drive.is_overdue || PIPELINE_ACTIVE_STATUSES.includes(drive.application_status);
}

const DashboardFunnelView = lazy(() =>
  import("./DashboardFunnelView").then((m) => ({
    default: m.DashboardFunnelView,
  }))
);
const DashboardTableView = lazy(() =>
  import("./DashboardTableView").then((m) => ({
    default: m.DashboardTableView,
  }))
);
const DriveDetailModal = lazy(() =>
  import("./DriveDetailModal").then((m) => ({ default: m.DriveDetailModal }))
);
const AddUpdateModal = lazy(() =>
  import("./AddUpdateModal").then((m) => ({ default: m.AddUpdateModal }))
);

interface DashboardPageProps {
  onSelectDrive?: (driveId: string) => void;
  onOpenIngest: () => void;
  globalSearchQuery?: string;
  onDriveCountChange?: (activeCount: number, urgentCount: number) => void;
  refreshKey?: number;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onSelectDrive,
  onOpenIngest,
  globalSearchQuery = "",
  onDriveCountChange,
  refreshKey,
}) => {
  const { isLoaded, isSignedIn } = useAuth();
  const [drives, setDrives] = useState<DriveCard[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Selected modal drive (Modal-First Drive Inspection)
  const [modalDriveId, setModalDriveId] = useState<string | null>(null);

  // Selected drive for 1-click Direct Add Update Modal
  const [addUpdateDriveId, setAddUpdateDriveId] = useState<string | null>(null);

  // View Mode: Cards / Pipeline Funnel / Table
  const [viewMode, setViewMode] = useState<DashboardViewMode>("grid");

  // Filters State
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedCompanyType, setSelectedCompanyType] = useState<string>("all");
  const [selectedWorkMode, setSelectedWorkMode] = useState<string>("all");
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilterType>("all");
  const [isConfirmingClearOverdue, setIsConfirmingClearOverdue] = useState<boolean>(false);
  const [isClearingOverdue, setIsClearingOverdue] = useState<boolean>(false);

  const loadDrives = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await fetchDashboardDrives();
      setDrives(data);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load dashboard placement drives.");
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      loadDrives();
    } else if (isLoaded && !isSignedIn) {
      setIsLoading(false);
    }
  }, [isLoaded, isSignedIn, refreshKey, loadDrives]);

  // Open drive detail modal when launched from a notification deep-link (?drive=<id>)
  useEffect(() => {
    if (!isLoaded || !isSignedIn || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const deepLinkDriveId = params.get("drive");
    if (deepLinkDriveId) {
      setModalDriveId(deepLinkDriveId);
      params.delete("drive");
      const remaining = params.toString();
      const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [isLoaded, isSignedIn]);

  // Keep parent navbar updated with live counts
  useEffect(() => {
    const active = drives.filter(isDriveActive).length;
    const urgent = drives.filter(
      (d) =>
        !d.is_overdue &&
        d.days_left !== null &&
        d.days_left <= 3 &&
        d.application_status === "not_applied"
    ).length;
    if (onDriveCountChange) {
      onDriveCountChange(active, urgent);
    }
  }, [drives, onDriveCountChange]);

  // Filter Logic
  const filteredDrives = useMemo(() => {
    return drives.filter((drive) => {
      // 1. Text Search Filter (Matches Company, Role, Branches, CTC)
      if (globalSearchQuery.trim()) {
        const q = globalSearchQuery.toLowerCase();
        const matchName = drive.company_name.toLowerCase().includes(q);
        const matchRole = drive.role_title.toLowerCase().includes(q);
        const matchType = drive.company_type.toLowerCase().includes(q);
        const matchCtc = (drive.ctc_display || "").toLowerCase().includes(q);
        const matchLocation = (drive.location || "").toLowerCase().includes(q);
        const matchWorkMode = (drive.work_mode || "").toLowerCase().includes(q);
        if (!matchName && !matchRole && !matchType && !matchCtc && !matchLocation && !matchWorkMode) {
          return false;
        }
      }

      // 2. Status Filter
      if (selectedStatus === "pipeline") {
        if (!["applied", "oa", "interview"].includes(drive.application_status)) {
          return false;
        }
      } else if (selectedStatus !== "all" && drive.application_status !== selectedStatus) {
        return false;
      }

      // 3. Company Type Filter
      if (selectedCompanyType !== "all" && drive.company_type !== selectedCompanyType) {
        return false;
      }

      // 3b. Work Mode Filter
      if (selectedWorkMode !== "all" && drive.work_mode !== selectedWorkMode) {
        return false;
      }

      // 4. Deadline Window Filter
      if (deadlineFilter === "urgent_72h") {
        if (
          drive.is_overdue ||
          drive.days_left === null ||
          drive.days_left > 3 ||
          drive.application_status !== "not_applied"
        )
          return false;
      } else if (deadlineFilter === "next_7d") {
        if (drive.is_overdue || drive.days_left === null || drive.days_left > 7) return false;
      } else if (deadlineFilter === "next_30d") {
        if (drive.is_overdue || drive.days_left === null || drive.days_left > 30) return false;
      }

      return true;
    });
  }, [drives, globalSearchQuery, selectedStatus, selectedCompanyType, selectedWorkMode, deadlineFilter]);

  const handleResetFilters = () => {
    setSelectedStatus("all");
    setSelectedCompanyType("all");
    setSelectedWorkMode("all");
    setDeadlineFilter("all");
  };

  // Retention: Drives where candidate is actively in pipeline (applied, oa, interview)
  // remain in the Active section past deadline until reaching a terminal status (offer, rejected, withdrawn).
  const activeDrives = filteredDrives.filter(isDriveActive);
  const overdueDrives = filteredDrives.filter((d) => !isDriveActive(d));

  const handleDriveCardClick = (id: string) => {
    setModalDriveId(id);
    if (onSelectDrive) onSelectDrive(id);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Cohort Registry Executive Metrics Strip */}
      <DashboardMetricsStrip
        drives={drives}
        onFilterUrgent={() => {
          setDeadlineFilter("urgent_72h");
          setSelectedStatus("all");
        }}
        onFilterActivePipeline={() => {
          setSelectedStatus("pipeline");
          setDeadlineFilter("all");
        }}
        onFilterOffers={() => {
          setSelectedStatus("offer");
          setDeadlineFilter("all");
        }}
      />

      {/* Filter Toolbar */}
      <DashboardFilterBar
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        selectedCompanyType={selectedCompanyType}
        onCompanyTypeChange={setSelectedCompanyType}
        selectedWorkMode={selectedWorkMode}
        onWorkModeChange={setSelectedWorkMode}
        deadlineFilter={deadlineFilter}
        onDeadlineFilterChange={setDeadlineFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={drives.length}
        filteredCount={filteredDrives.length}
        onResetFilters={handleResetFilters}
      />

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        viewMode === "table" ? (
          <DashboardTableSkeleton />
        ) : viewMode === "funnel" ? (
          <DashboardFunnelSkeleton />
        ) : (
          <DriveCardSkeletonGrid />
        )
      ) : drives.length === 0 ? (
        <div className="bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-12 text-center rounded-xl space-y-4">
          <div className="w-14 h-14 bg-[#1a2129] rounded-lg text-white flex items-center justify-center mx-auto border border-[#262e38]">
            <Layers className="w-7 h-7 text-tpo-cobalt dark:text-blue-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">No Placement Drives Recorded Yet</h3>
            <p className="text-xs font-light text-neutral-600 dark:text-neutral-400 max-w-sm mx-auto">
              Paste a WhatsApp placement notice, upload a circular file, or add an off-campus job to track your first drive.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenIngest}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-tpo-cobalt hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-[0.5px] rounded-md transition-colors cursor-pointer shadow-xs"
          >
            <Sparkles className="w-4 h-4" />
            <span>Add Application / Drive</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Main Content Area based on ViewMode */}
          {viewMode === "funnel" ? (
            <Suspense fallback={<DashboardFunnelSkeleton />}>
              <DashboardFunnelView
                drives={filteredDrives}
                onSelectDrive={handleDriveCardClick}
                onStatusUpdated={() => loadDrives(true)}
                onAddUpdate={(id) => setAddUpdateDriveId(id)}
              />
            </Suspense>
          ) : viewMode === "table" ? (
            <Suspense fallback={<DashboardTableSkeleton />}>
              <DashboardTableView
                drives={filteredDrives}
                onSelectDrive={handleDriveCardClick}
                onAddUpdate={(id) => setAddUpdateDriveId(id)}
              />
            </Suspense>
          ) : (
            <div className="space-y-8">
              {/* Active Drives Section */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-[1.5px]">
                  <span>Active Placement Drives ({activeDrives.length})</span>
                  <span className="text-neutral-500 dark:text-neutral-400 font-mono text-[11px]">Sorted nearest deadline first</span>
                </div>

                {activeDrives.length === 0 ? (
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 italic bg-neutral-50 dark:bg-neutral-900 p-8 text-center border border-neutral-200 dark:border-neutral-800 rounded-lg">
                    No active drives match your current filter selection.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeDrives.map((drive) => (
                      <DriveCardComponent
                        key={drive.id}
                        drive={drive}
                        onSelectDrive={handleDriveCardClick}
                        onStatusUpdated={() => loadDrives(true)}
                        onAddUpdate={(id) => setAddUpdateDriveId(id)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Overdue / Closed Drives Section */}
              {overdueDrives.length > 0 && (
                <div className="space-y-3.5 pt-6 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-[1.5px]">
                      <FolderArchive className="w-4 h-4 text-red-600 dark:text-red-400" />
                      <span>Closed / Past Drives ({overdueDrives.length})</span>
                    </div>

                    {isConfirmingClearOverdue ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                          Delete all {overdueDrives.length} past drives?
                        </span>
                        <button
                          type="button"
                          disabled={isClearingOverdue}
                          onClick={() => setIsConfirmingClearOverdue(false)}
                          className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isClearingOverdue}
                          onClick={async () => {
                            setIsClearingOverdue(true);
                            try {
                              await bulkDeleteDrives(overdueDrives.map((d) => d.id));
                              setIsConfirmingClearOverdue(false);
                              await loadDrives(true);
                            } catch (err: unknown) {
                              setError((err as Error).message || "Failed deleting old drives.");
                            } finally {
                              setIsClearingOverdue(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer"
                        >
                          {isClearingOverdue ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                          <span>{isClearingOverdue ? "Deleting..." : "Confirm"}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsConfirmingClearOverdue(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear Old Drives</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-80 hover:opacity-100 transition-opacity">
                    {overdueDrives.map((drive) => (
                      <DriveCardComponent
                        key={drive.id}
                        drive={drive}
                        onSelectDrive={handleDriveCardClick}
                        onStatusUpdated={() => loadDrives(true)}
                        onAddUpdate={(id) => setAddUpdateDriveId(id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal-First Drive Detail Overlay */}
      {modalDriveId && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm">
              <div className="relative w-full max-w-4xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl p-6 sm:p-8 rounded-xl">
                <DriveDetailModalSkeleton />
              </div>
            </div>
          }
        >
          <DriveDetailModal
            driveId={modalDriveId}
            applicationId={
              drives.find((d) => d.id === modalDriveId)?.application_id
            }
            onClose={() => setModalDriveId(null)}
            onStatusUpdated={() => loadDrives(true)}
          />
        </Suspense>
      )}

      {/* 1-Click Direct Add Update Modal */}
      {addUpdateDriveId && (
        <Suspense fallback={null}>
          <AddUpdateModal
            driveId={addUpdateDriveId}
            isOpen={true}
            onClose={() => setAddUpdateDriveId(null)}
            onUpdateConfirmed={async () => {
              setAddUpdateDriveId(null);
              await loadDrives(true);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
