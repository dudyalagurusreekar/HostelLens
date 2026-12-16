export type BlockName = "west" | "connector" | "east";
export type RoomType = "room" | "bathroom";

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
  blocks: Array<{
    id: BlockName;
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
  courtyards?: FloorPlanRegion[];
  corridor?: FloorPlanRegion;
}

export type SharingType = "single" | "double" | "triple";
export type ConditionLevel = "excellent" | "good" | "average" | "poor";
export type RecommendationChoice = "yes" | "no" | "maybe";

export interface RoomMapItem {
  id: number;
  roomCode: string;
  floorNumber: number;
  roomNumber: string;
  blockName: BlockName;
  zoneName: string;
  positionIndex: number;
  roomType: RoomType;
  sharingCapacity: number;
  isActive: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  reviewCount: number;
  demoCount: number;
  avgRating: number | null;
  recommendPct: number | null;
  lastReviewedAt: string | null;
}

export interface FloorData {
  id: number;
  floorNumber: number;
  name: string;
  description: string | null;
  rooms: RoomMapItem[];
}

export interface FloorsApiResponse {
  meta: FloorPlanMeta;
  floors: FloorData[];
  warning?: string;
}

export interface RoomReviewItem {
  id: string;
  studentUsn: string;
  studentName: string;
  sharingType: SharingType;
  spaciousnessRating: number;
  ambienceRating: number;
  overallRating: number;
  windowCount: number;
  lightCondition: ConditionLevel;
  fanCondition: ConditionLevel;
  wifiQuality: ConditionLevel;
  recommendation: RecommendationChoice;
  remarks: string;
  photos: Array<{ photoId: string; url: string; caption: string }>;
  isDemo: boolean;
  createdAt: string;
}

export interface RoomDetailsResponse {
  room: {
    id: number;
    roomCode: string;
    floorNumber: number;
    floorName: string;
    roomNumber: string;
    blockName: BlockName;
    zoneName: string;
    roomType: RoomType;
    sharingCapacity: number;
    isActive: boolean;
    isAuthorizedForCurrentUser: boolean;
  };
  summary: {
    reviewCount: number;
    demoReviewCount: number;
    avgRating: number | null;
    avgSpaciousness: number | null;
    avgAmbience: number | null;
    avgWindows: number | null;
    lightCondition: string | null;
    fanCondition: string | null;
    wifiQuality: string | null;
    recommendPct: number | null;
    recommendations: { yes: number; maybe: number; no: number };
  };
  photos: Array<{
    id: string;
    url: string;
    originalName: string;
    caption: string;
    isDemo: boolean;
    createdAt: string;
  }>;
  reviews: RoomReviewItem[];
}

export interface AuthUser {
  studentId: number;
  usn: string;
  fullName: string;
  role: "student" | "admin";
  authorizedRooms: string[];
}

export interface HealthResponse {
  status: "ok" | "degraded";
  timestamp: string;
  databases: {
    mysql: {
      connected: boolean;
      database: string;
      latencyMs: number;
      tables?: Record<string, number>;
      error?: string;
    };
    mongodb: {
      connected: boolean;
      database: string;
      latencyMs: number;
      collections?: Record<string, number>;
      error?: string;
    };
  };
}
