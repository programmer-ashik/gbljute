/** Resize (max 2000 × 2500 px) and convert an image to WebP under 3 MB before uploading it. */
export const convertImageToWebp = async (file: File): Promise<Blob> => {
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.');
  if (typeof createImageBitmap === 'undefined') throw new Error('This browser cannot convert images to WebP.');

  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 40_000_000) {
      throw new Error('Image dimensions are too large to upload.');
    }

    const scale = Math.min(1, 2000 / bitmap.width, 2500 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the image for upload.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.72, 0.62]) {
      const webp = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => blob ? resolve(blob) : reject(new Error('WebP conversion failed.')),
          'image/webp',
          quality,
        );
      });
      if (webp.type !== 'image/webp') throw new Error('WebP conversion is not supported by this browser.');
      if (webp.size <= 3 * 1024 * 1024) return webp;
    }
    throw new Error('The converted image is larger than 3 MB. Choose a smaller image.');
  } finally {
    bitmap.close();
  }
};
