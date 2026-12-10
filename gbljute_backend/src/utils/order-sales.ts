import { ProductRepository } from "../repositories/product.repository.js";
import { IOrder, IOrderItem } from "../models/order.model.js";

export const isSaleCounted = (order: {
  status: string;
  paymentStatus: string;
}) =>
  order.paymentStatus === "paid" ||
  order.status === "paid" ||
  order.status === "delivered";

export const orderItemProductId = (product: IOrderItem["product"] | unknown) => {
  if (product && typeof product === "object" && "_id" in product) {
    return String((product as { _id: unknown })._id);
  }
  return String(product);
};

export async function incrementSalesForOrder(
  productRepo: ProductRepository,
  order: Pick<IOrder, "items">,
) {
  for (const item of order.items) {
    await productRepo.incrementSalesCount(
      orderItemProductId(item.product),
      item.quantity,
    );
  }
}

export async function incrementSalesIfNewlyPaidOrCompleted(
  productRepo: ProductRepository,
  previous: { status: string; paymentStatus: string },
  next: Pick<IOrder, "items" | "status" | "paymentStatus">,
) {
  if (isSaleCounted(next) && !isSaleCounted(previous)) {
    await incrementSalesForOrder(productRepo, next);
  }
}
