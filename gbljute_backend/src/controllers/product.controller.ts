import { Request, Response } from "express";
import { ProductService } from "../services/product.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  createProductSchema,
  updateProductSchema,
  catalogListQuerySchema,
  toggleNewArrivalSchema,
  bulkToggleNewArrivalSchema,
  productDiscountSchema,
  bulkDiscountSchema,
} from "../validations/product.validation.js";
import { param } from "../utils/params.js";

const isStaff = (req: Request) => req.user?.role === "admin" || req.user?.role === "super_admin";

export class ProductController {
  constructor(private productService: ProductService) {}

  getAllProducts = asyncHandler(async (req: Request, res: Response) => {
    const {
      page = 1,
      limit = 10,
      category,
      subcategory,
      search,
      itemCode,
      minPrice,
      maxPrice,
      discountActive,
      isActive,
      includeInactive,
      isCustomizable,
      isB2B,
      isB2C,
    } = req.query;
    const language = req.language ?? "en";
    const products = await this.productService.getAllProducts({
      page: Number(page),
      limit: Number(limit),
      category: category as string,
      subcategory: subcategory as string,
      search: search as string,
      itemCode: itemCode as string,
      minPrice: minPrice !== undefined ? Number(minPrice) : undefined,
      maxPrice: maxPrice !== undefined ? Number(maxPrice) : undefined,
      discountActive: discountActive as boolean | undefined,
      isActive: isStaff(req) ? isActive as boolean | undefined : true,
      includeInactive: isStaff(req) && includeInactive as boolean | undefined,
      isCustomizable: isCustomizable as boolean | undefined,
      isB2B: isB2B as boolean | undefined,
      isB2C: isB2C as boolean | undefined,
      language,
    });
    if (!isStaff(req)) await this.productService.maskPrivateAttributes(products.data);
    res.status(200).json({ success: true, data: products });
  });

  searchProducts = asyncHandler(async (req: Request, res: Response) => {
    const {
      page = 1,
      limit = 10,
      category,
      subcategory,
      search,
      itemCode,
      minPrice,
      maxPrice,
      discountActive,
      isActive,
      includeInactive,
      isCustomizable,
      isB2B,
      isB2C,
    } = req.query;
    const language = req.language ?? "en";
    const products = await this.productService.searchProducts(String(search ?? ""), {
      page: Number(page),
      limit: Number(limit),
      category: category as string,
      subcategory: subcategory as string,
      itemCode: itemCode as string,
      minPrice: minPrice !== undefined ? Number(minPrice) : undefined,
      maxPrice: maxPrice !== undefined ? Number(maxPrice) : undefined,
      discountActive: discountActive as boolean | undefined,
      isActive: isStaff(req) ? isActive as boolean | undefined : true,
      includeInactive: isStaff(req) && includeInactive as boolean | undefined,
      isCustomizable: isCustomizable as boolean | undefined,
      isB2B: isB2B as boolean | undefined,
      isB2C: isB2C as boolean | undefined,
      language,
    });
    if (!isStaff(req)) await this.productService.maskPrivateAttributes(products.data);
    res.status(200).json({ success: true, data: products });
  });

  getPrices = asyncHandler(async (req: Request, res: Response) => {
    const ids = String(req.query.ids ?? "").split(",").filter(Boolean);
    const data = await this.productService.getPricesByIds(ids);
    res.status(200).json({ success: true, data });
  });

  getProductById = asyncHandler(async (req: Request, res: Response) => {
    const product = await this.productService.getProductById(
      param(req, "id"),
      req.language ?? "en",
      isStaff(req),
    );
    if (!isStaff(req)) await this.productService.maskPrivateAttributes([product]);
    res.status(200).json({ success: true, data: product });
  });

  getProductBySlug = asyncHandler(async (req: Request, res: Response) => {
    const product = await this.productService.getProductBySlug(
      param(req, "slug"),
      req.language ?? "en",
      isStaff(req),
    );
    if (!isStaff(req)) await this.productService.maskPrivateAttributes([product]);
    res.status(200).json({ success: true, data: product });
  });

  getProductByPath = asyncHandler(async (req: Request, res: Response) => {
    const path = String(req.query.path ?? "");
    const product = await this.productService.getProductByPath(
      path,
      req.language ?? "en",
      isStaff(req),
    );
    if (!isStaff(req)) await this.productService.maskPrivateAttributes([product]);
    res.status(200).json({ success: true, data: product });
  });

  getRelatedProducts = asyncHandler(async (req: Request, res: Response) => {
    const products = await this.productService.getRelatedProducts(
      param(req, "id"),
      req.language ?? "en",
      Number(req.query.limit ?? 8),
    );
    if (!isStaff(req)) await this.productService.maskPrivateAttributes(products);
    res.status(200).json({ success: true, data: products });
  });

  importCsv = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.productService.importProducts(req.body.csv, req.body.apply === true);
    res.json({ success: true, data });
  });

  importRows = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.productService.importProductRows(req.body.rows, req.body.apply === true);
    res.json({ success: true, data });
  });

  createProduct = asyncHandler(async (req: Request, res: Response) => {
    const validated = createProductSchema.parse({ body: req.body }).body;
    const product = await this.productService.createProduct(validated);
    res.status(201).json({ success: true, data: product });
  });

  updateProduct = asyncHandler(async (req: Request, res: Response) => {
    const validated = updateProductSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const product = await this.productService.updateProduct(
      param(req, "id"),
      validated,
    );
    res.status(200).json({ success: true, data: product });
  });

  deleteProduct = asyncHandler(async (req: Request, res: Response) => {
    await this.productService.deleteProduct(param(req, "id"));
    res.status(204).json({ success: true });
  });

  getBestSellers = asyncHandler(async (req: Request, res: Response) => {
    const query = catalogListQuerySchema.parse({ query: req.query }).query;
    const products = await this.productService.getBestSellers({
      page: query.page,
      limit: query.limit,
      language: req.language ?? query.lang ?? "en",
    });
    if (!isStaff(req)) await this.productService.maskPrivateAttributes(products.data);
    res.status(200).json({ success: true, data: products });
  });

  getNewArrivals = asyncHandler(async (req: Request, res: Response) => {
    const query = catalogListQuerySchema.parse({ query: req.query }).query;
    const products = await this.productService.getNewArrivals({
      page: query.page,
      limit: query.limit,
      language: req.language ?? query.lang ?? "en",
    });
    if (!isStaff(req)) await this.productService.maskPrivateAttributes(products.data);
    res.status(200).json({ success: true, data: products });
  });

  toggleNewArrival = asyncHandler(async (req: Request, res: Response) => {
    const validated = toggleNewArrivalSchema.parse({
      params: req.params,
      body: req.body ?? {},
    }).body;
    const product = await this.productService.toggleNewArrival(
      param(req, "id"),
      validated.isNewArrival,
    );
    res.status(200).json({ success: true, data: product });
  });

  bulkToggleNewArrival = asyncHandler(async (req: Request, res: Response) => {
    const validated = bulkToggleNewArrivalSchema.parse({ body: req.body }).body;
    const products = await this.productService.bulkToggleNewArrival(
      validated.ids,
      validated.isNewArrival,
    );
    res.status(200).json({ success: true, data: products });
  });

  setDiscount = asyncHandler(async (req: Request, res: Response) => {
    const validated = productDiscountSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const product = await this.productService.setDiscount(param(req, "id"), validated);
    res.status(200).json({ success: true, data: product });
  });

  bulkSetDiscount = asyncHandler(async (req: Request, res: Response) => {
    const validated = bulkDiscountSchema.parse({ body: req.body }).body;
    const { ids, ...discount } = validated;
    const products = await this.productService.bulkSetDiscount(ids, discount);
    res.status(200).json({ success: true, data: products });
  });
}
