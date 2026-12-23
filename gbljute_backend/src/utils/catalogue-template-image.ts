export const isCatalogueTemplateImagePath = (value: string): boolean =>
  /^\/api\/v1\/catalogue\/template-images\/[a-f0-9]{24}$/i.test(value);

export const isWebpImageBuffer = (value: Buffer): boolean =>
  value.length >= 20 &&
  value.toString("ascii", 0, 4) === "RIFF" &&
  value.readUInt32LE(4) === value.length - 8 &&
  value.toString("ascii", 8, 12) === "WEBP" &&
  ["VP8 ", "VP8L", "VP8X"].includes(value.toString("ascii", 12, 16)) &&
  value.readUInt32LE(16) > 0 &&
  value.readUInt32LE(16) <= value.length - 20;
