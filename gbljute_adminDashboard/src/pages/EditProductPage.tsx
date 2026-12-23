import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, LoadingRegion, Skeleton, buttonClass } from '@/components/ui';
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
    return <Alert tone="danger" title="No product selected" />;
  }

  if (isLoading) {
    return (
      <LoadingRegion label="Loading product…">
        <div className="mx-auto max-w-5xl space-y-6">
          <Skeleton className="h-8 w-48" />
          {[0, 1, 2].map((index) => (
            <div key={index} className="surface-card space-y-4 p-6">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    );
  }

  if (isError || !product) {
    return (
      <Alert
        tone="danger"
        title="Product could not be loaded"
        action={
          <Link to="/products" className={buttonClass('secondary', 'sm')}>
            Back to products
          </Link>
        }
      >
        {getErrorMessage(loadError, 'Check your session and try again.')}
      </Alert>
    );
  }

  return (
    <ProductForm
      key={product._id}
      title="Edit product"
      subtitle="Changes to the English text are translated into the other four languages after saving."
      submitLabel="Save changes"
      defaultValues={productToFormValues(product)}
      product={product}
      isSubmitting={isSaving}
      submitError={submitError}
      onSubmit={handleSubmit}
      onCancel={() => navigate(`/products/${id}`)}
    />
  );
}
