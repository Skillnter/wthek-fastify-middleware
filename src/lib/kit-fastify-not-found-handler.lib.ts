import type { FastifyReply, FastifyRequest } from "fastify";
import { NotFoundError, serializeKitError } from "http-error-kit";
import { sendSerializedError } from "../utils";

/**
 * Returns a handler for `setNotFoundHandler` that answers requests no route
 * matched with a kit `NotFoundError`, so they get the same format as every
 * other error (Problem Details when it's on, with the path as `instance`)
 * instead of Fastify's own 404 body.
 *
 * @returns {Function} Fastify handler `(request, reply) => void`.
 *
 * @example
 * ```typescript
 * app.setNotFoundHandler(KitFastifyNotFoundHandler());
 * ```
 */
export function KitFastifyNotFoundHandler(): (
  request: FastifyRequest,
  reply: FastifyReply,
) => void {
  return (request: FastifyRequest, reply: FastifyReply): void => {
    const [path] = request.url.split("?");
    sendSerializedError(
      reply,
      serializeKitError(new NotFoundError(undefined, undefined, path), {
        handleUnknownErrors: true,
      }),
    );
  };
}
