export interface ReviewUserRef {
  _id: string;
  name?: string;
  email?: string;
}

export interface ReviewProductRef {
  _id: string;
  name?: string;
  sku?: string;
}

export interface Review {
  _id: string;
  user: string | ReviewUserRef;
  product: string | ReviewProductRef;
  rating: number;
  comment?: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReviewRequest {
  productId: string;
  rating: number;
  comment?: string;
}

export interface UpdateReviewRequest {
  rating?: number;
  comment?: string;
}

export interface ReviewsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  productId?: string;
  rating?: number;
}
