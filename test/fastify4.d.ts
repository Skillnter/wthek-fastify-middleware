// Fastify 4 is installed under the "fastify4" alias; for these tests its API
// matches the "fastify" typings.
declare module "fastify4" {
  import fastify from "fastify";
  export default fastify;
}
