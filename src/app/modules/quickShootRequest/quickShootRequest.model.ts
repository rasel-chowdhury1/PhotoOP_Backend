import { Schema, model } from "mongoose";
import { specialties } from "../user/user.constants";
import {
  QuickShootRequestStatus,
  QuickShootTargetType,
  QuickShootTimePreference,
} from "./quickShootRequest.interface";

const QuickShootBudgetSchema = new Schema(
  {
    min: {
      type: Number,
      required: true,
      min: 0,
    },
    max: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
  }
);

const QuickShootRequestSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    requestNumber: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },

    targetType: {
      type: String,
      enum: Object.values(QuickShootTargetType),
      required: true,
      index: true,
    },

    // required (by the service layer, not the schema) only when targetType = "specific"
    snapperId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    type: {
      type: String,
      enum: specialties,
      required: true,
    },

    details: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    budget: {
      type: QuickShootBudgetSchema,
      required: true,
    },

    location: {
      type: String,
      required: true,
      trim: true,
    },

    date: {
      type: Date,
      required: true,
      index: true,
    },

    timePreference: {
      type: String,
      enum: Object.values(QuickShootTimePreference),
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(QuickShootRequestStatus),
      default: QuickShootRequestStatus.OPEN,
      index: true,
    },

    selectedOfferId: {
      type: Schema.Types.ObjectId,
      ref: "QuickShootOffer",
      default: null,
    },

    // set once CONFIRMED — the Booking created from the selected offer's payment
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    cancellationReason: {
      type: String,
      default: null,
    },

    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

QuickShootRequestSchema.index({ status: 1, targetType: 1 });

export default model("QuickShootRequest", QuickShootRequestSchema);
