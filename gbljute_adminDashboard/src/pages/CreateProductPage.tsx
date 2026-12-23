import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useCreateProductMutation, useGetProductByIdQuery, useLazyGetProductByIdQuery } from "@/services/api";
import { getErrorMessage } from "@/utils";
import type { CreateProductRequest } from "@/types";
import { ProductForm } from "@/components/products/ProductForm";
import { productToDuplicateFormValues } from "@/components/products/productForm.helpers";
import { Alert, LoadingRegion, Skeleton, buttonClass } from "@/components/ui";

export function CreateProductPage() {
  const navigate = useNavigate();
  const duplicateId = useSearchParams()[0].get("duplicate") ?? "";
  const source = useGetProductByIdQuery({ id: duplicateId }, { skip: !duplicateId });
  const original = source.data?.data;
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

  if (duplicateId && source.isLoading) {
    return (
      <LoadingRegion label="Loading the product to copy…">
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      </LoadingRegion>
    );
  }

  if (duplicateId && !original) {
    return (
      <Alert
        tone="danger"
        title="The product to copy could not be loaded"
        action={<Link to="/products/new" className={buttonClass("secondary", "sm")}>Start an empty product</Link>}
      >
        {getErrorMessage(source.error, "Check your session and try again.")}
      </Alert>
    );
  }

  return (
    <ProductForm
      key={original?._id ?? "new"}
      title={original ? 'Duplicate product' : 'Add product'}
      subtitle={original
        ? `Copy of "${original.name}". Change the name, photos and anything else that differs; item code, SKUs and web address are new. Saved as a draft.`
        : 'Write the content in English; Spanish, Dutch, German and Arabic are translated after saving.'}
      defaultValues={original ? productToDuplicateFormValues(original) : undefined}
      product={original}
      submitLabel='Create product'
      isSubmitting={isLoading || stage !== null}
      submitProgress={stage === "saving" ? `Saving product… ${elapsedSeconds}s` : stage === "translating" ? `Translating product… ${elapsedSeconds}s` : undefined}
      onSubmit={handleSubmit}
      onCancel={() => navigate("/products")}
    />
  );
}
