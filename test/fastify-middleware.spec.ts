/// <reference path="./fastify4.d.ts" />
import fastify5 from "fastify";
import fastify4 from "fastify4";
import type {
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  FastifyServerOptions,
} from "fastify";
import {
  BadRequestError,
  KitHttpError,
  KitHttpErrorConfig,
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
} from "http-error-kit";
import { KitGeneralError } from "http-error-kit/generic";
import { maskUnknownError, toFastifyClientError } from "../src/utils";
import {
  KitFastifyErrorHandler,
  KitFastifyMiddleware,
  KitFastifyNotFoundHandler,
  type IKitFastifyMiddlewareOptions,
} from "../src";

type Route = (request: FastifyRequest, reply: FastifyReply) => unknown;

const versions: [string, (o: FastifyServerOptions) => FastifyInstance][] = [
  ["Fastify 4", (o) => fastify4(o) as unknown as FastifyInstance],
  ["Fastify 5", (o) => fastify5(o) as unknown as FastifyInstance],
];

describe.each(versions)("%s", (_name, createApp) => {
  let app: FastifyInstance;

  const build = (
    route: Route,
    options?: IKitFastifyMiddlewareOptions,
  ): FastifyInstance => {
    app = createApp({ bodyLimit: 20, logger: false });
    KitFastifyMiddleware(app, options);
    app.setNotFoundHandler(KitFastifyNotFoundHandler());
    app.all("/r", route);
    app.post(
      "/v",
      {
        schema: {
          body: {
            type: "object",
            required: ["name"],
            properties: { age: { type: "integer" } },
          },
        },
      },
      async () => "ok",
    );
    return app;
  };

  const send = async (url: string, init?: RequestInit) => {
    await app.listen({ port: 0, host: "127.0.0.1" });
    const { port } = app.server.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${port}${url}`, init);
    const body = await res.text();
    return {
      statusCode: res.status,
      headers: {
        allow: res.headers.get("allow"),
        "www-authenticate": res.headers.get("www-authenticate"),
      },
      type: res.headers.get("content-type") ?? "",
      body,
      json: () => JSON.parse(body),
    };
  };

  const get = (url = "/r") => send(url);

  const post = (url: string, payload: string, type = "application/json") =>
    send(url, {
      method: "POST",
      body: payload,
      headers: { "content-type": type },
    });

  afterEach(async () => {
    KitHttpErrorConfig.resetFormatter();
    jest.restoreAllMocks();
    // fetch keeps the connection alive; Node 18's close() waits for it.
    app?.server.closeAllConnections?.();
    await app?.close();
  });

  describe("kit errors", () => {
    it("sends status and JSON body of a KitGeneralError", async () => {
      build(() => {
        throw new BadRequestError("Invalid email", { field: "email" });
      });
      const res = await get();
      expect(res.statusCode).toBe(400);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json()).toEqual({
        statusCode: 400,
        message: "Invalid email",
        details: { field: "email" },
      });
    });

    it("sends a KitHttpError with its formatter output", async () => {
      build(() => {
        throw new KitHttpError(409, "Taken").setFormatter((s, m) => ({
          code: s,
          error: m,
        }));
      });
      const res = await get();
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ code: 409, error: "Taken" });
    });

    it("sends the error's headers", async () => {
      build(async () => {
        await Promise.resolve();
        throw new UnauthorizedError("Token expired").setHeader(
          "WWW-Authenticate",
          'Bearer realm="api"',
        );
      });
      const res = await get();
      expect(res.statusCode).toBe(401);
      expect(res.headers["www-authenticate"]).toBe('Bearer realm="api"');
    });

    it("answers errors passed to reply.send()", async () => {
      build((_req, reply) => {
        reply.send(new MethodNotAllowedError().setHeader("Allow", "GET"));
      });
      const res = await get();
      expect(res.statusCode).toBe(405);
      expect(res.headers.allow).toBe("GET");
    });

    it("sends Problem Details as application/problem+json", async () => {
      KitHttpErrorConfig.useProblemDetails();
      build(() => {
        throw new NotFoundError("User 42 not found", { userId: "42" });
      });
      const res = await get();
      expect(res.statusCode).toBe(404);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.json()).toMatchObject({
        title: "Not Found",
        status: 404,
        detail: "User 42 not found",
        userId: "42",
      });
    });

    it("keeps a KitGeneralError created directly", async () => {
      build(() => {
        throw new KitGeneralError(422, "Unprocessable");
      });
      const res = await get();
      expect(res.statusCode).toBe(422);
      expect(res.json()).toMatchObject({ message: "Unprocessable" });
    });

    it("is not reshaped by a route response schema", async () => {
      app = createApp({ logger: false });
      KitFastifyMiddleware(app);
      app.get(
        "/r",
        {
          schema: {
            response: {
              400: {
                type: "object",
                properties: { other: { type: "string" } },
              },
            },
          },
        },
        () => {
          throw new BadRequestError("Kept");
        },
      );
      const res = await get();
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ statusCode: 400, message: "Kept" });
    });
  });

  describe("unknown errors without handleUnknownErrors", () => {
    it.each([
      ["an Error", new Error("SECRET")],
      ["a string", "SECRET"],
      ["null", null],
      ["an object with a 4xx status", { status: 418, message: "SECRET" }],
      [
        "an Error with a 5xx status",
        Object.assign(new Error("SECRET"), { statusCode: 503 }),
      ],
    ])("mask %s as a 500 from Fastify's handler", async (_n, thrown) => {
      build(() => {
        throw thrown;
      });
      const res = await get();
      expect(res.statusCode).toBe(500);
      expect(res.body).not.toContain("SECRET");
      expect(res.json()).toMatchObject({
        statusCode: 500,
        error: "Internal Server Error",
        message: "Internal Server Error",
      });
    });

    it("keep the original as cause for the next handler's logs", async () => {
      const original = new Error("SECRET");
      app = createApp({ logger: false });
      app.register(async (child) => {
        child.setErrorHandler(KitFastifyErrorHandler());
        child.get("/r", () => {
          throw original;
        });
      });
      const seen: unknown[] = [];
      app.setErrorHandler((error, _req, reply) => {
        seen.push(error);
        reply.code(500).send({ ok: false });
      });
      await get();
      expect(seen[0]).toMatchObject({
        message: "Internal Server Error",
        statusCode: 500,
        cause: original,
      });
    });

    it("leave Fastify's own 4xx errors to Fastify", async () => {
      build(() => undefined);
      const res = await post("/r", "{bad");
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({
        statusCode: 400,
        error: "Bad Request",
      });
    });
  });

  describe("unknown errors with handleUnknownErrors", () => {
    const on = { handleUnknownErrors: true };

    it.each([
      ["an Error", new Error("SECRET")],
      ["a string", "SECRET"],
      ["null", null],
      ["an object", { status: 418, message: "SECRET" }],
    ])("mask %s as a 500", async (_n, thrown) => {
      build(() => {
        throw thrown;
      }, on);
      const res = await get();
      expect(res.statusCode).toBe(500);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json()).toEqual({
        statusCode: 500,
        message: "Internal Server Error",
      });
    });

    it("are masked as Problem Details when that is on", async () => {
      KitHttpErrorConfig.useProblemDetails();
      build(() => {
        throw new Error("SECRET");
      }, on);
      const res = await get();
      expect(res.statusCode).toBe(500);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.body).not.toContain("SECRET");
    });

    it("keep status and message of malformed JSON", async () => {
      build(() => undefined, on);
      const res = await post("/r", "{bad");
      expect(res.statusCode).toBe(400);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json().statusCode).toBe(400);
      expect(res.json().message).not.toBe("Bad Request");
    });

    it("keep status and message of a body that is too large", async () => {
      build(() => undefined, on);
      const res = await post(
        "/r",
        JSON.stringify({ a: "0123456789012345678901" }),
      );
      expect(res.statusCode).toBe(413);
      expect(res.json()).toEqual({
        statusCode: 413,
        message: "Request body is too large",
      });
    });

    it("keep status of an unsupported media type", async () => {
      build(() => undefined, on);
      const res = await post("/r", "<a/>", "text/xml");
      expect(res.statusCode).toBe(415);
      expect(res.json().statusCode).toBe(415);
    });

    it("list validation issues", async () => {
      build(() => undefined, on);
      const res = await post("/v", JSON.stringify({ age: "x" }));
      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.message).toMatch(/^body/);
      expect(body.details.issues[0]).toMatchObject({
        path: expect.stringMatching(/^body/),
        message: expect.any(String),
        keyword: expect.any(String),
      });
    });

    it("list validation issues as invalidParams in Problem Details", async () => {
      KitHttpErrorConfig.useProblemDetails();
      build(() => undefined, on);
      const res = await post("/v", "{}");
      expect(res.statusCode).toBe(400);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.json()).toMatchObject({
        status: 400,
        detail: "body must have required property 'name'",
        invalidParams: [{ path: "body", keyword: "required" }],
      });
    });

    it("hide the message of other 4xx errors", async () => {
      build(() => {
        throw Object.assign(new Error("SECRET"), { statusCode: 409 });
      }, on);
      const res = await get();
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ statusCode: 409, message: "Conflict" });
    });
  });

  describe("unknown routes", () => {
    it("answer 404 in the kit's format", async () => {
      build(() => undefined);
      const res = await get("/missing?q=1");
      expect(res.statusCode).toBe(404);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json()).toEqual({ statusCode: 404, message: "Not Found" });
    });

    it("carry the path, without the query, as the Problem Details instance", async () => {
      KitHttpErrorConfig.useProblemDetails();
      build(() => undefined);
      const res = await get("/missing?q=1");
      expect(res.statusCode).toBe(404);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.json()).toMatchObject({
        title: "Not Found",
        status: 404,
        instance: "/missing",
      });
    });
  });

  describe("logging", () => {
    it("calls a custom logger with the error and the request", async () => {
      const log = jest.fn();
      const error = new BadRequestError();
      build(
        () => {
          throw error;
        },
        { log },
      );
      await get();
      expect(log).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ url: "/r" }),
      );
    });
  });

  describe("errors after the response started", () => {
    it("keep the response that was sent", async () => {
      const log = jest.fn();
      build(
        async (_req, reply) => {
          await reply.send({ ok: true });
          throw new BadRequestError();
        },
        { log },
      );
      const res = await get();
      expect(res.statusCode).toBe(200);
    });

    it("end the connection when headers were written to the socket", async () => {
      build((_req, reply) => {
        reply.raw.writeHead(200);
        reply.raw.write("partial");
        throw new BadRequestError();
      });
      await app.listen({ port: 0, host: "127.0.0.1" });
      const address = app.server.address() as { port: number };
      await expect(
        fetch(`http://127.0.0.1:${address.port}/r`).then((r) => r.text()),
      ).rejects.toThrow();
    });
  });
});

describe("KitFastifyErrorHandler without a server", () => {
  const request = () =>
    ({ log: { error: jest.fn() } }) as unknown as FastifyRequest;

  it("logs with Fastify's logger when log is true", () => {
    const req = request();
    const error = new BadRequestError();
    const reply = { sent: true } as FastifyReply;
    KitFastifyErrorHandler({ log: true })(error, req, reply);
    expect(req.log.error).toHaveBeenCalledWith(error);
  });

  it("does nothing more once the reply is sent", () => {
    const reply = { sent: true, code: jest.fn() } as unknown as FastifyReply;
    KitFastifyErrorHandler()(new BadRequestError(), request(), reply);
    expect(reply.code).not.toHaveBeenCalled();
  });

  // Fastify before 4.27 did not catch a throw from an error handler on every
  // path (a bad JSON body, a hook error): the request got no answer.
  it("hands unknown errors on with reply.send instead of throwing", () => {
    const original = new Error("SECRET");
    const reply = {
      sent: false,
      raw: { headersSent: false },
      send: jest.fn(),
    } as unknown as FastifyReply;
    expect(() =>
      KitFastifyErrorHandler()(original, request(), reply),
    ).not.toThrow();
    expect(reply.send).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Internal Server Error",
        statusCode: 500,
        cause: original,
      }),
    );
  });

  it("hands Fastify's own 4xx errors on unchanged", () => {
    const error = Object.assign(new SyntaxError("Unexpected token"), {
      statusCode: 400,
    });
    const reply = {
      sent: false,
      raw: { headersSent: false },
      send: jest.fn(),
    } as unknown as FastifyReply;
    KitFastifyErrorHandler()(error, request(), reply);
    expect(reply.send).toHaveBeenCalledWith(error);
  });
});

describe("toFastifyClientError", () => {
  it("builds issue paths without a validation context", () => {
    const error = Object.assign(new Error("must be object"), {
      statusCode: 400,
      validation: [{ message: "must be object", keyword: "type" }],
    });
    expect(
      (toFastifyClientError(error) as KitHttpError).toJSON(),
    ).toMatchObject({
      details: { issues: [{ path: "", keyword: "type" }] },
    });
  });

  // Fastify before 4.17 set the 400 of a validation error on the reply only.
  it("treats a validation error without a status as a 400", () => {
    const error = Object.assign(new Error("body/age must be number"), {
      validation: [
        { instancePath: "/age", message: "must be number", keyword: "type" },
      ],
      validationContext: "body",
    });
    const kit = toFastifyClientError(error) as KitHttpError;
    expect(kit.statusCode).toBe(400);
    expect(kit.toJSON()).toMatchObject({
      message: "body/age must be number",
      details: {
        issues: [{ path: "body/age", message: "must be number" }],
      },
    });
    expect(maskUnknownError(error)).toBe(error);
  });

  it.each([
    ["no validation context", { validation: [] }],
    [
      "a 5xx status",
      { validation: [], validationContext: "body", statusCode: 500 },
    ],
    [
      "a validation that isn't a list",
      { validation: {}, validationContext: "body" },
    ],
  ])("doesn't trust an error with %s", (_name, fields) => {
    const error = Object.assign(new Error("SECRET"), fields);
    expect(toFastifyClientError(error)).toBe(error);
    expect(maskUnknownError(error).message).toBe("Internal Server Error");
  });

  it("returns other 4xx errors unchanged", () => {
    const error = Object.assign(new Error("x"), { statusCode: 400 });
    expect(toFastifyClientError(error)).toBe(error);
  });
});
