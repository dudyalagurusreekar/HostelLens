import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IRoomPhoto extends Document {
  roomId: number;
  roomCode: string;
  reviewId?: mongoose.Types.ObjectId;
  studentId: number;
  originalName: string;
  storedFilename: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  url: string;
  caption?: string;
  isDemo: boolean;
  createdAt: Date;
}

const RoomPhotoSchema = new Schema<IRoomPhoto>(
  {
    roomId: { type: Number, required: true, index: true },
    roomCode: { type: String, required: true, index: true, uppercase: true, trim: true },
    reviewId: { type: Schema.Types.ObjectId, ref: "RoomReview", index: true },
    studentId: { type: Number, required: true, index: true },
    originalName: { type: String, required: true, maxlength: 255 },
    storedFilename: { type: String, required: true, unique: true },
    mimeType: {
      type: String,
      enum: ["image/jpeg", "image/png", "image/webp"],
      required: true,
    },
    sizeBytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
    url: { type: String, required: true },
    caption: { type: String, maxlength: 200 },
    isDemo: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "room_photos",
  }
);

RoomPhotoSchema.index({ roomCode: 1, createdAt: -1 });

export const RoomPhoto: Model<IRoomPhoto> =
  mongoose.models.RoomPhoto ||
  mongoose.model<IRoomPhoto>("RoomPhoto", RoomPhotoSchema);
