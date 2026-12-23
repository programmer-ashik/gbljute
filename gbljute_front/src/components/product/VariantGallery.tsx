"use client";

import { useState } from "react";
import { ProductGallery } from "@/components/product/ProductGallery";
import type { Language } from "@/types";

// Catalogue variant photos: thumbnails switch the main photo and a click
// opens the in-page zoom view, so buyers never leave the site for the raw
// image file.
export function VariantGallery({
  photos,
  language,
  productName,
  labels,
}: {
  photos: string[];
  language: Language;
  productName: string;
  labels: { previous: string; next: string; close: string; zoom: string };
}) {
  const [active, setActive] = useState(0);
  return (
    <ProductGallery
      images={photos}
      language={language}
      productName={productName}
      activeIndex={active}
      onChange={setActive}
      customizableLabel=''
      prevLabel={labels.previous}
      nextLabel={labels.next}
      closeLabel={labels.close}
      zoomHint={labels.zoom}
    />
  );
}
