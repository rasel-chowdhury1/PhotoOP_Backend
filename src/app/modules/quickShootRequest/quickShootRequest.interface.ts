import { Types } from "mongoose";
import { specialties } from "../user/user.constants";
import { DurationUnit } from "../package/package.interface";

export type QuickShootType = (typeof specialties)[number];

export enum QuickShootTargetType {
  ALL = "all",
  SPECIFIC = "specific",
}

export enum QuickShootTimePreference {
  FLEXIBLE = "flexible",
  MORNING = "morning",
  AFTERNOON = "afternoon",
  EVENING = "evening",
}

export enum QuickShootRequestStatus {
  OPEN = "OPEN",
  OFFER_SELECTED = "OFFER_SELECTED",
  PAYMENT_PENDING = "PAYMENT_PENDING",
  CONFIRMED = "CONFIRMED",
  CANCELLED = "CANCELLED",
  EXPIRED = "EXPIRED",
}

// statuses a request can still be cancelled from — see quickShootRequest.service.ts's cancelQuickShootRequest
export const CANCELLABLE_REQUEST_STATUSES = [
  QuickShootRequestStatus.OPEN,
  QuickShootRequestStatus.OFFER_SELECTED,
  QuickShootRequestStatus.PAYMENT_PENDING,
];

export enum QuickShootOfferStatus {
  PENDING = "PENDING",
  SELECTED = "SELECTED",
  REJECTED = "REJECTED",
  WITHDRAWN = "WITHDRAWN",
}

export interface IQuickShootBudget {
  min: number;
  max: number;
}

export interface IQuickShootRequest {
  userId: Types.ObjectId | string;
  requestNumber: string;
  targetType: QuickShootTargetType;
  snapperId?: Types.ObjectId | string | null;
  title: string;
  type: QuickShootType;
  details: string;
  budget: IQuickShootBudget;
  location: string;
  date: Date;
  timePreference: QuickShootTimePreference;
  status: QuickShootRequestStatus;
  selectedOfferId?: Types.ObjectId | string | null;
  bookingId?: Types.ObjectId | string | null;
  cancellationReason?: string | null;
  cancelledBy?: Types.ObjectId | string | null;
  cancelledAt?: Date | null;
  isDeleted: boolean;
}

export interface IQuickShootOffer {
  requestId: Types.ObjectId | string;
  snapperId: Types.ObjectId | string;
  price: number;
  estimatedDurationValue: number;
  estimatedDurationUnit: DurationUnit;
  whyRightFit: string;
  status: QuickShootOfferStatus;
}

export interface ICreateQuickShootRequestPayload {
  userId: string;
  targetType: QuickShootTargetType;
  snapperId?: string;
  title: string;
  type: QuickShootType;
  details: string;
  budget: IQuickShootBudget;
  location: string;
  date: Date | string;
  timePreference: QuickShootTimePreference;
}

export interface ISubmitQuickShootOfferPayload {
  requestId: string;
  snapperId: string;
  price: number;
  estimatedDurationValue: number;
  estimatedDurationUnit: DurationUnit;
  whyRightFit: string;
}
