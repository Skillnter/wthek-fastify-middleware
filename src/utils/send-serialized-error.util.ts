import type { FastifyReply } from "fastify";
import type { ISerializedKitError } from "http-error-kit";

/**
 * Sends the response `serializeKitError` built: its status, headers, content
 * type (`application/problem+json` under Problem Details) and JSON body. The
 * body is sent as a string, so route response schemas don't reshape it.
 *
 * @param {FastifyReply} reply - The Fastify reply.
 * @param {ISerializedKitError} out - The serialized error.
 * @returns {void} Does not return a value.
 */
export const sendSerializedError = (
  reply: FastifyReply,
  out: ISerializedKitError,
): void => {
  reply
    .code(out.status)
    .headers(out.headers)
    .type(out.contentType)
    .send(JSON.stringify(out.body));
};
