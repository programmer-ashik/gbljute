import { AppSettings, defaultCataloguePdfTemplate } from '../models/settings.model.js';

/** Public, read-only projection shared by the live book and issued PDF generation. */
export async function readCatalogueTemplate() {
  const settings = await AppSettings.findOne({ key: 'default' }).select('cataloguePdfTemplate').lean();
  return { ...defaultCataloguePdfTemplate(), ...settings?.cataloguePdfTemplate };
}
