import { Router, type IRouter } from "express";
import { eq, ilike, desc, asc, sql } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import {
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
  RestockProductParams,
  RestockProductBody,
  GetProductsQueryParams,
  GetProductsResponse,
  GetProductResponse,
  UpdateProductResponse,
  DeleteProductResponse,
  RestockProductResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/products", async (req, res): Promise<void> => {
  const query = GetProductsQueryParams.safeParse(req.query);
  const search = query.success ? query.data.search : undefined;
  const category = query.success ? query.data.category : undefined;
  const sortBy = query.success ? query.data.sortBy : undefined;
  const order = query.success ? query.data.order : undefined;

  let dbQuery = db.select().from(productsTable).$dynamic();

  if (search) {
    dbQuery = dbQuery.where(ilike(productsTable.name, `%${search}%`));
  } else if (category) {
    dbQuery = dbQuery.where(eq(productsTable.category, category));
  }

  if (sortBy === "stock") {
    dbQuery = dbQuery.orderBy(order === "desc" ? desc(productsTable.stock) : asc(productsTable.stock));
  } else if (sortBy === "price") {
    dbQuery = dbQuery.orderBy(order === "desc" ? desc(productsTable.price) : asc(productsTable.price));
  } else if (sortBy === "name") {
    dbQuery = dbQuery.orderBy(order === "desc" ? desc(productsTable.name) : asc(productsTable.name));
  } else {
    dbQuery = dbQuery.orderBy(asc(productsTable.name));
  }

  const products = await dbQuery;
  res.json(GetProductsResponse.parse(products.map(p => ({
    ...p,
    price: parseFloat(p.price),
  }))));
});

router.post("/products", async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [product] = await db.insert(productsTable).values({
    name: parsed.data.name,
    category: parsed.data.category,
    price: String(parsed.data.price),
    stock: parsed.data.stock,
    minThreshold: parsed.data.minThreshold,
    maxThreshold: parsed.data.maxThreshold,
    unit: parsed.data.unit,
  }).returning();

  res.status(201).json(GetProductResponse.parse({ ...product, price: parseFloat(product.price) }));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));

  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(GetProductResponse.parse({ ...product, price: parseFloat(product.price) }));
});

router.patch("/products/:id", async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.category !== undefined) updateData.category = parsed.data.category;
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);
  if (parsed.data.stock !== undefined) updateData.stock = parsed.data.stock;
  if (parsed.data.minThreshold !== undefined) updateData.minThreshold = parsed.data.minThreshold;
  if (parsed.data.maxThreshold !== undefined) updateData.maxThreshold = parsed.data.maxThreshold;
  if (parsed.data.unit !== undefined) updateData.unit = parsed.data.unit;

  const [product] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, params.data.id)).returning();

  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(UpdateProductResponse.parse({ ...product, price: parseFloat(product.price) }));
});

router.delete("/products/:id", async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.delete(productsTable).where(eq(productsTable.id, params.data.id)).returning();

  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(DeleteProductResponse.parse({ success: true, message: "Product deleted" }));
});

router.post("/products/:id/restock", async (req, res): Promise<void> => {
  const params = RestockProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = RestockProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [current] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!current) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  const [product] = await db
    .update(productsTable)
    .set({ stock: current.stock + parsed.data.quantity })
    .where(eq(productsTable.id, params.data.id))
    .returning();

  res.json(RestockProductResponse.parse({ ...product, price: parseFloat(product.price) }));
});

export default router;
