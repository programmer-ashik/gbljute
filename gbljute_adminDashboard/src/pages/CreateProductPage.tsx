import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useCreateProductMutation } from "@/services/api";
import { getErrorMessage } from "@/utils";
import type { CreateProductRequest } from "@/types";
import { ProductForm } from "@/components/products/ProductForm";

export function CreateProductPage() {
  const navigate = useNavigate();
  const [createProduct, { isLoading }] = useCreateProductMutation();

  const handleSubmit = async (payload: CreateProductRequest) => {
    try {
      await createProduct(payload).unwrap();
      toast.success("Product created successfully");
      navigate("/products");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to create product"));
    }
  };

  return (
    <ProductForm
      title='Create Product'
      subtitle='All catalog fields from the product API: bilingual content, variants, images, SEO, and status'
      submitLabel='Create Product'
      isSubmitting={isLoading}
      onSubmit={handleSubmit}
      onCancel={() => navigate("/products")}
    />
  );
}
