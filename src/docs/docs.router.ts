import { resolve } from "node:path";
import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";

const OPENAPI_PATH = resolve(import.meta.dirname, "../../docs/openapi.yaml");

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.sendFile(OPENAPI_PATH);
});

docsRouter.get(
  "/",
  (req, res, next) => {
    // The page links its files by relative URLs, which need the trailing slash.
    if (!req.originalUrl.split("?")[0]?.endsWith("/")) {
      res.redirect(301, `${req.baseUrl}/`);
      return;
    }
    next();
  },
  swaggerUi.setup(null, {
    swaggerUrl: "/docs/openapi.yaml",
    // The default validator badge loads from validator.swagger.io.
    swaggerOptions: { validatorUrl: null },
  }),
);

// The files the page loads. swaggerUi.serve can serve the whole
// swagger-ui-dist folder, so every other path goes on to the 404 handler.
const PAGE_FILES = new Set([
  "/swagger-ui.css",
  "/swagger-ui-bundle.js",
  "/swagger-ui-standalone-preset.js",
  "/swagger-ui-init.js",
  "/favicon-32x32.png",
  "/favicon-16x16.png",
]);

function onlyPageFiles(req: Request, _res: Response, next: NextFunction): void {
  next(PAGE_FILES.has(req.path) ? undefined : "router");
}

// Served from node_modules, so the page works offline.
docsRouter.use(onlyPageFiles, swaggerUi.serve);
