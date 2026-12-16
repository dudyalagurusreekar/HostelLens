// Configurable floor plan layout data for HostelLens.
// Architectural layout based on the user's courtyard sketch:
// - Outer rectangular perimeter ring (Top, Right, Bottom, Left)
// - Two inner open courtyards (Upper Courtyard & Lower Courtyard)
// - Central double-row wing with a horizontal connecting corridor between them
// - Top-right and bottom-right corner positions designated as bathrooms
// - 72 positions per floor (70 bedrooms + 2 corner bathrooms) across 3 floors

export const FLOOR_PLAN_META = {
  isTemplateLayout: true,
  templateNote:
    "Courtyard & central-corridor layout (72 positions/floor: 70 rooms + top-right & bottom-right bathrooms). Adjust coordinates or room numbering in src/config/floor-plan-data.mjs.",
  viewBox: { width: 1120, height: 920 },
  positionsPerFloor: 72,
  blocks: [
    { id: "west", label: "Outer Perimeter Ring", x: 40, y: 40, width: 1040, height: 840 },
    { id: "connector", label: "Central Connecting Wing", x: 158, y: 374, width: 804, height: 172 },
    { id: "east", label: "Inner Courtyards", x: 167, y: 148, width: 785, height: 624 },
  ],
  courtyards: [
    { id: "upper", label: "Upper Courtyard", x: 167, y: 148, width: 785, height: 208 },
    { id: "lower", label: "Lower Courtyard", x: 167, y: 564, width: 785, height: 208 },
  ],
  corridor: {
    label: "Central Connecting Corridor",
    x: 132,
    y: 442,
    width: 855,
    height: 36,
  },
  floors: [
    {
      floorNumber: 1,
      name: "Floor 1 (Ground)",
      description: "Ground floor perimeter ring, dual courtyards, and central corridor wing",
    },
    {
      floorNumber: 2,
      name: "Floor 2 (First)",
      description: "First upper floor with quiet courtyard-facing rooms",
    },
    {
      floorNumber: 3,
      name: "Floor 3 (Top)",
      description: "Top floor with natural skylight ventilation",
    },
  ],
};

function defaultSharingCapacity(positionIndex, roomType) {
  if (roomType === "bathroom") return 0;
  if (positionIndex % 7 === 0) return 1;
  if (positionIndex % 3 === 0) return 3;
  return 2;
}

export function buildFloorPositions(floorNumber) {
  const positions = [];
  let roomSeq = 1;
  let posIndex = 1;

  const nextRoomNum = () => `${floorNumber}${String(roomSeq++).padStart(2, "0")}`;

  const pushRoom = ({
    blockName,
    zoneName,
    x,
    y,
    width,
    height,
    roomType = "room",
    customNumber,
  }) => {
    const idx = posIndex++;
    const roomNumber = customNumber || nextRoomNum();
    const roomCode = `F${floorNumber}-${roomNumber}`;
    positions.push({
      roomCode,
      floorNumber,
      roomNumber,
      blockName,
      zoneName,
      positionIndex: idx,
      roomType,
      sharingCapacity: defaultSharingCapacity(idx, roomType),
      x,
      y,
      width,
      height,
    });
  };

  // 1. OUTER TOP ROW (12 positions: 11 rooms + Top-Right Corner Bathroom)
  for (let i = 0; i < 12; i++) {
    const isTopRightCorner = i === 11;
    pushRoom({
      blockName: i < 6 ? "west" : "east",
      zoneName: isTopRightCorner ? "corner-top-right" : "outer-top",
      x: 52 + i * 85,
      y: 48,
      width: 80,
      height: 72,
      roomType: isTopRightCorner ? "bathroom" : "room",
      customNumber: isTopRightCorner ? `B${floorNumber}-NE` : undefined,
    });
  }

  // 2. OUTER RIGHT COLUMN (14 rooms between top-right and bottom-right bathrooms)
  for (let i = 0; i < 14; i++) {
    pushRoom({
      blockName: "east",
      zoneName: "outer-right",
      x: 987,
      y: 126 + i * 48,
      width: 80,
      height: 44,
    });
  }

  // 3. OUTER BOTTOM ROW (12 positions: Bottom-Right Corner Bathroom + 11 rooms right-to-left)
  for (let i = 11; i >= 0; i--) {
    const isBottomRightCorner = i === 11;
    pushRoom({
      blockName: i < 6 ? "west" : "east",
      zoneName: isBottomRightCorner ? "corner-bottom-right" : "outer-bottom",
      x: 52 + i * 85,
      y: 800,
      width: 80,
      height: 72,
      roomType: isBottomRightCorner ? "bathroom" : "room",
      customNumber: isBottomRightCorner ? `B${floorNumber}-SE` : undefined,
    });
  }

  // 4. OUTER LEFT COLUMN (14 rooms bottom-to-top)
  for (let i = 13; i >= 0; i--) {
    pushRoom({
      blockName: "west",
      zoneName: "outer-left",
      x: 52,
      y: 126 + i * 48,
      width: 80,
      height: 44,
    });
  }

  // 5. CENTRAL DOUBLE-ROW BRIDGE (20 rooms: 10 North-facing + 10 South-facing)
  // Upper central row (facing Upper Courtyard)
  for (let i = 0; i < 10; i++) {
    pushRoom({
      blockName: "connector",
      zoneName: "central-north",
      x: 167 + i * 79,
      y: 382,
      width: 74,
      height: 56,
    });
  }

  // Lower central row (facing Lower Courtyard)
  for (let i = 0; i < 10; i++) {
    pushRoom({
      blockName: "connector",
      zoneName: "central-south",
      x: 167 + i * 79,
      y: 482,
      width: 74,
      height: 56,
    });
  }

  return positions;
}

export function buildAllFloorPlans() {
  return FLOOR_PLAN_META.floors.map((floor) => ({
    ...floor,
    positions: buildFloorPositions(floor.floorNumber),
  }));
}
