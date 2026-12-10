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
  const { data, isLoading, isError } = useGetProductByIdQuery({ id }, { skip: !id });
  const [updateProduct, { isLoading: isSaving }] = useUpdateProductMutation();
  const product = data?.data;

  const handleSubmit = async (payload: CreateProductRequest) => {
    try {
      await updateProduct({ id, body: payload }).unwrap();
      toast.success('Product updated successfully');
      navigate(`/products/${id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update product'));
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
        Product not found.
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
      onSubmit={handleSubmit}
      onCancel={() => navigate(`/products/${id}`)}
    />
  );
}
