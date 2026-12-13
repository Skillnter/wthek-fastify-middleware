const INTERNAL_SERVER_ERROR = 500;

/**
 * Status of an `Error` that is a client error (4xx), from `statusCode` or
 * `status`, as Fastify and http-errors set them.
 *
 * @param {unknown} error - The thrown value.
 * @returns {number | undefined} The 4xx status, or `undefined`.
 */
export const clientStatusOf = (error: unknown): number | undefined => {
  if (!(error instanceof Error)) {
    return undefined;
  }
  const { statusCode, status } = error as Error & {
    statusCode?: unknown;
    status?: unknown;
  };
  for (const value of [statusCode, status]) {
    if (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 400 &&
      value <= 499
    ) {
      return value;
    }
  }
  return undefined;
};

/**
 * Prepares an error that isn't a kit error for the next error handler. A
 * client error (4xx `Error`) is returned as it is. Anything else, including
 * thrown strings, objects and `null`, becomes a plain 500 `Error` whose
 * message is only the status phrase, so Fastify's default handler can't send
 * the original message. The original is kept as `cause` for logging.
 *
 * @param {unknown} error - The thrown value.
 * @returns {Error} The error to hand on.
 */
export const maskUnknownError = (error: unknown): Error => {
  if (clientStatusOf(error) !== undefined) {
    return error as Error;
  }
  return Object.assign(new Error("Internal Server Error"), {
    statusCode: INTERNAL_SERVER_ERROR,
    cause: error,
  });
};
