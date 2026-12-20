import {
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { createApi } from "@reduxjs/toolkit/query/react";
import { API_BASE_URL } from "@/utils";
import { getAccessToken } from "@/utils/storage";
import { logout, tokenRefreshed } from "@/store/authSlice";
import { refreshSession } from "@/services/session";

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
    // Marks requests as coming from our own app (checked by the server's CSRF guard).
    headers.set("X-Requested-With", "fetch");
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === "string" ? args : args.url;
  const isAuthCall = /\/users\/(login|login\/2fa|refresh|logout)$/.test(url);

  if (result.error?.status === 401 && !isAuthCall) {
    // The access token expired: get a new one from the refresh cookie and retry once.
    const token = await refreshSession();
    if (token) {
      api.dispatch(tokenRefreshed(token));
      result = await rawBaseQuery(args, api, extraOptions);
      if (result.error?.status === 401) api.dispatch(logout());
    } else {
      api.dispatch(logout());
    }
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "StaffRoles",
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
    "Ports",
    "QuotationMessages",
    "Suppliers",
    "PriceRequests",
    "PriceRequestReplies",
    "PurchaseCosts",
  ],
  endpoints: () => ({}),
});

export default apiSlice;
