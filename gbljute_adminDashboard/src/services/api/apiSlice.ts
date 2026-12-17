import {
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { createApi } from "@reduxjs/toolkit/query/react";
import { API_BASE_URL } from "@/utils";
import { clearAuthTokens, getAccessToken } from "@/utils/storage";
import { logout } from "@/store/authSlice";

interface AuthSliceState {
  accessToken: string | null;
}

interface ApiRootState {
  auth: AuthSliceState;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: "include",
  prepareHeaders: (headers, { getState }) => {
    const token =
      (getState() as ApiRootState).auth.accessToken ?? getAccessToken();

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    headers.set("Accept", "application/json");
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    clearAuthTokens();
    api.dispatch(logout());
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "User",
    "Users",
    "Product",
    "Products",
    "Order",
    "Orders",
    "Category",
    "Categories",
    "Dashboard",
    "Stock",
    "AbandonedCart",
    "Cart",
    "Review",
    "Wishlist",
    "Customer",
    "CmsSettings",
    "CmsBanners",
    "CmsCatalogueRail",
    "CmsNav",
    "CmsCertificates",
    "CmsPartners",
    "CmsBlogs",
    "AppSettings",
    "Templates",
    "Quotations",
    "ImportConfig",
  ],
  endpoints: () => ({}),
});

export default apiSlice;
