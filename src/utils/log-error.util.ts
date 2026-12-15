import type { FastifyRequest } from "fastify";
import type { IKitFastifyMiddlewareOptions } from "../interfaces";

/**
 * Logs an error as the `log` option asks: with Fastify's logger for `true`,
 * with the given function for a function, and not at all otherwise.
 *
 * @param {unknown} error - The error the handler received.
 * @param {FastifyRequest} request - The request being answered.
 * @param {IKitFastifyMiddlewareOptions["log"]} log - The `log` option.
 * @returns {void} Does not return a value.
 */
export const logError = (
  error: unknown,
  request: FastifyRequest,
  log: IKitFastifyMiddlewareOptions["log"],
): void => {
  if (typeof log === "function") {
    log(error, request);
  } else if (log) {
    request.log.error(error);
  }
};
