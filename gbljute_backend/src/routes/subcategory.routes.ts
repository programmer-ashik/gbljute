import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../models/category.model.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { writeLimiter } from '../middlewares/rate-limit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { isCatalogueTemplateImagePath } from '../utils/catalogue-template-image.js';

const router = Router();
const hero = z.object({ title: z.string().trim().max(160).default(''), subtitle: z.string().trim().max(240).default(''), description: z.string().trim().max(1000).default(''), imageUrl: z.string().trim().max(2048).refine(value => !value || value.startsWith('https://') || isCatalogueTemplateImagePath(value)), enabled: z.boolean() }).strict();
router.patch('/:id/hero', writeLimiter, authMiddleware, requirePermission("products:edit"), validate(z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }), body: hero })), asyncHandler(async (req,res) => {
  const row = await Category.findById(req.params.id);
  if (!row || !row.parentCategory || row.deletedAt) throw new ApiError(404, 'Subcategory not found');
  row.heroSection = hero.parse(req.body);
  await row.save();
  res.json({ data: row });
}));
export default router;
