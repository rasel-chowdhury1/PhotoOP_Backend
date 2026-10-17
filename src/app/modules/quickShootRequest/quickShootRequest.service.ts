import httpStatus from "http-status";
import mongoose, { Types } from "mongoose";
import AppError from "../../error/AppError";
import QueryBuilder from "../../builder/QueryBuilder";
import { emitNotification } from "../../../socketIo";
import { User } from "../user/user.model";
import { AdminApprovalStatus, UserRole, UserStatus } from "../user/user.interface";
import Payment from "../payment/payment.model";
import { PaymentStatus as GatewayPaymentStatus } from "../payment/payment.interface";
import { paymentService } from "../payment/payment.service";
import { NotificationType } from "../notifications/notifications.interface";
import QuickShootRequest from "./quickShootRequest.model";
import QuickShootOffer from "./quickShootOffer.model";
import {
  ICreateQuickShootRequestPayload,
  ISubmitQuickShootOfferPayload,
  QuickShootOfferStatus,
  QuickShootRequestStatus,
  QuickShootTargetType,
} from "./quickShootRequest.interface";

const generateRequestNumber = () =>
  `QSR-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

// the one definition of "eligible snapper" for this feature, reused verbatim from
// snapperProfile.service.ts's getVerifiedSnappers filter
const ELIGIBLE_SNAPPER_FILTER = {
  role: UserRole.SNAPPER,
  adminApproval: AdminApprovalStatus.APPROVED,
  status: UserStatus.ACTIVE,
};

const assertEligibleSnapper = async (snapperId: string) => {
  const snapper = await User.findOne({ _id: snapperId, ...ELIGIBLE_SNAPPER_FILTER });
  if (!snapper) {
    throw new AppError(httpStatus.BAD_REQUEST, "Snapper is not eligible for this request");
  }
  return snapper;
};

const getEligibleSnapperIds = async (): Promise<string[]> => {
  const ids = await User.find(ELIGIBLE_SNAPPER_FILTER).distinct("_id");
  return ids.map((id) => String(id));
};

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

const createQuickShootRequest = async (payload: ICreateQuickShootRequestPayload) => {
  if (payload.targetType === QuickShootTargetType.SPECIFIC) {
    if (!payload.snapperId) {
      throw new AppError(httpStatus.BAD_REQUEST, "snapperId is required when targetType is specific");
    }
    await assertEligibleSnapper(payload.snapperId);
  }

  const request = await QuickShootRequest.create({
    userId: payload.userId,
    requestNumber: generateRequestNumber(),
    targetType: payload.targetType,
    snapperId: payload.targetType === QuickShootTargetType.SPECIFIC ? payload.snapperId : null,
    title: payload.title,
    type: payload.type,
    details: payload.details,
    budget: payload.budget,
    location: payload.location,
    date: payload.date,
    timePreference: payload.timePreference,
    status: QuickShootRequestStatus.OPEN,
  });

  notifyEligibleSnappersOfNewRequest(request).catch((error) => {
    console.error("Failed to notify snappers of new Quick Shoot request:", error);
  });

  return request;
};

const notifyEligibleSnappersOfNewRequest = async (request: InstanceType<typeof QuickShootRequest>) => {
  const receiverIds =
    request.targetType === QuickShootTargetType.SPECIFIC && request.snapperId
      ? [String(request.snapperId)]
      : await getEligibleSnapperIds();

  const text = `New Quick Shoot request "${request.title}" (${request.requestNumber}) is available${
    request.targetType === QuickShootTargetType.SPECIFIC ? " for you" : ""
  }.`;

  await Promise.all(
    receiverIds.map((receiverId) =>
      emitNotification({
        userId: request.userId as Types.ObjectId,
        receiverId,
        userMsg: { image: "", text, photos: [] },
        type: NotificationType.QUICK_SHOOT_REQUEST_AVAILABLE,
      }).catch((error) => {
        console.error(`Failed to notify snapper ${receiverId} of new Quick Shoot request:`, error);
      })
    )
  );
};

// ---------------------------------------------------------------------------
// Listing / detail
// ---------------------------------------------------------------------------

const getMyQuickShootRequests = async (userId: string, query: Record<string, unknown>) => {
  const requestQuery = new QueryBuilder(
    QuickShootRequest.find({ userId, isDeleted: false }),
    query
  )
    .search(["title", "details", "requestNumber"])
    .filter()
    .sort()
    .paginate()
    .fields();

  const result = await requestQuery.modelQuery;
  const meta = await requestQuery.countTotal();
  return { meta, result };
};

const getAvailableQuickShootRequestsForSnapper = async (
  snapperId: string,
  query: Record<string, unknown>
) => {
  const requestQuery = new QueryBuilder(
    QuickShootRequest.find({
      isDeleted: false,
      status: QuickShootRequestStatus.OPEN,
      $or: [{ targetType: QuickShootTargetType.ALL }, { targetType: QuickShootTargetType.SPECIFIC, snapperId }],
    }),
    query
  )
    .search(["title", "details", "requestNumber"])
    .filter()
    .sort()
    .paginate()
    .fields();

  const result = await requestQuery.modelQuery;
  const meta = await requestQuery.countTotal();
  return { meta, result };
};

const getAllQuickShootRequestsForAdmin = async (query: Record<string, unknown>) => {
  const requestQuery = new QueryBuilder(QuickShootRequest.find({ isDeleted: false }), query)
    .search(["title", "details", "requestNumber"])
    .filter()
    .sort()
    .paginate()
    .fields();

  const result = await requestQuery.modelQuery;
  const meta = await requestQuery.countTotal();
  return { meta, result };
};

const getQuickShootRequestById = async (
  id: string,
  requesterId: string,
  role: "user" | "snapper" | "admin"
) => {
  const request = await QuickShootRequest.findOne({ _id: id, isDeleted: false });
  if (!request) {
    throw new AppError(httpStatus.NOT_FOUND, "Quick Shoot request not found");
  }

  if (role === "admin") {
    return request;
  }

  const isOwner = String(request.userId) === String(requesterId);
  if (role === "user") {
    if (!isOwner) {
      throw new AppError(httpStatus.FORBIDDEN, "You do not have access to this request");
    }
    return request;
  }

  // role === "snapper"
  const isTargetedSnapper =
    request.targetType === QuickShootTargetType.SPECIFIC &&
    String(request.snapperId) === String(requesterId);

  if (isTargetedSnapper) {
    return request;
  }

  if (request.targetType === QuickShootTargetType.ALL) {
    await assertEligibleSnapper(requesterId);
    return request;
  }

  throw new AppError(httpStatus.FORBIDDEN, "You do not have access to this request");
};

const getQuickShootRequestOffers = async (id: string, customerUserId: string) => {

  console.log("id =>>> ", {id, customerUserId})
  const request = await QuickShootRequest.findOne({ _id: id, isDeleted: false });
  if (!request) {
    throw new AppError(httpStatus.NOT_FOUND, "Quick Shoot request not found");
  }

  if (String(request.userId) !== String(customerUserId)) {
    throw new AppError(httpStatus.FORBIDDEN, "You do not have access to this request's offers");
  }

  return QuickShootOffer.find({ requestId: id }).populate(
    "snapperId",
    "fullName profileImage averageRating totalReview"
  );
};

const getMyQuickShootOffers = async (snapperId: string, query: Record<string, unknown>) => {
  const offerQuery = new QueryBuilder(
    QuickShootOffer.find({ snapperId }).populate(
      "requestId",
      "requestNumber title type status date location budget"
    ),
    query
  )
    .filter()
    .sort()
    .paginate()
    .fields();

  const result = await offerQuery.modelQuery;
  const meta = await offerQuery.countTotal();
  return { meta, result };
};

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

const submitQuickShootOffer = async (payload: ISubmitQuickShootOfferPayload) => {
  const request = await QuickShootRequest.findOne({ _id: payload.requestId, isDeleted: false });
  if (!request) {
    throw new AppError(httpStatus.NOT_FOUND, "Quick Shoot request not found");
  }

  if (request.status !== QuickShootRequestStatus.OPEN) {
    throw new AppError(httpStatus.BAD_REQUEST, "Request is no longer accepting offers");
  }

  if (request.targetType === QuickShootTargetType.SPECIFIC) {
    if (String(request.snapperId) !== String(payload.snapperId)) {
      throw new AppError(httpStatus.FORBIDDEN, "Snapper is not eligible for this request");
    }
  } else {
    await assertEligibleSnapper(payload.snapperId);
  }

  const existingPendingOffer = await QuickShootOffer.findOne({
    requestId: payload.requestId,
    snapperId: payload.snapperId,
    status: QuickShootOfferStatus.PENDING,
  });
  if (existingPendingOffer) {
    throw new AppError(
      httpStatus.CONFLICT,
      "You already have a pending offer for this request. Withdraw it before submitting a new one."
    );
  }

  const offer = await QuickShootOffer.create({
    requestId: payload.requestId,
    snapperId: payload.snapperId,
    price: payload.price,
    estimatedDurationValue: payload.estimatedDurationValue,
    estimatedDurationUnit: payload.estimatedDurationUnit,
    whyRightFit: payload.whyRightFit,
    status: QuickShootOfferStatus.PENDING,
  });

  emitNotification({
    userId: payload.snapperId as unknown as Types.ObjectId,
    receiverId: request.userId as Types.ObjectId,
    userMsg: {
      image: "",
      text: `New offer received for your Quick Shoot request "${request.title}" (${request.requestNumber}).`,
      photos: [],
    },
    type: NotificationType.QUICK_SHOOT_OFFER_RECEIVED,
  }).catch((error) => {
    console.error("Failed to notify request owner of new Quick Shoot offer:", error);
  });

  return offer;
};

const withdrawQuickShootOffer = async (requestId: string, offerId: string, snapperId: string) => {
  const offer = await QuickShootOffer.findOne({ _id: offerId, requestId });
  if (!offer) {
    throw new AppError(httpStatus.NOT_FOUND, "Offer not found");
  }

  if (String(offer.snapperId) !== String(snapperId)) {
    throw new AppError(httpStatus.FORBIDDEN, "You can only withdraw your own offer");
  }

  if (offer.status !== QuickShootOfferStatus.PENDING) {
    throw new AppError(httpStatus.BAD_REQUEST, "Only a pending offer can be withdrawn");
  }

  offer.status = QuickShootOfferStatus.WITHDRAWN;
  await offer.save();

  return offer;
};

// ---------------------------------------------------------------------------
// Select offer (concurrency-safe) + immediate checkout — one API call takes the
// request all the way from OPEN to PAYMENT_PENDING with a Stripe checkoutUrl in hand.
// ---------------------------------------------------------------------------

// compensating rollback for when Stripe session creation fails right after the offer
// was atomically selected below — reopens the request exactly like
// payment.service.ts's markPaymentFailedAndCancelBooking does for a payment that fails
// *after* reaching PAYMENT_PENDING, so the customer can simply retry select-offer.
const reopenRequestAfterCheckoutFailure = async (requestId: string, offerId: string) => {
  await QuickShootOffer.updateOne(
    { _id: offerId, status: QuickShootOfferStatus.SELECTED },
    { $set: { status: QuickShootOfferStatus.PENDING } }
  );
  await QuickShootOffer.updateMany(
    { requestId, _id: { $ne: offerId }, status: QuickShootOfferStatus.REJECTED },
    { $set: { status: QuickShootOfferStatus.PENDING } }
  );
  await QuickShootRequest.updateOne(
    { _id: requestId, status: QuickShootRequestStatus.OFFER_SELECTED },
    { $set: { status: QuickShootRequestStatus.OPEN, selectedOfferId: null } }
  );
};

const selectQuickShootOffer = async (
  requestId: string,
  offerId: string,
  customerUserId: string
) => {
  const session = await mongoose.startSession();
  let rejectedSnapperIds: string[] = [];
  let selectedSnapperId: string | null = null;
  let selectedOfferPrice: number | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let requestSnapshot: any = null;

  try {
    await session.withTransaction(async () => {
      const request = await QuickShootRequest.findOne({ _id: requestId, isDeleted: false }).session(
        session
      );
      if (!request) {
        throw new AppError(httpStatus.NOT_FOUND, "Quick Shoot request not found");
      }

      if (String(request.userId) !== String(customerUserId)) {
        throw new AppError(httpStatus.FORBIDDEN, "You do not own this request");
      }

      // the critical re-check that prevents two concurrent selections from both succeeding
      if (request.status !== QuickShootRequestStatus.OPEN) {
        throw new AppError(httpStatus.CONFLICT, "Request already has a selected offer");
      }

      const offer = await QuickShootOffer.findOne({ _id: offerId, requestId }).session(session);
      if (!offer) {
        throw new AppError(httpStatus.NOT_FOUND, "Offer not found");
      }
      if (offer.status !== QuickShootOfferStatus.PENDING) {
        throw new AppError(httpStatus.BAD_REQUEST, "Offer is no longer pending");
      }

      const siblingOffers = await QuickShootOffer.find({
        requestId,
        _id: { $ne: offerId },
        status: QuickShootOfferStatus.PENDING,
      }).session(session);
      rejectedSnapperIds = siblingOffers.map((sibling) => String(sibling.snapperId));

      offer.status = QuickShootOfferStatus.SELECTED;
      await offer.save({ session });

      await QuickShootOffer.updateMany(
        { requestId, _id: { $ne: offerId }, status: QuickShootOfferStatus.PENDING },
        { $set: { status: QuickShootOfferStatus.REJECTED } },
        { session }
      );

      // straight to PAYMENT_PENDING — OFFER_SELECTED is only ever held transiently
      // within this same request now that selection and checkout are one call
      request.status = QuickShootRequestStatus.OFFER_SELECTED;
      request.selectedOfferId = offer._id;
      await request.save({ session });

      selectedSnapperId = String(offer.snapperId);
      selectedOfferPrice = offer.price;
      requestSnapshot = request;
    });
  } finally {
    await session.endSession();
  }

  if (!requestSnapshot || selectedOfferPrice === null) {
    // unreachable — withTransaction throws before this point on any failure — but keeps
    // the return type honest for TS
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, "Failed to select offer");
  }

  let checkoutResult: { payment: unknown; checkoutUrl: string };
  try {
    checkoutResult = await paymentService.createCheckoutSessionForQuickShoot(
      { _id: requestSnapshot._id, requestNumber: requestSnapshot.requestNumber },
      { price: selectedOfferPrice },
      customerUserId
    );
  } catch (error) {
    await reopenRequestAfterCheckoutFailure(requestId, offerId);
    throw error;
  }

  requestSnapshot.status = QuickShootRequestStatus.PAYMENT_PENDING;
  await requestSnapshot.save();

  emitNotification({
    userId: customerUserId as unknown as Types.ObjectId,
    receiverId: selectedSnapperId as unknown as string,
    userMsg: {
      image: "",
      text: `Your offer for Quick Shoot request "${requestSnapshot.title}" (${requestSnapshot.requestNumber}) was selected! Awaiting customer payment.`,
      photos: [],
    },
    type: NotificationType.QUICK_SHOOT_OFFER_SELECTED,
  }).catch((error) => {
    console.error("Failed to notify selected snapper:", error);
  });

  rejectedSnapperIds.forEach((rejectedSnapperId) => {
    emitNotification({
      userId: customerUserId as unknown as Types.ObjectId,
      receiverId: rejectedSnapperId,
      userMsg: {
        image: "",
        text: `Another offer was selected for Quick Shoot request "${requestSnapshot.title}" (${requestSnapshot.requestNumber}).`,
        photos: [],
      },
      type: NotificationType.QUICK_SHOOT_OFFER_NOT_SELECTED,
    }).catch((error) => {
      console.error("Failed to notify rejected snapper:", error);
    });
  });

  return { request: requestSnapshot, ...checkoutResult };
};

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------

const cancelQuickShootRequest = async (
  requestId: string,
  customerUserId: string,
  cancellationReason?: string
) => {
  const request = await QuickShootRequest.findOne({ _id: requestId, isDeleted: false });
  if (!request) {
    throw new AppError(httpStatus.NOT_FOUND, "Quick Shoot request not found");
  }

  if (String(request.userId) !== String(customerUserId)) {
    throw new AppError(httpStatus.FORBIDDEN, "You do not own this request");
  }

  if (request.status === QuickShootRequestStatus.CONFIRMED) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "This request has already been confirmed into a booking. Please use the booking cancellation flow instead."
    );
  }
  if (request.status === QuickShootRequestStatus.CANCELLED) {
    throw new AppError(httpStatus.BAD_REQUEST, "This request is already cancelled");
  }
  if (request.status === QuickShootRequestStatus.EXPIRED) {
    throw new AppError(httpStatus.BAD_REQUEST, "This request has expired and can no longer be cancelled");
  }

  let snapperIdsToNotify: string[] = [];

  if (request.status === QuickShootRequestStatus.OPEN) {
    const offerSnapperIds = await QuickShootOffer.find({ requestId }).distinct("snapperId");
    snapperIdsToNotify = offerSnapperIds.map((id) => String(id));
  } else if (request.status === QuickShootRequestStatus.OFFER_SELECTED) {
    if (request.selectedOfferId) {
      await QuickShootOffer.updateOne(
        { _id: request.selectedOfferId },
        { $set: { status: QuickShootOfferStatus.REJECTED } }
      );
      const offer = await QuickShootOffer.findById(request.selectedOfferId);
      if (offer) {
        snapperIdsToNotify = [String(offer.snapperId)];
      }
    }
  } else if (request.status === QuickShootRequestStatus.PAYMENT_PENDING) {
    const latestPayment = await Payment.findOne({ quickShootRequestId: requestId }).sort({
      createdAt: -1,
    });

    if (latestPayment?.status === GatewayPaymentStatus.SUCCEEDED) {
      throw new AppError(
        httpStatus.CONFLICT,
        "This request's payment has already succeeded and a booking is being created. It can no longer be cancelled."
      );
    }

    if (latestPayment && latestPayment.status === GatewayPaymentStatus.PENDING) {
      latestPayment.status = GatewayPaymentStatus.CANCELLED;
      await latestPayment.save();
    }

    if (request.selectedOfferId) {
      await QuickShootOffer.updateOne(
        { _id: request.selectedOfferId },
        { $set: { status: QuickShootOfferStatus.REJECTED } }
      );
      const offer = await QuickShootOffer.findById(request.selectedOfferId);
      if (offer) {
        snapperIdsToNotify = [String(offer.snapperId)];
      }
    }
  }

  request.status = QuickShootRequestStatus.CANCELLED;
  request.cancelledBy = customerUserId as unknown as Types.ObjectId;
  request.cancelledAt = new Date();
  request.set("cancellationReason", cancellationReason || null);
  await request.save();

  snapperIdsToNotify.forEach((snapperId) => {
    emitNotification({
      userId: customerUserId as unknown as Types.ObjectId,
      receiverId: snapperId,
      userMsg: {
        image: "",
        text: `Quick Shoot request "${request.title}" (${request.requestNumber}) was cancelled${
          cancellationReason ? `: ${cancellationReason}` : "."
        }`,
        photos: [],
      },
      type: NotificationType.QUICK_SHOOT_REQUEST_CANCELLED,
    }).catch((error) => {
      console.error("Failed to notify snapper of Quick Shoot request cancellation:", error);
    });
  });

  return request;
};

export const quickShootRequestService = {
  createQuickShootRequest,
  getMyQuickShootRequests,
  getAvailableQuickShootRequestsForSnapper,
  getAllQuickShootRequestsForAdmin,
  getQuickShootRequestById,
  getQuickShootRequestOffers,
  getMyQuickShootOffers,
  submitQuickShootOffer,
  withdrawQuickShootOffer,
  selectQuickShootOffer,
  cancelQuickShootRequest,
};
