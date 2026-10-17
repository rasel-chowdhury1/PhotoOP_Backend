import { Schema, model } from "mongoose";
import { DurationUnit } from "../package/package.interface";
import { QuickShootOfferStatus } from "./quickShootRequest.interface";

const QuickShootOfferSchema = new Schema(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "QuickShootRequest",
      required: true,
      index: true,
    },

    snapperId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    estimatedDurationValue: {
      type: Number,
      required: true,
      min: 1,
    },

    estimatedDurationUnit: {
      type: String,
      enum: Object.values(DurationUnit),
      required: true,
    },

    whyRightFit: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    status: {
      type: String,
      enum: Object.values(QuickShootOfferStatus),
      default: QuickShootOfferStatus.PENDING,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

QuickShootOfferSchema.index({ requestId: 1, snapperId: 1 });
QuickShootOfferSchema.index({ requestId: 1, status: 1 });

export default model("QuickShootOffer", QuickShootOfferSchema);
