"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AuthUser } from "@/types/hostel";

interface AdminFloor {
  id: number;
  floor_number: number;
  name: string;
  description: string | null;
}

interface AdminRoom {
  id: number;
  room_code: string;
  floor_number: number;
  room_number: string;
  block_name: string;
  zone_name: string;
  room_type: "room" | "bathroom";
  sharing_capacity: number;
  is_active: boolean;
  has_room_password: boolean;
}

interface AdminStudent {
  id: number;
  usn: string;
  full_name: string;
  email: string | null;
  role: "student" | "admin";
}

interface AdminAuthorization {
  id: number;
  usn: string;
  full_name: string;
  room_code: string;
  room_number: string;
  floor_number: number;
  academic_term: string;
  is_active: boolean;
}

type AdminTab = "authorizations" | "rooms" | "floors" | "students";

export function AdminDashboard() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [loginUsn, setLoginUsn] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("authorizations");
  const [floors, setFloors] = useState<AdminFloor[]>([]);
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [authorizations, setAuthorizations] = useState<AdminAuthorization[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Room filter & password editor
  const [roomFloorFilter, setRoomFloorFilter] = useState<number>(1);
  const [roomSearch, setRoomSearch] = useState("");
  const [roomPasswords, setRoomPasswords] = useState<Record<string, string>>({});

  // Grant authorization form
  const [authUsn, setAuthUsn] = useState("");
  const [authRoomCode, setAuthRoomCode] = useState("");
  const [authTerm, setAuthTerm] = useState("2026-27");

  // Floor form
  const [floorNumber, setFloorNumber] = useState(1);
  const [floorName, setFloorName] = useState("");
  const [floorDesc, setFloorDesc] = useState("");

  // Student form
  const [newUsn, setNewUsn] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"student" | "admin">("student");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to load admin overview.");
        return;
      }
      setFloors(data.floors ?? []);
      setRooms(data.rooms ?? []);
      setStudents(data.students ?? []);
      setAuthorizations(data.authorizations ?? []);
    } catch {
      setErrorMsg("Network error loading admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      setUser(data.user ?? null);
      if (data.user?.role === "admin") {
        await loadOverview();
      }
    } finally {
      setAuthChecked(true);
    }
  }, [loadOverview]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usn: loginUsn, password: loginPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLoginError(data.error || "Login failed.");
      return;
    }
    setUser(data.user);
    setLoginPassword("");
    if (data.user?.role === "admin") {
      await loadOverview();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toUpperCase();
    return rooms.filter((r) => {
      if (r.floor_number !== roomFloorFilter) return false;
      if (!q) return true;
      return (
        r.room_code.toUpperCase().includes(q) ||
        r.room_number.toUpperCase().includes(q)
      );
    });
  }, [rooms, roomFloorFilter, roomSearch]);

  const handleUpdateRoom = async (
    roomCode: string,
    patch: {
      sharingCapacity?: number;
      roomType?: "room" | "bathroom";
      isActive?: boolean;
      roomPassword?: string;
    }
  ) => {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/admin/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomCode, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Room update failed.");
      return;
    }
    setStatusMsg(`Updated ${roomCode}.`);
    setRoomPasswords((prev) => ({ ...prev, [roomCode]: "" }));
    await loadOverview();
  };

  const handleGrantAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/admin/authorizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usn: authUsn,
        roomCode: authRoomCode,
        academicTerm: authTerm,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to grant authorization.");
      return;
    }
    setStatusMsg(`Authorized ${data.usn} for ${data.roomCode}.`);
    setAuthUsn("");
    setAuthRoomCode("");
    await loadOverview();
  };

  const handleRevokeAuth = async (id: number) => {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch(`/api/admin/authorizations?id=${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setErrorMsg(data.error || "Failed to revoke authorization.");
      return;
    }
    setStatusMsg("Authorization revoked.");
    await loadOverview();
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/admin/floors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        floorNumber,
        name: floorName,
        description: floorDesc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to save floor.");
      return;
    }
    setStatusMsg(`Saved Floor ${floorNumber}.`);
    setFloorName("");
    setFloorDesc("");
    await loadOverview();
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/admin/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usn: newUsn,
        fullName: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to create user.");
      return;
    }
    setStatusMsg(`Saved ${data.role} account ${data.usn}.`);
    setNewUsn("");
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    await loadOverview();
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-sm font-black text-white"
            >
              HL
            </Link>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                HostelLens Admin Console
              </h1>
              <p className="text-xs text-slate-500">
                Manage floors, rooms, capacities, passwords, and authorized members
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← Student Dashboard
            </Link>
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign Out ({user.usn})
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!authChecked ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
        ) : !user || user.role !== "admin" ? (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Administrator Sign In
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {user && user.role !== "admin"
                ? `Currently signed in as ${user.usn} (student). Sign in with an admin account to continue.`
                : "Sign in with an administrator USN and password."}
            </p>

            <form onSubmit={handleLogin} className="mt-4 space-y-3">
              {loginError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {loginError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Admin USN
                </label>
                <input
                  type="text"
                  value={loginUsn}
                  onChange={(e) => setLoginUsn(e.target.value)}
                  placeholder="ADMIN001"
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Sign In to Admin Console
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Feedback banners */}
            {statusMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                {errorMsg}
              </div>
            )}

            {/* Stats Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Floors</div>
                <div className="mt-1 text-2xl font-bold">{floors.length}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Configured Positions</div>
                <div className="mt-1 text-2xl font-bold">{rooms.length}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Accounts</div>
                <div className="mt-1 text-2xl font-bold">{students.length}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Room Authorizations</div>
                <div className="mt-1 text-2xl font-bold">{authorizations.length}</div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {(
                [
                  ["authorizations", "Room Authorizations"],
                  ["rooms", "Rooms & Capacities"],
                  ["floors", "Floors"],
                  ["students", "Students & Admins"],
                ] as Array<[AdminTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    activeTab === tab
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="h-64 animate-pulse rounded-2xl bg-white border border-slate-200" />
            ) : activeTab === "authorizations" ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleGrantAuth}
                  className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
                >
                  <h3 className="text-sm font-bold">Authorize Student for Room</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Student USN
                    </label>
                    <input
                      type="text"
                      value={authUsn}
                      onChange={(e) => setAuthUsn(e.target.value)}
                      placeholder="1SI24AD016"
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Room Code
                    </label>
                    <input
                      type="text"
                      value={authRoomCode}
                      onChange={(e) => setAuthRoomCode(e.target.value)}
                      placeholder="F1-101"
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Academic Term
                    </label>
                    <input
                      type="text"
                      value={authTerm}
                      onChange={(e) => setAuthTerm(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Grant Authorization
                  </button>
                </form>

                <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-4 py-3">USN</th>
                          <th className="px-4 py-3">Student</th>
                          <th className="px-4 py-3">Room</th>
                          <th className="px-4 py-3">Term</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {authorizations.map((a) => (
                          <tr key={a.id}>
                            <td className="px-4 py-2.5 font-mono font-semibold">{a.usn}</td>
                            <td className="px-4 py-2.5">{a.full_name}</td>
                            <td className="px-4 py-2.5 font-semibold text-teal-700">
                              {a.room_code}
                            </td>
                            <td className="px-4 py-2.5">{a.academic_term}</td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRevokeAuth(a.id)}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Revoke
                              </button>
                            </td>
                          </tr>
                        ))}
                        {authorizations.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                              No room authorizations configured yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : activeTab === "rooms" ? (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 p-4">
                  <div className="flex gap-1.5">
                    {floors.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRoomFloorFilter(f.floor_number)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          roomFloorFilter === f.floor_number
                            ? "bg-teal-600 text-white"
                            : "bg-white border border-slate-300 text-slate-700"
                        }`}
                      >
                        Floor {f.floor_number}
                      </button>
                    ))}
                  </div>
                  <input
                    type="search"
                    value={roomSearch}
                    onChange={(e) => setRoomSearch(e.target.value)}
                    placeholder="Filter room number..."
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>

                <div className="overflow-x-auto max-h-[60vh]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Room Code</th>
                        <th className="px-4 py-2.5">Block / Zone</th>
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Capacity</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Set / Rotate Room Password</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRooms.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-2 font-mono font-semibold">
                            {r.room_code}
                          </td>
                          <td className="px-4 py-2 capitalize text-slate-600">
                            {r.block_name} · {r.zone_name}
                          </td>
                          <td className="px-4 py-2">
                            <select
                              value={r.room_type}
                              onChange={(e) =>
                                handleUpdateRoom(r.room_code, {
                                  roomType: e.target.value as "room" | "bathroom",
                                })
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="room">Room</option>
                              <option value="bathroom">Bathroom</option>
                            </select>
                          </td>
                          <td className="px-4 py-2">
                            <select
                              value={r.sharing_capacity}
                              onChange={(e) =>
                                handleUpdateRoom(r.room_code, {
                                  sharingCapacity: Number(e.target.value),
                                })
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value={0}>0 (Utility)</option>
                              <option value={1}>1-Sharing</option>
                              <option value={2}>2-Sharing</option>
                              <option value={3}>3-Sharing</option>
                            </select>
                          </td>
                          <td className="px-4 py-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateRoom(r.room_code, {
                                  isActive: !r.is_active,
                                })
                              }
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                r.is_active
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {r.is_active ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td className="px-4 py-2">
                            {r.room_type === "bathroom" ? (
                              <span className="text-slate-400">N/A</span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="password"
                                  value={roomPasswords[r.room_code] ?? ""}
                                  onChange={(e) =>
                                    setRoomPasswords((prev) => ({
                                      ...prev,
                                      [r.room_code]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    r.has_room_password ? "Configured (rotate)" : "Set password"
                                  }
                                  className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const pw = roomPasswords[r.room_code] ?? "";
                                    if (pw.trim().length >= 4) {
                                      handleUpdateRoom(r.room_code, {
                                        roomPassword: pw.trim(),
                                      });
                                    }
                                  }}
                                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-700"
                                >
                                  Save
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeTab === "floors" ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleSaveFloor}
                  className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
                >
                  <h3 className="text-sm font-bold">Create or Update Floor</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Floor Number
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={floorNumber}
                      onChange={(e) => setFloorNumber(Number(e.target.value))}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Floor Name
                    </label>
                    <input
                      type="text"
                      value={floorName}
                      onChange={(e) => setFloorName(e.target.value)}
                      placeholder="Floor 1 (Ground)"
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={floorDesc}
                      onChange={(e) => setFloorDesc(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Save Floor
                  </button>
                </form>

                <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="text-sm font-bold">Configured Floors</h3>
                  {floors.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="font-semibold text-sm">
                        Floor {f.floor_number}: {f.name}
                      </div>
                      {f.description && (
                        <p className="text-xs text-slate-600 mt-0.5">{f.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleCreateStudent}
                  className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
                >
                  <h3 className="text-sm font-bold">Create / Update Account</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      USN
                    </label>
                    <input
                      type="text"
                      value={newUsn}
                      onChange={(e) => setNewUsn(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Role
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as "student" | "admin")}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="student">Student</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Save Account
                  </button>
                </form>

                <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-3">USN</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-2.5 font-mono font-semibold">{s.usn}</td>
                          <td className="px-4 py-2.5">{s.full_name}</td>
                          <td className="px-4 py-2.5 text-slate-500">{s.email || "—"}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                s.role === "admin"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {s.role}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
