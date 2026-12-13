import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useGetProductByIdQuery, useUpdateProductMutation } from '@/services/api';
import { getErrorMessage } from '@/utils';
import { ProductForm } from '@/components/products/ProductForm';
import { productToFormValues } from '@/components/products/productForm.helpers';
import type { CreateProductRequest } from '@/types';

export function EditProductPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error: loadError } = useGetProductByIdQuery({ id }, { skip: !id });
  const [updateProduct, { isLoading: isSaving }] = useUpdateProductMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const product = data?.data;

  const handleSubmit = async (payload: CreateProductRequest) => {
    setSubmitError(null);
    try {
      await updateProduct({ id, body: payload }).unwrap();
      toast.success('Product updated successfully');
      navigate(`/products/${id}`);
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to update product');
      setSubmitError(message);
      toast.error(message);
    }
  };

  if (!id) {
    return <p className="text-error">Missing product id</p>;
  }

  if (isLoading) {
    return <p className="text-secondaryText">Loading product...</p>;
  }

  if (isError || !product) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-error">
        {getErrorMessage(loadError, 'Product could not be loaded. Check your session and try again.')}
      </div>
    );
  }

  return (
    <ProductForm
      key={product._id}
      title="Edit Product"
      subtitle="PATCH /products/:id — update bilingual content, variants, images, SEO, and status"
      submitLabel="Update Product"
      defaultValues={productToFormValues(product)}
      product={product}
      isSubmitting={isSaving}
      submitError={submitError}
      onSubmit={handleSubmit}
      onCancel={() => navigate(`/products/${id}`)}
    />
  );
}
