/** Profile document keyed by (userId, roleType). One doc per role per user. */
import mongoose from "mongoose";

import type { EndUserRole } from "@kaufbau/shared-types";

export interface IProfile {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  roleType: EndUserRole;
  data: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const profileSchema = new mongoose.Schema<IProfile>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User", index: true },
    roleType: {
      type: String,
      enum: ["buyer", "seller", "renter", "landlord"],
      required: true,
    },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

profileSchema.index({ userId: 1, roleType: 1 }, { unique: true });

export const Profile = mongoose.model<IProfile>("Profile", profileSchema);
