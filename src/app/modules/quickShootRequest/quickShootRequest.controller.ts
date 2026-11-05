import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { quickShootRequestService } from "./quickShootRequest.service";

const createQuickShootRequest = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;

  const result = await quickShootRequestService.createQuickShootRequest({
    ...req.body,
    userId,
  });

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Quick Shoot request created successfully",
    data: result,
  });
});

const getMyQuickShootRequests = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const { meta, result } = await quickShootRequestService.getMyQuickShootRequests(userId, req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Quick Shoot requests retrieved successfully",
    meta,
    data: result,
  });
});

const getAvailableQuickShootRequests = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const { meta, result } = await quickShootRequestService.getAvailableQuickShootRequestsForSnapper(
    userId,
    req.query
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Available Quick Shoot requests retrieved successfully",
    meta,
    data: result,
  });
});

const getAllQuickShootRequests = catchAsync(async (req: Request, res: Response) => {
  const { meta, result } = await quickShootRequestService.getAllQuickShootRequestsForAdmin(req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Quick Shoot requests retrieved successfully",
    meta,
    data: result,
  });
});

const getQuickShootRequestById = catchAsync(async (req: Request, res: Response) => {
  const { userId, role } = req.user;
  const result = await quickShootRequestService.getQuickShootRequestById(
    req.params.id,
    userId,
    role
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Quick Shoot request retrieved successfully",
    data: result,
  });
});

const getQuickShootRequestOffers = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const result = await quickShootRequestService.getQuickShootRequestOffers(req.params.id, userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Quick Shoot offers retrieved successfully",
    data: result,
  });
});

const getMyQuickShootOffers = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const { meta, result } = await quickShootRequestService.getMyQuickShootOffers(userId, req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Your Quick Shoot offers retrieved successfully",
    meta,
    data: result,
  });
});

const submitQuickShootOffer = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const result = await quickShootRequestService.submitQuickShootOffer({
    ...req.body,
    requestId: req.params.id,
    snapperId: userId,
  });

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Offer submitted successfully",
    data: result,
  });
});

const withdrawQuickShootOffer = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const result = await quickShootRequestService.withdrawQuickShootOffer(
    req.params.id,
    req.params.offerId,
    userId
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Offer withdrawn successfully",
    data: result,
  });
});

// selects the offer and, in the same call, immediately creates the Stripe checkout
// session — the customer gets a checkoutUrl back from this one request, no separate
// checkout step needed
const selectQuickShootOffer = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const { offerId } = req.body;
  const result = await quickShootRequestService.selectQuickShootOffer(
    req.params.id,
    offerId,
    userId
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Offer selected and checkout session created successfully",
    data: result,
  });
});

const cancelQuickShootRequest = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.user;
  const { cancellationReason } = req.body;
  const result = await quickShootRequestService.cancelQuickShootRequest(
    req.params.id,
    userId,
    cancellationReason
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Quick Shoot request cancelled successfully",
    data: result,
  });
  
});

export const quickShootRequestController = {
  createQuickShootRequest,
  getMyQuickShootRequests,
  getAvailableQuickShootRequests,
  getAllQuickShootRequests,
  getQuickShootRequestById,
  getQuickShootRequestOffers,
  getMyQuickShootOffers,
  submitQuickShootOffer,
  withdrawQuickShootOffer,
  selectQuickShootOffer,
  cancelQuickShootRequest,
};
