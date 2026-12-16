"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AuthUser,
  FloorsApiResponse,
  HealthResponse,
  RoomDetailsResponse,
  RoomMapItem,
} from "@/types/hostel";
import { FloorPlanSvg } from "./FloorPlanSvg";
import { RoomDetailsPanel } from "./RoomDetailsPanel";
import { LoginModal } from "./LoginModal";
import { ReviewFormModal } from "./ReviewFormModal";

export function HostelDashboard() {
  const [floorsData, setFloorsData] = useState<FloorsApiResponse | null>(null);
  const [floorsLoading, setFloorsLoading] = useState(true);
  const [floorsError, setFloorsError] = useState<string | null>(null);

  const [activeFloorNumber, setActiveFloorNumber] = useState<number>(1);
  const [selectedRoomCode, setSelectedRoomCode] = useState<string | null>(null);
  const [roomDetails, setRoomDetails] = useState<RoomDetailsResponse | null>(null);
  const [loadedDetailsCode, setLoadedDetailsCode] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [showHealthPopover, setShowHealthPopover] = useState(false);

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewModalRoomCode, setReviewModalRoomCode] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
    } catch {
      setHealth(null);
    }
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  const fetchFloors = useCallback(async () => {
    try {
      const res = await fetch("/api/floors", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setFloorsError(
          data.details ? `${data.error} (${data.details})` : data.error || "Unable to load floors."
        );
        setFloorsData(null);
        return;
      }
      setFloorsError(null);
      setFloorsData(data as FloorsApiResponse);
      setSelectedRoomCode((prev) => {
        if (prev) return prev;
        const firstRoom = data.floors?.[0]?.rooms?.find(
          (r: RoomMapItem) => r.roomType === "room"
        );
        return firstRoom?.roomCode ?? null;
      });
    } catch {
      setFloorsError("Failed to reach HostelLens API.");
    } finally {
      setFloorsLoading(false);
    }
  }, []);

  const loadFloors = useCallback(async () => {
    setFloorsLoading(true);
    setFloorsError(null);
    await fetchFloors();
  }, [fetchFloors]);

  const loadRoomDetails = useCallback(async (roomCode: string) => {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setDetailsError(data.error || "Failed to load room details.");
        setRoomDetails(null);
        setLoadedDetailsCode(roomCode);
        return;
      }
      setDetailsError(null);
      setRoomDetails(data as RoomDetailsResponse);
      setLoadedDetailsCode(roomCode);
    } catch {
      setDetailsError("Network error loading room details.");
      setLoadedDetailsCode(roomCode);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await Promise.all([fetchFloors(), loadUser(), loadHealth()]);
    })();
    return () => {
      active = false;
    };
  }, [fetchFloors, loadUser, loadHealth]);

  useEffect(() => {
    if (!selectedRoomCode) return;
    let active = true;
    (async () => {
      if (!active) return;
      await loadRoomDetails(selectedRoomCode);
    })();
    return () => {
      active = false;
    };
  }, [selectedRoomCode, loadRoomDetails]);

  const detailsLoading =
    Boolean(selectedRoomCode) && loadedDetailsCode !== selectedRoomCode;

  const activeFloor = useMemo(() => {
    if (!floorsData) return null;
    return (
      floorsData.floors.find((f) => f.floorNumber === activeFloorNumber) ??
      floorsData.floors[0] ??
      null
    );
  }, [floorsData, activeFloorNumber]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toUpperCase();
    if (!q || !floorsData) return;

    for (const floor of floorsData.floors) {
      const match = floor.rooms.find(
        (r) =>
          r.roomNumber.toUpperCase() === q ||
          r.roomCode.toUpperCase() === q ||
          r.roomNumber.toUpperCase().includes(q)
      );
      if (match) {
        setActiveFloorNumber(floor.floorNumber);
        setSelectedRoomCode(match.roomCode);
        return;
      }
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    if (selectedRoomCode) {
      loadRoomDetails(selectedRoomCode);
    }
  };

  const openUpdateRoom = (explicitRoomCode?: string) => {
    setReviewModalRoomCode(
      explicitRoomCode ??
        (user?.authorizedRooms?.[0] || selectedRoomCode || null)
    );
    setReviewModalOpen(true);
  };

  const handleReviewSubmitted = async (roomCode: string) => {
    await loadFloors();
    setSelectedRoomCode(roomCode);
    await loadRoomDetails(roomCode);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand + Floor Selectors */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-sm font-black text-white shadow-xs">
                HL
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  HostelLens
                </h1>
                <p className="text-[11px] text-slate-500">
                  Verified Hostel Room Discovery
                </p>
              </div>
            </div>

            <nav className="flex items-center rounded-xl bg-slate-100 p-1" aria-label="Floor selector">
              {[1, 2, 3].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setActiveFloorNumber(num)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activeFloorNumber === num
                      ? "bg-white text-teal-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Floor {num}
                </button>
              ))}
            </nav>
          </div>

          {/* Search + Controls + Update Room */}
          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search room (e.g. 101, 205)"
                className="w-44 sm:w-56 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </form>

            {/* DB Health Indicator */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowHealthPopover((v) => !v);
                  loadHealth();
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                  health?.status === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === "ok" ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                {health?.status === "ok" ? "DBs Online" : "DB Status"}
              </button>

              {showHealthPopover && health && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg text-xs z-40 space-y-2">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>Database Connectivity</span>
                    <button
                      type="button"
                      onClick={() => setShowHealthPopover(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">MySQL ({health.databases.mysql.database})</span>
                      <span
                        className={
                          health.databases.mysql.connected
                            ? "text-emerald-600 font-semibold"
                            : "text-rose-600 font-semibold"
                        }
                      >
                        {health.databases.mysql.connected ? "Connected" : "Offline"}
                      </span>
                    </div>
                    {health.databases.mysql.error && (
                      <p className="text-[11px] text-rose-600 break-words">
                        {health.databases.mysql.error}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">MongoDB ({health.databases.mongodb.database})</span>
                      <span
                        className={
                          health.databases.mongodb.connected
                            ? "text-emerald-600 font-semibold"
                            : "text-rose-600 font-semibold"
                        }
                      >
                        {health.databases.mongodb.connected ? "Connected" : "Offline"}
                      </span>
                    </div>
                    {health.databases.mongodb.error && (
                      <p className="text-[11px] text-rose-600 break-words">
                        {health.databases.mongodb.error}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-block rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
                  {user.usn}
                </span>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/admin"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Admin
                </Link>
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Student Login
                </button>
              </>
            )}

            {/* Update Room Button at Top-Right */}
            <button
              type="button"
              onClick={() => openUpdateRoom()}
              className="rounded-xl bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
            >
              Update Room
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-4">
        {floorsData?.meta?.isTemplateLayout && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Configurable Template Map:</strong> {floorsData.meta.templateNote}
            </span>
          </div>
        )}

        {floorsData?.warning && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            MongoDB warning: {floorsData.warning}
          </div>
        )}

        {floorsLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 h-[540px] animate-pulse rounded-2xl bg-white border border-slate-200" />
            <div className="lg:col-span-4 h-[540px] animate-pulse rounded-2xl bg-white border border-slate-200" />
          </div>
        ) : floorsError ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-rose-700">
              Database Setup Required
            </h2>
            <p className="text-sm text-slate-700">{floorsError}</p>
            <p className="text-xs text-slate-500">
              Ensure <code className="rounded bg-slate-100 px-1.5 py-0.5">.env.local</code>{" "}
              has your MySQL credentials configured and run{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">npm run db:migrate</code>{" "}
              followed by{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">npm run db:seed</code>.
            </p>
            <button
              type="button"
              onClick={loadFloors}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Retry Connection
            </button>
          </div>
        ) : activeFloor && floorsData ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8">
              <FloorPlanSvg
                floor={activeFloor}
                meta={floorsData.meta}
                selectedRoomCode={selectedRoomCode}
                searchQuery={searchQuery}
                onSelectRoom={(room) => setSelectedRoomCode(room.roomCode)}
              />
            </div>

            <div className="lg:col-span-4">
              <RoomDetailsPanel
                details={roomDetails}
                loading={detailsLoading}
                error={detailsError}
                user={user}
                onOpenReviewModal={(code) => openUpdateRoom(code)}
                onOpenLoginModal={() => setLoginModalOpen(true)}
              />
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No floors found in MySQL. Run <code className="bg-slate-100 px-1.5 py-0.5 rounded">npm run db:seed</code> to populate floors and rooms.
          </div>
        )}
      </main>

      <LoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          if (selectedRoomCode) {
            loadRoomDetails(selectedRoomCode);
          }
        }}
      />

      {reviewModalOpen && (
        <ReviewFormModal
          key={reviewModalRoomCode ?? "default"}
          initialRoomCode={reviewModalRoomCode}
          user={user}
          onClose={() => setReviewModalOpen(false)}
          onRequireLogin={() => {
            setReviewModalOpen(false);
            setLoginModalOpen(true);
          }}
          onSubmitted={handleReviewSubmitted}
        />
      )}
    </div>
  );
}
