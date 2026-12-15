import type { FastifyInstance } from "fastify";
import type { IKitFastifyMiddlewareOptions } from "../interfaces";
import { KitFastifyErrorHandler } from "./kit-fastify-error-handler.lib";

/**
 * Registers `KitFastifyErrorHandler` as the error handler of the given Fastify
 * instance via `setErrorHandler`.
 *
 * @param {FastifyInstance} app - The Fastify application instance.
 * @param {IKitFastifyMiddlewareOptions} [options] - Logging and unknown-error handling.
 * @returns {void} Does not return a value.
 *
 * @example
 * ```typescript
 * import Fastify from "fastify";
 * import {
 *   KitFastifyMiddleware,
 *   KitFastifyNotFoundHandler,
 * } from "@wthek/fastify-middleware";
 *
 * const app = Fastify();
 * KitFastifyMiddleware(app, { handleUnknownErrors: true });
 * app.setNotFoundHandler(KitFastifyNotFoundHandler());
 * ```
 */
export function KitFastifyMiddleware(
  app: FastifyInstance,
  options?: IKitFastifyMiddlewareOptions,
): void {
  app.setErrorHandler(KitFastifyErrorHandler(options));
}
