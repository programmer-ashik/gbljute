import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useCreateProductMutation, useLazyGetProductByIdQuery } from "@/services/api";
import { getErrorMessage } from "@/utils";
import type { CreateProductRequest } from "@/types";
import { ProductForm } from "@/components/products/ProductForm";

export function CreateProductPage() {
  const navigate = useNavigate();
  const [createProduct, { isLoading }] = useCreateProductMutation();
  const [getProduct] = useLazyGetProductByIdQuery();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [stage, setStage] = useState<"saving" | "translating" | null>(null);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const handleSubmit = async (payload: CreateProductRequest) => {
    let saved = false;
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setStage("saving");
    try {
      const created = (await createProduct(payload).unwrap()).data;
      saved = true;
      if (created.translationPending) {
        setStage("translating");
        // The backend translates in a durable background job. Fetch fresh state until it finishes.
        const deadline = Date.now() + 5 * 60_000;
        while (Date.now() < deadline) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 2000));
          const latest = (await getProduct({ id: created._id }, false).unwrap()).data;
          if (!latest.translationPending) {
            toast.success("Product created successfully");
            navigate("/products");
            return;
          }
        }
        toast.info("Product was saved. Translation is still processing; check the product again later.");
        navigate("/products");
        return;
      }
      toast.success("Product created successfully");
      navigate("/products");
    } catch (error) {
      toast.error(getErrorMessage(error, saved ? "Product saved, but translation status could not be checked" : "Failed to create product"));
    } finally {
      setStartedAt(null);
      setStage(null);
    }
  };

  return (
    <ProductForm
      title='Create Product'
      subtitle='All catalog fields from the product API: bilingual content, variants, images, SEO, and status'
      submitLabel='Translate & Create Product'
      isSubmitting={isLoading || stage !== null}
      submitProgress={stage === "saving" ? `Saving product… ${elapsedSeconds}s` : stage === "translating" ? `Translating product… ${elapsedSeconds}s` : undefined}
      onSubmit={handleSubmit}
      onCancel={() => navigate("/products")}
    />
  );
}
