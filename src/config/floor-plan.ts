import {
  FLOOR_PLAN_META,
  buildFloorPositions,
  buildAllFloorPlans,
  type FloorPlanPosition,
  type BlockName,
  type RoomType,
} from "./floor-plan-data.mjs";

export {
  FLOOR_PLAN_META,
  buildFloorPositions,
  buildAllFloorPlans,
  type FloorPlanPosition,
  type BlockName,
  type RoomType,
};

export function getPositionMapByCode(): Map<string, FloorPlanPosition> {
  const map = new Map<string, FloorPlanPosition>();
  for (const floor of buildAllFloorPlans()) {
    for (const pos of floor.positions) {
      map.set(pos.roomCode, pos);
    }
  }
  return map;
}
