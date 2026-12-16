"use client";

import { useState } from "react";
import type { FloorData, FloorPlanMeta, RoomMapItem } from "@/types/hostel";

interface FloorPlanSvgProps {
  floor: FloorData;
  meta: FloorPlanMeta;
  selectedRoomCode: string | null;
  searchQuery: string;
  onSelectRoom: (room: RoomMapItem) => void;
}

function getRoomColors(room: RoomMapItem, isSelected: boolean, isSearchMatch: boolean) {
  if (room.roomType === "bathroom") {
    return {
      fill: isSelected ? "#cbd5e1" : "#e2e8f0",
      stroke: isSelected ? "#0f172a" : "#475569",
      text: "#1e293b",
      badgeFill: "#64748b",
      badgeText: "#ffffff",
    };
  }

  if (!room.isActive) {
    return {
      fill: "#f1f5f9",
      stroke: "#cbd5e1",
      text: "#94a3b8",
      badgeFill: "#cbd5e1",
      badgeText: "#475569",
    };
  }

  let fill = "#ffffff";
  let stroke = "#64748b";
  let text = "#0f172a";
  let badgeFill = "#e2e8f0";
  let badgeText = "#334155";

  if (room.reviewCount > 0 && room.avgRating !== null) {
    if (room.avgRating >= 4.0) {
      fill = "#d1fae5";
      stroke = "#059669";
      text = "#064e3b";
      badgeFill = "#059669";
      badgeText = "#ffffff";
    } else if (room.avgRating >= 3.0) {
      fill = "#fef3c7";
      stroke = "#d97706";
      text = "#78350f";
      badgeFill = "#d97706";
      badgeText = "#ffffff";
    } else {
      fill = "#ffe4e6";
      stroke = "#e11d48";
      text = "#881337";
      badgeFill = "#e11d48";
      badgeText = "#ffffff";
    }
  }

  if (isSearchMatch) {
    stroke = "#2563eb";
  }
  if (isSelected) {
    stroke = "#0f766e";
  }

  return { fill, stroke, text, badgeFill, badgeText };
}

export function FloorPlanSvg({
  floor,
  meta,
  selectedRoomCode,
  searchQuery,
  onSelectRoom,
}: FloorPlanSvgProps) {
  const [zoom, setZoom] = useState(1);
  const [hoveredRoom, setHoveredRoom] = useState<RoomMapItem | null>(null);

  const normalizedQuery = searchQuery.trim().toUpperCase();
  const vbW = meta.viewBox.width;
  const vbH = meta.viewBox.height;

  const zoomOut = () => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))));
  const zoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))));
  const resetZoom = () => setZoom(1);

  const outerRing = meta.blocks.find((b) => b.id === "west");
  const courtyards = meta.courtyards ?? [];
  const corridor = meta.corridor;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">{floor.name}</h2>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700 border border-teal-200">
              {floor.rooms.filter((r) => r.roomType === "room").length} rooms ·{" "}
              {floor.rooms.filter((r) => r.roomType === "bathroom").length} bathrooms
            </span>
          </div>
          {floor.description && (
            <p className="text-xs text-slate-500 mt-0.5">{floor.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={zoomOut}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            aria-label="Zoom out floor plan"
          >
            −
          </button>
          <span className="min-w-[46px] text-center text-xs font-medium text-slate-600 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            aria-label="Zoom in floor plan"
          >
            +
          </button>
          <button
            type="button"
            onClick={resetZoom}
            className="ml-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-slate-100 bg-white px-4 py-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-slate-400 bg-white" />
          Unreviewed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-emerald-600 bg-emerald-100" />
          4.0+ High
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-amber-600 bg-amber-100" />
          3.0–3.9 Moderate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-rose-600 bg-rose-100" />
          &lt;3.0 Low
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-slate-600 bg-slate-200" />
          Corner Bathrooms (NE / SE)
        </span>
        <span className="ml-auto text-[11px] text-slate-400">
          Badge: 1S / 2S / 3S sharing
        </span>
      </div>

      {/* Interactive Zoomable SVG Viewport */}
      <div className="relative overflow-auto bg-slate-100/80 p-3 sm:p-4 max-h-[72vh]">
        <div
          style={{
            width: `${Math.round(zoom * 100)}%`,
            minWidth: "620px",
          }}
          className="mx-auto transition-[width] duration-150 ease-out"
        >
          <svg
            viewBox={`0 0 ${vbW} ${vbH}`}
            className="w-full h-auto select-none drop-shadow-xs"
            role="img"
            aria-label={`Interactive floor plan for ${floor.name}`}
          >
            {/* Outer Building Perimeter Shell */}
            {outerRing && (
              <rect
                x={outerRing.x}
                y={outerRing.y}
                width={outerRing.width}
                height={outerRing.height}
                rx={14}
                fill="#f8fafc"
                stroke="#94a3b8"
                strokeWidth={2.5}
              />
            )}

            {/* Inner Perimeter Corridor Shading */}
            <rect
              x={136}
              y={124}
              width={847}
              height={672}
              rx={8}
              fill="#eef2f7"
              stroke="#cbd5e1"
              strokeDasharray="6 4"
              strokeWidth={1.5}
            />

            {/* Upper & Lower Open Courtyards */}
            {courtyards.map((cy) => (
              <g key={cy.id ?? cy.label}>
                <rect
                  x={cy.x}
                  y={cy.y}
                  width={cy.width}
                  height={cy.height}
                  rx={12}
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth={2}
                />
                <text
                  x={cy.x + cy.width / 2}
                  y={cy.y + cy.height / 2 + 4}
                  textAnchor="middle"
                  className="fill-slate-400 text-[15px] font-semibold tracking-widest uppercase"
                >
                  {cy.label}
                </text>
              </g>
            ))}

            {/* Central Connecting Corridor */}
            {corridor && (
              <g>
                <rect
                  x={corridor.x}
                  y={corridor.y}
                  width={corridor.width}
                  height={corridor.height}
                  rx={4}
                  fill="#e0e7ff"
                  stroke="#a5b4fc"
                  strokeWidth={1.2}
                />
                <text
                  x={corridor.x + corridor.width / 2}
                  y={corridor.y + corridor.height / 2 + 4}
                  textAnchor="middle"
                  className="fill-indigo-700 text-[11px] font-bold tracking-widest uppercase"
                >
                  {corridor.label}
                </text>
              </g>
            )}

            {/* Individual Room & Bathroom Positions */}
            {floor.rooms.map((room) => {
              const isSelected = selectedRoomCode === room.roomCode;
              const isSearchMatch =
                normalizedQuery.length > 0 &&
                (room.roomNumber.toUpperCase().includes(normalizedQuery) ||
                  room.roomCode.toUpperCase().includes(normalizedQuery));
              const colors = getRoomColors(room, isSelected, isSearchMatch);
              const isHorizontalTile = room.height < 52;

              return (
                <g
                  key={room.roomCode}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectRoom(room)}
                  onMouseEnter={() => setHoveredRoom(room)}
                  onMouseLeave={() => setHoveredRoom(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectRoom(room);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                  aria-label={
                    room.roomType === "bathroom"
                      ? `Bathroom ${room.roomNumber}`
                      : `Room ${room.roomNumber}, ${room.sharingCapacity}-sharing`
                  }
                >
                  <rect
                    x={room.x}
                    y={room.y}
                    width={room.width}
                    height={room.height}
                    rx={5}
                    fill={colors.fill}
                    stroke={colors.stroke}
                    strokeWidth={isSelected ? 3 : isSearchMatch ? 2.5 : 1.5}
                  />

                  {isSelected && (
                    <rect
                      x={room.x - 3}
                      y={room.y - 3}
                      width={room.width + 6}
                      height={room.height + 6}
                      rx={7}
                      fill="none"
                      stroke="#0d9488"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                    />
                  )}

                  {isHorizontalTile ? (
                    <>
                      <text
                        x={room.x + 26}
                        y={room.y + room.height / 2 + 4}
                        textAnchor="middle"
                        fill={colors.text}
                        className="text-[11px] font-bold pointer-events-none"
                      >
                        {room.roomNumber}
                      </text>
                      <g className="pointer-events-none">
                        <rect
                          x={room.x + room.width - 30}
                          y={room.y + room.height / 2 - 8}
                          width={24}
                          height={16}
                          rx={4}
                          fill={colors.badgeFill}
                        />
                        <text
                          x={room.x + room.width - 18}
                          y={room.y + room.height / 2 + 3.5}
                          textAnchor="middle"
                          fill={colors.badgeText}
                          className="text-[9px] font-semibold"
                        >
                          {room.roomType === "bathroom"
                            ? "WC"
                            : `${room.sharingCapacity}S`}
                        </text>
                      </g>
                    </>
                  ) : (
                    <>
                      <text
                        x={room.x + room.width / 2}
                        y={room.y + room.height / 2 - 4}
                        textAnchor="middle"
                        fill={colors.text}
                        className="text-[12px] font-bold pointer-events-none"
                      >
                        {room.roomNumber}
                      </text>
                      <g className="pointer-events-none">
                        <rect
                          x={room.x + room.width / 2 - 17}
                          y={room.y + room.height / 2 + 4}
                          width={34}
                          height={16}
                          rx={4}
                          fill={colors.badgeFill}
                        />
                        <text
                          x={room.x + room.width / 2}
                          y={room.y + room.height / 2 + 15.5}
                          textAnchor="middle"
                          fill={colors.badgeText}
                          className="text-[9px] font-semibold"
                        >
                          {room.roomType === "bathroom"
                            ? "BATH"
                            : `${room.sharingCapacity}S`}
                        </text>
                      </g>
                    </>
                  )}

                  {room.roomType === "room" && room.reviewCount > 0 && (
                    <circle
                      cx={room.x + room.width - 6}
                      cy={room.y + 6}
                      r={3.5}
                      fill={colors.stroke}
                      className="pointer-events-none"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Live Hover Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
        {hoveredRoom ? (
          <>
            <span className="font-medium text-slate-900">
              {hoveredRoom.roomType === "bathroom"
                ? `Shared Bathroom ${hoveredRoom.roomNumber}`
                : `Room ${hoveredRoom.roomNumber} (${hoveredRoom.roomCode})`}
              {" · "}
              <span>{hoveredRoom.zoneName.replace(/-/g, " ")}</span>
            </span>
            <span>
              {hoveredRoom.roomType === "bathroom"
                ? "Non-residential utility corner"
                : hoveredRoom.reviewCount > 0
                  ? `${hoveredRoom.sharingCapacity}-sharing · ★ ${hoveredRoom.avgRating} (${hoveredRoom.reviewCount} review${hoveredRoom.reviewCount === 1 ? "" : "s"})`
                  : `${hoveredRoom.sharingCapacity}-sharing · No reviews yet`}
            </span>
          </>
        ) : (
          <>
            <span>Click any room tile on the floor plan to inspect ratings, facilities, and photos.</span>
            <span className="text-slate-400">Courtyard ring + central corridor · configurable</span>
          </>
        )}
      </div>
    </div>
  );
}
