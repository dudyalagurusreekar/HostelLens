export type BlockName = "west" | "connector" | "east";
export type RoomType = "room" | "bathroom";

export interface FloorPlanPosition {
  roomCode: string;
  floorNumber: number;
  roomNumber: string;
  blockName: BlockName;
  zoneName: string;
  positionIndex: number;
  roomType: RoomType;
  sharingCapacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloorMeta {
  floorNumber: number;
  name: string;
  description: string;
}

export interface FloorPlanBlockMeta {
  id: BlockName;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloorPlanRegion {
  id?: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloorPlanMeta {
  isTemplateLayout: boolean;
  templateNote: string;
  viewBox: { width: number; height: number };
  positionsPerFloor: number;
  blocks: FloorPlanBlockMeta[];
  courtyards?: FloorPlanRegion[];
  corridor?: FloorPlanRegion;
  floors: FloorMeta[];
}

export declare const FLOOR_PLAN_META: FloorPlanMeta;
export declare function buildFloorPositions(floorNumber: number): FloorPlanPosition[];
export declare function buildAllFloorPlans(): Array<FloorMeta & { positions: FloorPlanPosition[] }>;
