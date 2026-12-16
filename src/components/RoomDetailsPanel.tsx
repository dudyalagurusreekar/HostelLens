"use client";

import { useState } from "react";
import type { AuthUser, RoomDetailsResponse } from "@/types/hostel";

interface RoomDetailsPanelProps {
  details: RoomDetailsResponse | null;
  loading: boolean;
  error: string | null;
  user: AuthUser | null;
  onOpenReviewModal: (roomCode: string) => void;
  onOpenLoginModal: () => void;
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}

export function RoomDetailsPanel({
  details,
  loading,
  error,
  user,
  onOpenReviewModal,
  onOpenLoginModal,
}: RoomDetailsPanelProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-1/2 rounded bg-slate-200" />
          <div className="h-4 w-1/3 rounded bg-slate-100" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="h-14 rounded-xl bg-slate-100" />
          </div>
          <div className="h-28 rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 shadow-sm">
        <p className="font-semibold">Unable to load room details</p>
        <p className="mt-1 text-xs">{error}</p>
      </div>
    );
  }

  if (!details) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700 font-bold">
          HL
        </div>
        <h3 className="mt-3 text-base font-semibold text-slate-900">
          Select a Room on the Map
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Click any room on Floor 1, 2, or 3 to inspect sharing capacity, ratings,
          facilities, photos, and verified student reviews.
        </p>
      </div>
    );
  }

  const { room, summary, photos, reviews } = details;

  if (room.roomType === "bathroom") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              Shared Utility Space
            </span>
            <h3 className="mt-2 text-xl font-bold text-slate-900">
              Bathroom {room.roomNumber}
            </h3>
            <p className="text-xs text-slate-500">
              {room.floorName} · {room.zoneName.replace(/-/g, " ")}
            </p>
          </div>
        </div>
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          This corner position is designated as a shared floor bathroom (top-right or
          bottom-right corner of the East Wing), not a student bedroom.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="border-b border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-teal-500/20 border border-teal-400/30 px-2.5 py-0.5 text-xs font-semibold text-teal-200">
                {room.sharingCapacity}-Sharing Room
              </span>
              <span className="text-xs text-slate-300">{room.roomCode}</span>
            </div>
            <h3 className="mt-2 text-2xl font-bold tracking-tight">
              Room {room.roomNumber}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {room.floorName} · <span className="capitalize">{room.blockName} Wing</span>
            </p>
          </div>

          <div className="text-right">
            <div className="text-2xl font-bold text-amber-300">
              {summary.avgRating !== null ? `★ ${summary.avgRating}` : "—"}
            </div>
            <div className="text-xs text-slate-300">
              {summary.reviewCount} review{summary.reviewCount === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        {/* Review CTA */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!user ? (
            <button
              type="button"
              onClick={onOpenLoginModal}
              className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white border border-white/20"
            >
              Sign in with USN to review
            </button>
          ) : room.isAuthorizedForCurrentUser ? (
            <button
              type="button"
              onClick={() => onOpenReviewModal(room.roomCode)}
              className="rounded-lg bg-teal-500 hover:bg-teal-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
            >
              Submit / Update Review for {room.roomNumber}
            </button>
          ) : (
            <span className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-slate-300">
              Signed in as {user.usn} (not assigned to this room)
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5 max-h-[64vh] overflow-y-auto">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <MetricCard
            label="Recommendation"
            value={summary.recommendPct !== null ? `${summary.recommendPct}% Yes` : "No data"}
          />
          <MetricCard
            label="Spaciousness"
            value={summary.avgSpaciousness !== null ? `${summary.avgSpaciousness} / 5` : "—"}
          />
          <MetricCard
            label="Ambience"
            value={summary.avgAmbience !== null ? `${summary.avgAmbience} / 5` : "—"}
          />
          <MetricCard
            label="Avg Windows"
            value={summary.avgWindows !== null ? `${summary.avgWindows}` : "—"}
          />
          <MetricCard label="Lighting" value={summary.lightCondition ?? "—"} />
          <MetricCard label="Fan / Cooling" value={summary.fanCondition ?? "—"} />
          <MetricCard label="Wi-Fi Quality" value={summary.wifiQuality ?? "—"} />
          <MetricCard
            label="Rec. Split"
            value={
              summary.reviewCount > 0
                ? `${summary.recommendations.yes}Y / ${summary.recommendations.maybe}M / ${summary.recommendations.no}N`
                : "—"
            }
          />
        </div>

        {/* Photo Gallery */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Room Photographs ({photos.length})
          </h4>
          {photos.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
              No photographs uploaded for this room yet.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxUrl(photo.url)}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={photo.originalName || `Room ${room.roomNumber} photo`}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reviews List */}
        <div>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Reviews ({reviews.length})
            </h4>
            {summary.demoReviewCount > 0 && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                Includes Demo Sample
              </span>
            )}
          </div>

          {reviews.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
              No student reviews yet for Room {room.roomNumber}. Authorized residents
              can submit the first verified review using &ldquo;Update Room&rdquo;.
            </div>
          ) : (
            <div className="mt-2 space-y-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {rev.studentName}
                      </span>
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-mono text-slate-700">
                        {rev.studentUsn}
                      </span>
                      {rev.isDemo && (
                        <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Demo Sample
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-amber-600">
                      ★ {rev.overallRating}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 capitalize">
                      {rev.sharingType} sharing
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5">
                      Space {rev.spaciousnessRating}/5
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5">
                      Ambience {rev.ambienceRating}/5
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5">
                      {rev.windowCount} window{rev.windowCount === 1 ? "" : "s"}
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 capitalize">
                      Wi-Fi: {rev.wifiQuality}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-medium capitalize ${
                        rev.recommendation === "yes"
                          ? "bg-emerald-100 text-emerald-800"
                          : rev.recommendation === "no"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Recommend: {rev.recommendation}
                    </span>
                  </div>

                  {rev.remarks && (
                    <p className="text-xs leading-relaxed text-slate-700">
                      {rev.remarks}
                    </p>
                  )}

                  {rev.photos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {rev.photos.map((p) => (
                        <button
                          key={p.photoId}
                          type="button"
                          onClick={() => setLightboxUrl(p.url)}
                          className="h-14 w-14 overflow-hidden rounded-lg border border-slate-200"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.url}
                            alt="Review photo"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="text-[10px] text-slate-400">
                    {new Date(rev.createdAt).toLocaleString()}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Simple Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Room photo enlarged"
              className="max-h-[80vh] rounded-xl object-contain shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="mt-2 w-full rounded-lg bg-white/90 py-1.5 text-xs font-semibold text-slate-900"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
