import type { FastifyReply, FastifyRequest } from "fastify";
import { serializeKitError } from "http-error-kit";
import type { IKitFastifyMiddlewareOptions } from "../interfaces";
import {
  logError,
  maskUnknownError,
  sendSerializedError,
  toFastifyClientError,
} from "../utils";

/**
 * Returns a Fastify error handler for `http-error-kit`. Kit errors are sent
 * with their status, headers, content type and body (Problem Details when
 * `KitHttpErrorConfig.useProblemDetails()` is on). Errors from either build of
 * the kit (ES module or CommonJS) are recognised.
 *
 * Other errors are answered in the kit's format with `handleUnknownErrors`;
 * without it they go to the next error handler, masked unless they are 4xx.
 * See `IKitFastifyMiddlewareOptions`.
 *
 * Use it with `setErrorHandler`, for example in a scoped plugin;
 * `KitFastifyMiddleware(app)` registers it on the app.
 *
 * @param {IKitFastifyMiddlewareOptions} [options] - Logging and unknown-error handling.
 * @returns {Function} Fastify error handler `(error, request, reply) => void`.
 *
 * @example
 * ```typescript
 * import Fastify from "fastify";
 * import { KitFastifyErrorHandler } from "@wthek/fastify-middleware";
 *
 * const app = Fastify();
 * app.setErrorHandler(KitFastifyErrorHandler({ handleUnknownErrors: true }));
 * ```
 */
export function KitFastifyErrorHandler(
  options?: IKitFastifyMiddlewareOptions,
): (error: unknown, request: FastifyRequest, reply: FastifyReply) => void {
  const { log = false, handleUnknownErrors = false } = options ?? {};

  return (
    error: unknown,
    request: FastifyRequest,
    reply: FastifyReply,
  ): void => {
    logError(error, request, log);

    if (reply.sent) {
      return;
    }
    // Headers already written straight to the socket: the response can't be
    // replaced, so end the connection as Node does for a broken response.
    if (reply.raw.headersSent) {
      reply.raw.destroy();
      return;
    }

    const out = handleUnknownErrors
      ? serializeKitError(toFastifyClientError(error), {
          handleUnknownErrors: true,
        })
      : serializeKitError(error);
    if (out) {
      sendSerializedError(reply, out);
      return;
    }
    // Sent from an error handler, an error goes to the next one. This is
    // what Fastify itself does with an error a handler throws, but before
    // Fastify 4.27 a throw here was not caught on every path (a bad JSON
    // body, a hook error) and the request never got an answer.
    reply.send(maskUnknownError(error));
  };
}
