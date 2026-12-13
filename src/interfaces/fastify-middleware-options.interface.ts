import type { FastifyRequest } from "fastify";

/**
 * Configuration options for `KitFastifyMiddleware` and `KitFastifyErrorHandler`.
 *
 * @example
 * ```typescript
 * import type { IKitFastifyMiddlewareOptions } from "@wthek/fastify-middleware";
 *
 * const options: IKitFastifyMiddlewareOptions = {
 *   log: true,
 *   handleUnknownErrors: true,
 * };
 * ```
 */
export interface IKitFastifyMiddlewareOptions {
  /**
   * Logs every error the handler sees. `true` logs with Fastify's logger
   * (`request.log.error`); a function receives the error and the request.
   *
   * @default false
   */
  // eslint-disable-next-line no-unused-vars
  log?: boolean | ((error: unknown, req: FastifyRequest) => void);

  /**
   * Answers errors that aren't `http-error-kit` errors in the kit's format too.
   * Fastify's own 4xx errors (validation, bad JSON, body too large, unsupported
   * media type) keep their status and message, and validation errors list
   * their issues; anything else becomes a 500 that reveals nothing.
   *
   * When `false`, those errors go to the next error handler (Fastify's default
   * unless you set another): Fastify's own 4xx errors as they are, anything
   * else as a 500 with only the status phrase as its message.
   *
   * @default false
   */
  handleUnknownErrors?: boolean;
}
