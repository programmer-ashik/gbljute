import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { cmsService } from "../services/cms.service.js";
import { param } from "../utils/params.js";

export class CmsController {
  getPublic = asyncHandler(async (req: Request, res: Response) => {
    const data = await cmsService.getPublicContent(req.language ?? "en");
    res.status(200).json({ success: true, data });
  });

  getSettings = asyncHandler(async (_req: Request, res: Response) => {
    const data = await cmsService.getSiteSettings();
    res.status(200).json({ success: true, data });
  });

  updateSettings = asyncHandler(async (req: Request, res: Response) => {
    const data = await cmsService.updateSiteSettings(req.body);
    res.status(200).json({ success: true, data });
  });

  listBanners = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listBanners() });
  });
  createBanner = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createBanner(req.body) });
  });
  updateBanner = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.updateBanner(param(req, "id"), req.body),
    });
  });
  deleteBanner = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deleteBanner(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  listCatalogueRail = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listCatalogueRail() });
  });
  createCatalogueRail = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createCatalogueRail(req.body) });
  });
  updateCatalogueRail = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.updateCatalogueRail(param(req, "id"), req.body) });
  });
  deleteCatalogueRail = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deleteCatalogueRail(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  listNav = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listNav() });
  });
  createNav = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createNav(req.body) });
  });
  updateNav = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.updateNav(param(req, "id"), req.body),
    });
  });
  deleteNav = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deleteNav(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  listCertificates = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listCertificates() });
  });
  createCertificate = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createCertificate(req.body) });
  });
  updateCertificate = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.updateCertificate(param(req, "id"), req.body),
    });
  });
  deleteCertificate = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deleteCertificate(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  listPartners = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listPartners() });
  });
  createPartner = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createPartner(req.body) });
  });
  updatePartner = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.updatePartner(param(req, "id"), req.body),
    });
  });
  deletePartner = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deletePartner(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  listBlogsAdmin = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await cmsService.listBlogsAdmin() });
  });
  listBlogsPublic = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.listPublishedBlogs(
        req.language ?? "en",
        Number(req.query.limit ?? 12),
      ),
    });
  });
  getBlogPublic = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.getPublishedBlog(param(req, "slug"), req.language ?? "en"),
    });
  });
  createBlog = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await cmsService.createBlog(req.body) });
  });
  updateBlog = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: await cmsService.updateBlog(param(req, "id"), req.body),
    });
  });
  deleteBlog = asyncHandler(async (req: Request, res: Response) => {
    await cmsService.deleteBlog(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });
}

export const cmsController = new CmsController();
