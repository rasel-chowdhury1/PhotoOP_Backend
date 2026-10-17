import { z } from "zod";
import { specialties } from "../user/user.constants";
import { DurationUnit } from "../package/package.interface";
import { QuickShootTargetType, QuickShootTimePreference } from "./quickShootRequest.interface";

const createQuickShootRequestValidationSchema = z.object({
  body: z
    .object({
      targetType: z.nativeEnum(QuickShootTargetType, { required_error: "targetType is required" }),
      snapperId: z.string().optional(),
      title: z.string({ required_error: "title is required" }).trim().min(1).max(150),
      type: z.enum(specialties, { required_error: "type is required" }),
      details: z.string({ required_error: "details is required" }).trim().min(1).max(2000),
      budget: z.object({
        min: z.coerce.number({ required_error: "budget.min is required" }).min(0),
        max: z.coerce.number({ required_error: "budget.max is required" }).min(0),
      }),
      location: z.string({ required_error: "location is required" }).trim().min(1),
      date: z.coerce.date({ required_error: "date is required" }),
      timePreference: z.nativeEnum(QuickShootTimePreference, {
        required_error: "timePreference is required",
      }),
    })
    .refine((data) => data.budget.min <= data.budget.max, {
      message: "budget.min must be less than or equal to budget.max",
      path: ["budget", "max"],
    })
    .refine((data) => data.targetType !== QuickShootTargetType.SPECIFIC || !!data.snapperId, {
      message: "snapperId is required when targetType is specific",
      path: ["snapperId"],
    })
    .refine((data) => data.date.getTime() > Date.now(), {
      message: "date must be in the future",
      path: ["date"],
    }),
});

const submitQuickShootOfferValidationSchema = z.object({
  body: z.object({
    price: z.coerce.number({ required_error: "price is required" }).min(0),
    estimatedDurationValue: z.coerce
      .number({ required_error: "estimatedDurationValue is required" })
      .min(1),
    estimatedDurationUnit: z.nativeEnum(DurationUnit, {
      required_error: "estimatedDurationUnit is required",
    }),
    whyRightFit: z.string({ required_error: "whyRightFit is required" }).trim().min(1).max(1000),
  }),
});

const selectQuickShootOfferValidationSchema = z.object({
  body: z.object({
    offerId: z.string({ required_error: "offerId is required" }),
  }),
});

const cancelQuickShootRequestValidationSchema = z.object({
  body: z.object({
    cancellationReason: z.string().trim().max(500).optional(),
  }),
});

export const quickShootRequestValidation = {
  createQuickShootRequestValidationSchema,
  submitQuickShootOfferValidationSchema,
  selectQuickShootOfferValidationSchema,
  cancelQuickShootRequestValidationSchema,
};
