import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created in this order, so the newest item is the last one.
  async function createItems(
    items: { title: string; status?: string; rating?: number }[],
  ): Promise<void> {
    for (const { title, status, rating } of items) {
      await agent.post("/media").send({ title, type: "book", status, rating });
    }
  }

  function titles(res: request.Response): string[] {
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  beforeEach(async () => {
    await createItems([
      { title: "Planned", status: "planned" },
      { title: "Three", status: "completed", rating: 3 },
      { title: "Five old", status: "completed", rating: 5 },
      { title: "Unrated", status: "completed" },
      { title: "One", status: "completed", rating: 1 },
      { title: "Five new", status: "completed", rating: 5 },
      { title: "Reading", status: "in_progress" },
    ]);
  });

  it("puts the highest rating first by default, unrated items last", async () => {
    const res = await agent.get("/media?sort=rating");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "Five new",
      "Five old",
      "Three",
      "One",
      "Reading",
      "Unrated",
      "Planned",
    ]);
  });

  it("puts the highest rating first with order=desc", async () => {
    const res = await agent.get("/media?sort=rating&order=desc");

    expect(titles(res)).toEqual([
      "Five new",
      "Five old",
      "Three",
      "One",
      "Reading",
      "Unrated",
      "Planned",
    ]);
  });

  it("puts the lowest rating first with order=asc, unrated items last", async () => {
    const res = await agent.get("/media?sort=rating&order=asc");

    expect(titles(res)).toEqual([
      "One",
      "Three",
      "Five new",
      "Five old",
      "Reading",
      "Unrated",
      "Planned",
    ]);
  });

  it("ignores the direction without rating order", async () => {
    const res = await agent.get("/media?order=asc");

    expect(titles(res)).toEqual([
      "Reading",
      "Five new",
      "One",
      "Unrated",
      "Five old",
      "Three",
      "Planned",
    ]);
  });

  it("keeps each item on exactly one page", async () => {
    const pages = await Promise.all(
      [1, 2, 3, 4].map((page) =>
        agent.get(`/media?sort=rating&order=asc&perPage=2&page=${page}`),
      ),
    );

    expect(pages.map(titles)).toEqual([
      ["One", "Three"],
      ["Five new", "Five old"],
      ["Reading", "Unrated"],
      ["Planned"],
    ]);
    expect(pages[0]?.body).toMatchObject({ totalItems: 7, totalPages: 4 });
  });

  it("works with the status filter and pages", async () => {
    const res = await agent.get(
      "/media?status=completed&sort=rating&perPage=2&page=2",
    );

    expect(res.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
    });
    expect(titles(res)).toEqual(["Three", "One"]);
  });

  it("lists unrated items newest first when no item has a rating", async () => {
    const res = await agent.get("/media?status=planned&sort=rating");

    expect(titles(res)).toEqual(["Planned"]);
  });

  it("returns an empty page past the end", async () => {
    const res = await agent.get("/media?sort=rating&page=99");

    expect(res.body).toMatchObject({ items: [], totalItems: 7 });
  });

  it("ignores unknown query parameters", async () => {
    const res = await agent.get("/media?sort=rating&foo=bar");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ totalItems: 7 });
  });

  it.each([
    ["sort=title", "sort"],
    ["sort=Rating", "sort"],
    ["sort=", "sort"],
    ["sort=rating&order=DESC", "order"],
    ["sort=rating&order=", "order"],
    ["sort=rating&order=up", "order"],
    ["order=up", "order"],
  ])("rejects ?%s", async (query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("GET /media filtered by type", () => {
  function titles(res: request.Response): string[] {
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  // Created in this order, so the newest item is the last one.
  beforeEach(async () => {
    const items = [
      { title: "Dune", type: "book", status: "completed", rating: 5 },
      { title: "Alien", type: "movie", status: "completed", rating: 4 },
      { title: "Emma", type: "book", status: "planned" },
      { title: "Hades", type: "game", status: "in_progress" },
      { title: "Ulysses", type: "book", status: "completed", rating: 2 },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  });

  it("returns only items of the chosen type", async () => {
    const res = await agent.get("/media?type=book");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Ulysses", "Emma", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 3, totalPages: 1 });
  });

  it("returns all types without the filter", async () => {
    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 5 });
  });

  it("works with the status filter", async () => {
    const res = await agent.get("/media?type=book&status=completed");

    expect(titles(res)).toEqual(["Ulysses", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 2 });
  });

  it("works with rating order", async () => {
    const res = await agent.get("/media?type=book&sort=rating&order=asc");

    expect(titles(res)).toEqual(["Ulysses", "Dune", "Emma"]);
  });

  it("counts only matching items in the page totals", async () => {
    const res = await agent.get("/media?type=book&perPage=2&page=2");

    expect(res.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(titles(res)).toEqual(["Dune"]);
  });

  it("returns an empty list when no item has the type", async () => {
    const res = await agent.get("/media?type=series");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });

  it("returns an empty list when type and status match nothing", async () => {
    const res = await agent.get("/media?type=game&status=completed");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });

  it("returns an empty page past the end", async () => {
    const res = await agent.get("/media?type=book&page=99");

    expect(res.body).toMatchObject({ items: [], totalItems: 3 });
  });

  it.each(["type=comic", "type=", "type=Book", "type=book&type=movie"])(
    "rejects ?%s",
    async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("message");
      expect(res.body).toHaveProperty("errors.type");
    },
  );
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items of the chosen type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items in rating order", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?sort=rating");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
