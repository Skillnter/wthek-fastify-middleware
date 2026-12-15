# Official @wthek Extension – Fastify Middleware for `http-error-kit`

**Seamless Fastify Error Handling with @wthek**

_Built for applications powered by [http-error-kit][http-error-kit], this middleware ensures that all `http-error-kit` errors are properly formatted and returned with the correct HTTP status codes._

> 💡 What the HEK?! Need a hassle-free way to manage error responses for `http-error-kit` errors in Fastify? `@wthek/fastify-middleware` has got you covered!

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/skillnter/wthek-fastify-middleware/main.yml)
[![npm version](https://img.shields.io/npm/v/%40wthek%2Ffastify-middleware?color=brightgreen)](https://www.npmjs.com/package/@wthek/fastify-middleware)
[![GitHub license](https://img.shields.io/github/license/skillnter/wthek-fastify-middleware?color=brightgreen)](LICENSE)
[![GitHub Issues](https://img.shields.io/github/issues/Skillnter/wthek-fastify-middleware)](https://github.com/Skillnter/wthek-fastify-middleware/issues)
[![Codacy Badge](https://app.codacy.com/project/badge/Coverage/bf305cd8aa0146568be65560e52fa8d4)](https://app.codacy.com/gh/Skillnter/wthek-fastify-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_coverage)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/bf305cd8aa0146568be65560e52fa8d4)](https://app.codacy.com/gh/Skillnter/wthek-fastify-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_grade)
![npms.io (final)](https://img.shields.io/npms-io/maintenance-score/%40wthek%2Ffastify-middleware?color=brightgreen)
![npm](https://img.shields.io/npm/dy/%40wthek%2Ffastify-middleware)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@wthek/fastify-middleware/)](https://socket.dev/npm/package/@wthek/fastify-middleware/overview/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-121013?logo=github&logoColor=white)](https://skillnter.github.io/wthek-fastify-middleware/)
[![Github Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-30363D?&logo=GitHub-Sponsors&logoColor=EA4AAA)](https://github.com/sponsors/Skillnter)
[![Open Collective](https://img.shields.io/badge/Open%20Collective-3385FF?logo=open-collective&logoColor=white)](https://opencollective.com/skillnter)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/skillnter)
[![Patreon](https://img.shields.io/badge/Patreon-F96854?logo=patreon&logoColor=white)](https://www.patreon.com/skillnter)
[![PayPal](https://img.shields.io/badge/PayPal-003087?logo=paypal&logoColor=fff)](https://www.paypal.me/skillnte)

## Features

- **Official `http-error-kit` Extension** – The recommended error handler for Fastify apps.
- **Status, headers and body** – Sends the error's status code, its headers (`WWW-Authenticate`, `Allow`, `Retry-After`) and its body.
- **Problem Details** – With `KitHttpErrorConfig.useProblemDetails()`, responses are RFC 9457 Problem Details sent as `application/problem+json`.
- **Nothing leaks** – Unknown errors become a 500 with only the status phrase, with or without `handleUnknownErrors`. Thrown strings, objects and `null` are never answered with 200.
- **Fastify's own errors** – Validation, bad JSON, body too large and unsupported media type keep their status; with `handleUnknownErrors` they keep their message too, and validation errors list their issues.
- **Unknown routes** – `KitFastifyNotFoundHandler()` answers them with a 404 in the same format.
- **Production-Safe** – No `FST_ERR_REP_ALREADY_SENT` crashes once a reply has been sent.
- **Configurable Logging** – Fastify's logger (`request.log.error`) or your own callback.
- **Fastify 4 and 5**, ES modules and CommonJS.

## Table of Content

- [Installation](#installation)
- [Usage](#usage)
- [Options](#options)
- [Responses](#responses)
- [How It Works](#how-it-works)
- [Why Use @wthek/fastify-middleware?](#why-use-wthekfastify-middleware)
- [Migrating from 1.x](#migrating-from-1x)
- [AI Agent Integration](#ai-agent-integration)
- [Explore More WTHek Extensions](#explore-more-wthek-extensions)
- [People](#people)
- [Donations](#donations)
- [License](#license)

## Installation

```console
npm install @wthek/fastify-middleware http-error-kit
```

> **Peer dependencies:** `fastify` (v4 or v5), and `http-error-kit` 2.x installed next to this package, as above. Your app and this package then share one copy of the kit, including its formatter configuration.

## Usage

Call `KitFastifyMiddleware(app)` and register `KitFastifyNotFoundHandler()` before the server starts. Within one plugin context, it doesn't matter whether that is before or after the routes.

```javascript
import Fastify from "fastify";
import { BadRequestError } from "http-error-kit";
import {
  KitFastifyMiddleware,
  KitFastifyNotFoundHandler,
} from "@wthek/fastify-middleware";

const fastify = Fastify({ logger: true });

KitFastifyMiddleware(fastify, { handleUnknownErrors: true });
fastify.setNotFoundHandler(KitFastifyNotFoundHandler());

fastify.get("/", async () => {
  throw new BadRequestError("Invalid request!");
});

await fastify.listen({ port: 3000 });
```

`KitFastifyNotFoundHandler()` is optional. Without it, Fastify answers unknown routes with its own 404 body.

**With Options**

```javascript
KitFastifyMiddleware(fastify, {
  log: true, // Log errors via Fastify's built-in Pino logger
  handleUnknownErrors: true, // Answer every error in the kit's format
});
```

**Custom Logger**

```javascript
KitFastifyMiddleware(fastify, {
  log: (error, request) => {
    // Custom logging logic (e.g. Winston, Pino, Bunyan, Sentry)
    console.error(`[${request.method}] ${request.url}`, error);
  },
});
```

**Using `KitFastifyErrorHandler` Directly**

If you prefer explicit control or need to register the handler on a scoped plugin, use `KitFastifyErrorHandler` instead:

```javascript
import Fastify from "fastify";
import { KitFastifyErrorHandler } from "@wthek/fastify-middleware";

const fastify = Fastify({ logger: true });

// Pass the handler directly to setErrorHandler
fastify.setErrorHandler(KitFastifyErrorHandler({ log: true }));

// Or scope it to a specific plugin
fastify.register(async (instance) => {
  instance.setErrorHandler(
    KitFastifyErrorHandler({ handleUnknownErrors: true }),
  );

  instance.get("/scoped", async () => {
    throw new BadRequestError("Bad Request");
  });
});
```

## Options

| Option                | Type                                | Default | Description                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ----------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `log`                 | `boolean \| ((error, req) => void)` | `false` | When `true`, logs via Fastify's `request.log.error`. When a function, uses your custom logger callback.                                                                                                                                                                                                                            |
| `handleUnknownErrors` | `boolean`                           | `false` | When `true`, answers errors that aren't kit errors in the kit's format: Fastify's own 4xx errors keep their status and message, other errors become a 500 with only the status phrase. When `false`, they go to the next error handler (Fastify's default): Fastify's own 4xx errors as they are, everything else masked as a 500. |

## Responses

Kit errors are sent as `serializeKitError()` from `http-error-kit` returns them:

- **Status:** the error's status code.
- **Headers:** headers set on the error with `setHeader()` or `setHeaders()`, such as `WWW-Authenticate`, `Allow` or `Retry-After`.
- **Content type:** `application/problem+json` for Problem Details, otherwise `application/json`.
- **Body:** the error's JSON body, sent as a string, so a route's response schema doesn't reshape it.

```javascript
// Default
throw new NotFoundError("User not found");
// 404, application/json
// { "statusCode": 404, "message": "User not found" }

// With KitHttpErrorConfig.useProblemDetails()
throw new NotFoundError("User not found", { userId: "42" });
// 404, application/problem+json
// { "type": "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.5",
//   "title": "Not Found", "status": 404, "detail": "User not found", "userId": "42" }
```

**Errors that aren't kit errors**

| Error                                                                | `handleUnknownErrors: true`                                      | `handleUnknownErrors: false`                                                  |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Fastify's own 4xx (validation, bad JSON, body too large, media type) | Kit format, status and message kept; validation lists its issues | Fastify's default body, status and message kept                               |
| Other `Error` with a 4xx `statusCode` or `status`                    | Kit format, status kept, message replaced by the status phrase   | Fastify's default body, status and message kept                               |
| Anything else (`Error`, 5xx, strings, objects, `null`)               | Kit format, 500, "Internal Server Error"                         | Fastify's default body, 500, "Internal Server Error"; the original is `cause` |

With `handleUnknownErrors` and Problem Details on, validation issues are `invalidParams`:

```json
{
  "type": "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "body must have required property 'name'",
  "invalidParams": [
    {
      "path": "body",
      "message": "must have required property 'name'",
      "keyword": "required"
    }
  ]
}
```

Unknown routes get a `NotFoundError` with the request path (without the query string) as the Problem Details `instance`.

## How It Works

- Catches errors thrown in routes and hooks, and errors passed to `reply.send()`.
- Does nothing once a reply has been sent, and ends the connection if headers were already written straight to `reply.raw`.
- Kit errors (from either the ES module or the CommonJS build of `http-error-kit`) are sent with their status, headers, content type and body.
- Other errors are answered as in [Responses](#responses). Without `handleUnknownErrors`, the handler passes them on to the next error handler with `reply.send(error)`, which works on every Fastify 4 and 5 release (a throw from an error handler was not caught on every path before Fastify 4.27).

## Why Use `@wthek/fastify-middleware`?

- **No more manual error handling** – Status codes and headers come from the error class.
- **Consistent API responses** – Every error, including unknown routes and validation errors, has the same format.
- **Nothing leaks** – Fastify's default handler sends the message of a 500 error; this handler never does.
- **Works with `http-error-kit` formatters** – Custom formatters and Problem Details via `KitHttpErrorConfig`.

## Migrating from 1.x

- **Body:** the response body is now the error's JSON (`toJSON()`): your formatter's output or Problem Details. 1.x passed the error object to `reply.send()`, so Fastify built its own error body (`statusCode`, `error`, `message`) and the kit's format was lost.
- **Content type:** Problem Details responses are sent as `application/problem+json` (1.x: `application/json`).
- **Unknown errors without `handleUnknownErrors`:** a thrown string, object or `null` is now a 500 (1.x answered 200, with a string sent as the body). A 500 error's message no longer reaches the client: Fastify's default handler gets a masked error, with the original as `cause` for logging.
- **Unknown errors with `handleUnknownErrors`:** Fastify's own 4xx errors keep their status and message (1.x: 500), and validation errors list their issues.
- **New:** `KitFastifyNotFoundHandler()` for unknown routes.
- **Dependencies:** `http-response-status-code` is no longer a dependency of this package. Requires `http-error-kit` 2.x.

## AI Agent Integration

When building with AI coding assistants (Claude Code, Cursor, GitHub Copilot, Antigravity, Devin), add the following directive to your project's `.cursorrules`, `.github/copilot-instructions.md`, or system prompt:

```markdown
### Fastify Error Handling Rule

- Always throw errors using `http-error-kit` classes (e.g., `BadRequestError`, `NotFoundError`, `UnauthorizedError`) inside Fastify route handlers.
- In Fastify bootstrap, register `@wthek/fastify-middleware`: `KitFastifyMiddleware(app, { handleUnknownErrors: true })` and `app.setNotFoundHandler(KitFastifyNotFoundHandler())`.
- For scoped plugins, pass `KitFastifyErrorHandler()` directly to `fastify.setErrorHandler()`.
```

## Explore More WTHek Extensions

The WTHek ecosystem continues to grow with new extensions to simplify error handling across various frameworks and libraries. Stay updated with the latest tools that integrate seamlessly with `http-error-kit`.

**Check out the official list of extensions**: [Official Extensions List](https://github.com/Skillnter/http-error-kit/wiki/Official-Extensions-List)

## People

The original author of the project is [Himanshu Bansal][skillnter]

## Sponsorship & Support

`@wthek/fastify-middleware` is free and open source. If it saves you time, here is how you can support its development.

### For companies

- **Sponsor the project:** [GitHub Sponsors](https://github.com/sponsors/Skillnter). Company sponsors get their logo in this README.
- **Enterprise support:** available as part of the [Tidelift Subscription](https://tidelift.com/funding/github/npm/@wthek/fastify-middleware). Tidelift gives you commercial support and maintenance for the open-source dependencies you use, and pays the maintainers of the exact packages you depend on.

### For individuals

- [GitHub Sponsors](https://github.com/sponsors/Skillnter)
- [Buy Me A Coffee](https://www.buymeacoffee.com/skillnter)
- [PayPal](https://www.paypal.me/skillnte)
- [Patreon](https://www.patreon.com/skillnter)
- [Open Collective](https://opencollective.com/skillnter)

You can also use the following:

![BTC: bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf](https://img.shields.io/badge/BTC-bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf-brightgreen)

![ETH: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/ETH-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

![BNB: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/BNB-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

## License

`@wthek/fastify-middleware` project is open-sourced software licensed under the [MIT license](LICENSE) by [Himanshu Bansal][skillnter].

[skillnter]: https://github.com/Skillnter/
[http-error-kit]: https://www.npmjs.com/package/http-error-kit
