/** Mongoose model for end-users. isSuperadmin is NOT part of the roles array. */
import mongoose from "mongoose";

import type { EndUserRole } from "@kaufbau/shared-types";

export type UserStatus = "pending_verification" | "active" | "suspended" | "deleted";
export type UserLocale = "de" | "en";

export interface IUser {
  _id: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  roles: EndUserRole[];
  isSuperadmin: boolean;
  status: UserStatus;
  emailVerifiedAt?: Date;
  lastLoginAt?: Date;
  locale: UserLocale;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    roles: {
      type: [String],
      enum: ["buyer", "seller", "renter", "landlord"],
      default: [],
    },
    isSuperadmin: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["pending_verification", "active", "suspended", "deleted"],
      default: "pending_verification",
    },
    emailVerifiedAt: Date,
    lastLoginAt: Date,
    locale: { type: String, enum: ["de", "en"], default: "de" },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 });

export const User = mongoose.model<IUser>("User", userSchema);
