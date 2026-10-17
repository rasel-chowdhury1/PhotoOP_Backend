import { Router } from "express";
import auth from "../../middleware/auth";
import validateRequest from "../../middleware/validateRequest";
import { USER_ROLE } from "../user/user.constants";
import { quickShootRequestController } from "./quickShootRequest.controller";
import { quickShootRequestValidation } from "./quickShootRequest.validation";

export const quickShootRequestRoutes = Router();

quickShootRequestRoutes
  .post(
    "/",
    auth(USER_ROLE.USER),
    validateRequest(quickShootRequestValidation.createQuickShootRequestValidationSchema),
    quickShootRequestController.createQuickShootRequest
  )

  .get(
    "/my-requests",
    auth(USER_ROLE.USER),
    quickShootRequestController.getMyQuickShootRequests
  )

  .get(
    "/my-offers",
    auth(USER_ROLE.SNAPPER),
    quickShootRequestController.getMyQuickShootOffers
  )

  .get(
    "/available",
    auth(USER_ROLE.SNAPPER),
    quickShootRequestController.getAvailableQuickShootRequests
  )

  .get(
    "/all",
    auth(USER_ROLE.ADMIN),
    quickShootRequestController.getAllQuickShootRequests
  )

  .get(
    "/:id/offers",
    auth(USER_ROLE.USER),
    quickShootRequestController.getQuickShootRequestOffers
  )

  .post(
    "/:id/offers",
    auth(USER_ROLE.SNAPPER),
    validateRequest(quickShootRequestValidation.submitQuickShootOfferValidationSchema),
    quickShootRequestController.submitQuickShootOffer
  )

  .patch(
    "/:id/offers/:offerId/withdraw",
    auth(USER_ROLE.SNAPPER),
    quickShootRequestController.withdrawQuickShootOffer
  )

  // selects the offer and immediately creates the Stripe checkout session in one call
  .patch(
    "/:id/select-offer",
    auth(USER_ROLE.USER),
    validateRequest(quickShootRequestValidation.selectQuickShootOfferValidationSchema),
    quickShootRequestController.selectQuickShootOffer
  )

  .patch(
    "/:id/cancel",
    auth(USER_ROLE.USER),
    validateRequest(quickShootRequestValidation.cancelQuickShootRequestValidationSchema),
    quickShootRequestController.cancelQuickShootRequest
  )

  // :id must stay last so it doesn't swallow the more specific routes above it
  .get(
    "/:id",
    auth(USER_ROLE.USER, USER_ROLE.SNAPPER, USER_ROLE.ADMIN),
    quickShootRequestController.getQuickShootRequestById
  );
