import { KitHttpError } from "http-error-kit";
import { clientStatusOf } from "./mask-unknown-error.util";

interface IFastifyValidationIssue {
  instancePath?: string;
  keyword?: string;
  message?: string;
}

/**
 * Whether a 4xx error was raised by Fastify itself: a `FST_` error code, a
 * validation error, or (Fastify 4) the `SyntaxError` of its JSON body parser.
 * Their messages describe the request, so they are safe to send.
 *
 * @param {Error} error - A 4xx error.
 * @returns {boolean} `true` for Fastify's own errors.
 */
const isFastifyOwnError = (error: Error): boolean => {
  const { code, validation } = error as Error & {
    code?: unknown;
    validation?: unknown;
  };
  return (
    (typeof code === "string" && code.startsWith("FST_")) ||
    Array.isArray(validation) ||
    error instanceof SyntaxError
  );
};

/**
 * Turns Fastify's own 4xx errors into kit errors that keep their status and
 * message, so they are answered in the kit's format. A validation error lists
 * its issues as `details.issues` (Problem Details `invalidParams`), each with
 * the `path` (`body/name`), `message` and `keyword`. Other values are returned
 * unchanged.
 *
 * @param {unknown} error - The thrown value.
 * @returns {unknown} A `KitHttpError`, or the value it was given.
 */
export const toFastifyClientError = (error: unknown): unknown => {
  const status = clientStatusOf(error);
  if (status === undefined || !isFastifyOwnError(error as Error)) {
    return error;
  }
  const { message, validation, validationContext } = error as Error & {
    validation?: IFastifyValidationIssue[];
    validationContext?: string;
  };
  const details = Array.isArray(validation)
    ? {
        issues: validation.map((issue) => ({
          path: `${validationContext ?? ""}${issue.instancePath ?? ""}`,
          message: issue.message,
          keyword: issue.keyword,
        })),
      }
    : undefined;
  return new KitHttpError(status, message, details);
};
