// Vercel serverless entrypoint: exports the configured Express app instance without calling app.listen().
// Why: Serverless functions handle one request per invocation managed by Vercel's runtime.
// Keywords: vercel, serverless, entrypoint, express app export
const app = require('../src/app');

module.exports = app;
