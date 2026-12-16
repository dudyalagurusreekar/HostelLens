"use client";

import { useState } from "react";
import type {
  AuthUser,
  ConditionLevel,
  RecommendationChoice,
  SharingType,
} from "@/types/hostel";

interface ReviewFormModalProps {
  initialRoomCode: string | null;
  user: AuthUser | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onSubmitted: (roomCode: string) => void;
}

const CONDITION_OPTIONS: ConditionLevel[] = ["excellent", "good", "average", "poor"];

export function ReviewFormModal({
  initialRoomCode,
  user,
  onClose,
  onRequireLogin,
  onSubmitted,
}: ReviewFormModalProps) {
  const [roomCode, setRoomCode] = useState(
    initialRoomCode ?? user?.authorizedRooms?.[0] ?? ""
  );
  const [roomPassword, setRoomPassword] = useState("");
  const [sharingType, setSharingType] = useState<SharingType>("double");
  const [spaciousnessRating, setSpaciousnessRating] = useState(4);
  const [ambienceRating, setAmbienceRating] = useState(4);
  const [windowCount, setWindowCount] = useState(2);
  const [lightCondition, setLightCondition] = useState<ConditionLevel>("good");
  const [fanCondition, setFanCondition] = useState<ConditionLevel>("good");
  const [wifiQuality, setWifiQuality] = useState<ConditionLevel>("good");
  const [recommendation, setRecommendation] = useState<RecommendationChoice>("yes");
  const [remarks, setRemarks] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length + photos.length > 5) {
      setError("Maximum 5 photographs can be attached per review.");
      return;
    }
    setError(null);
    setPhotos((prev) => [...prev, ...selected].slice(0, 5));
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("roomCode", roomCode.trim().toUpperCase());
      formData.append("roomPassword", roomPassword);
      formData.append("sharingType", sharingType);
      formData.append("spaciousnessRating", String(spaciousnessRating));
      formData.append("ambienceRating", String(ambienceRating));
      formData.append("windowCount", String(windowCount));
      formData.append("lightCondition", lightCondition);
      formData.append("fanCondition", fanCondition);
      formData.append("wifiQuality", wifiQuality);
      formData.append("recommendation", recommendation);
      formData.append("remarks", remarks);

      for (const file of photos) {
        formData.append("photos", file);
      }

      const res = await fetch("/api/reviews", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit review.");
        return;
      }

      setRoomPassword("");
      setRemarks("");
      setPhotos([]);
      onSubmitted(data.roomCode || roomCode.trim().toUpperCase());
      onClose();
    } catch {
      setError("Network error while submitting review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Update Room Review
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified submission requires student USN login, room authorization, and
              the room-specific verification password.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {!user ? (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
            <p className="font-semibold">Student Sign-In Required</p>
            <p className="text-xs">
              Please sign in with your University Seat Number (USN) before submitting
              a room review.
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Sign In with USN
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                Signed in as <strong className="text-slate-900">{user.fullName}</strong> ({user.usn})
              </span>
              <span>
                Authorized rooms:{" "}
                {user.authorizedRooms.length > 0 ? (
                  <strong className="text-teal-700">{user.authorizedRooms.join(", ")}</strong>
                ) : (
                  <span className="text-rose-600">None assigned</span>
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Room Code
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="e.g. F1-101"
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {user.authorizedRooms.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {user.authorizedRooms.map((rc) => (
                      <button
                        key={rc}
                        type="button"
                        onClick={() => setRoomCode(rc)}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          roomCode.toUpperCase() === rc
                            ? "bg-teal-600 text-white"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        }`}
                      >
                        {rc}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Room-Specific Password
                </label>
                <input
                  type="password"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="Enter room verification password"
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sharing Type
                </label>
                <select
                  value={sharingType}
                  onChange={(e) => setSharingType(e.target.value as SharingType)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="single">Single</option>
                  <option value="double">Double</option>
                  <option value="triple">Triple</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Spaciousness (1–5)
                </label>
                <select
                  value={spaciousnessRating}
                  onChange={(e) => setSpaciousnessRating(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ambience (1–5)
                </label>
                <select
                  value={ambienceRating}
                  onChange={(e) => setAmbienceRating(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Windows
                </label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={windowCount}
                  onChange={(e) => setWindowCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Lights
                </label>
                <select
                  value={lightCondition}
                  onChange={(e) => setLightCondition(e.target.value as ConditionLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900"
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Fans
                </label>
                <select
                  value={fanCondition}
                  onChange={(e) => setFanCondition(e.target.value as ConditionLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900"
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Wi-Fi Quality
                </label>
                <select
                  value={wifiQuality}
                  onChange={(e) => setWifiQuality(e.target.value as ConditionLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900"
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Would you recommend this room?
              </label>
              <div className="mt-1.5 flex gap-2">
                {(["yes", "maybe", "no"] as RecommendationChoice[]).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setRecommendation(choice)}
                    className={`rounded-xl border px-4 py-1.5 text-xs font-semibold capitalize transition ${
                      recommendation === choice
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Additional Remarks
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                maxLength={2000}
                placeholder="Share helpful details about ventilation, noise, sunlight, storage, or study desk setup..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Room Photographs (optional, up to 5 images · JPEG/PNG/WebP · max 5 MB each)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />
              {photos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {photos.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                    >
                      {file.name}
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        className="text-rose-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {submitting ? "Verifying & Saving..." : "Submit Verified Review"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
