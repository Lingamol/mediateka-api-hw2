import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import type { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../app.ts";

const OPENAPI_PATH = resolve(import.meta.dirname, "../../docs/openapi.yaml");

// The docs router serves the documentation itself, not the API.
const NOT_API_MOUNTS = new Set(["/docs"]);

type MountLayer = { rawPath?: unknown; handle: unknown };

function isRouter(handle: unknown): handle is Router {
  return typeof handle === "function" && "stack" in handle;
}

// Every router mounted in app.ts with its mount path, so that a new router
// is checked without a change to this test.
function apiRouters(): [string, Router][] {
  return (app.router.stack as unknown as MountLayer[]).flatMap(
    ({ rawPath, handle }): [string, Router][] =>
      typeof rawPath === "string" &&
      !NOT_API_MOUNTS.has(rawPath) &&
      isRouter(handle)
        ? [[rawPath, handle]]
        : [],
  );
}

const HTTP_METHODS = new Set([
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
]);

// "GET /media/{id}" for each route of the routers, in OpenAPI path syntax.
function routerOperations(): string[] {
  return apiRouters().flatMap(([prefix, router]) =>
    router.stack.flatMap((layer) => {
      const route = layer.route;
      if (route === undefined) {
        return [];
      }
      const path = `${prefix}${route.path === "/" ? "" : route.path}`.replace(
        /:(\w+)/g,
        "{$1}",
      );
      // Every handler of a route is a layer with the route's method;
      // a router.all() handler has no method.
      const methods = new Set(
        route.stack.flatMap((handler) =>
          typeof handler.method === "string" ? [handler.method] : [],
        ),
      );
      return [...methods].map((method) => `${method.toUpperCase()} ${path}`);
    }),
  );
}

function documentedOperations(): string[] {
  const document = parse(readFileSync(OPENAPI_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  return Object.entries(document.paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((key) => HTTP_METHODS.has(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

describe("docs/openapi.yaml", () => {
  it("is a valid OpenAPI description", async () => {
    await expect(SwaggerParser.validate(OPENAPI_PATH)).resolves.toBeDefined();
  });

  it("finds the API routers mounted in app.ts", () => {
    expect(apiRouters().map(([prefix]) => prefix)).toEqual(["/auth", "/media"]);
  });

  it("documents exactly the routes of the API routers", () => {
    expect(documentedOperations().sort()).toEqual(routerOperations().sort());
  });
});

describe("GET /docs", () => {
  it("serves the description file", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^openapi: 3\.1/);
  });

  it("serves the Swagger UI page with local files only", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
    expect(res.text).not.toMatch(/(src|href)=["']https?:/);
  });

  it("redirects /docs to /docs/", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(301);
    expect(res.headers["location"]).toBe("/docs/");
  });

  it.each([
    "/docs/foo",
    "/docs/index.html",
    "/docs/swagger-initializer.js",
    "/docs/README.md",
    "/docs/package.json",
  ])("answers the usual 404 for %s", async (path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });

  it.each([
    "/docs/swagger-ui.css",
    "/docs/swagger-ui-bundle.js",
    "/docs/swagger-ui-standalone-preset.js",
    "/docs/swagger-ui-init.js",
    "/docs/favicon-32x32.png",
    "/docs/favicon-16x16.png",
  ])("serves the page file %s", async (path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(200);
  });
});
