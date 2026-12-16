import mongoose, { Schema, type Document, type Model } from "mongoose";

export type SharingType = "single" | "double" | "triple";
export type ConditionLevel = "excellent" | "good" | "average" | "poor";
export type RecommendationChoice = "yes" | "no" | "maybe";

export interface ReviewPhotoRef {
  photoId: mongoose.Types.ObjectId;
  url: string;
  caption?: string;
}

export interface IRoomReview extends Document {
  roomId: number;
  roomCode: string;
  floorNumber: number;
  roomNumber: string;
  studentId: number;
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
  photos: ReviewPhotoRef[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ReviewPhotoRefSchema = new Schema<ReviewPhotoRef>(
  {
    photoId: { type: Schema.Types.ObjectId, ref: "RoomPhoto", required: true },
    url: { type: String, required: true },
    caption: { type: String, maxlength: 200 },
  },
  { _id: false }
);

const RoomReviewSchema = new Schema<IRoomReview>(
  {
    roomId: { type: Number, required: true, index: true },
    roomCode: { type: String, required: true, index: true, uppercase: true, trim: true },
    floorNumber: { type: Number, required: true, index: true },
    roomNumber: { type: String, required: true, trim: true },
    studentId: { type: Number, required: true, index: true },
    studentUsn: { type: String, required: true, uppercase: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    sharingType: {
      type: String,
      enum: ["single", "double", "triple"],
      required: true,
    },
    spaciousnessRating: { type: Number, required: true, min: 1, max: 5 },
    ambienceRating: { type: Number, required: true, min: 1, max: 5 },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    windowCount: { type: Number, required: true, min: 0, max: 6 },
    lightCondition: {
      type: String,
      enum: ["excellent", "good", "average", "poor"],
      required: true,
    },
    fanCondition: {
      type: String,
      enum: ["excellent", "good", "average", "poor"],
      required: true,
    },
    wifiQuality: {
      type: String,
      enum: ["excellent", "good", "average", "poor"],
      required: true,
    },
    recommendation: {
      type: String,
      enum: ["yes", "no", "maybe"],
      required: true,
    },
    remarks: { type: String, default: "", maxlength: 2000, trim: true },
    photos: { type: [ReviewPhotoRefSchema], default: [] },
    isDemo: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    collection: "room_reviews",
  }
);

RoomReviewSchema.index({ roomCode: 1, createdAt: -1 });
RoomReviewSchema.index({ roomId: 1, createdAt: -1 });
RoomReviewSchema.index({ studentId: 1, roomId: 1 });

export const RoomReview: Model<IRoomReview> =
  mongoose.models.RoomReview ||
  mongoose.model<IRoomReview>("RoomReview", RoomReviewSchema);
