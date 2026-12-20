import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import {
  CreateProductPage,
  CategoriesPage,
  CartsPage,
  DashboardHomePage,
  EditProductPage,
  LoginPage,
  OrdersPage,
  ProductDetailPage,
  ProductsPage,
  ReviewsPage,
  SettingsPage,
  StaffPage,
  AcceptInvitePage,
  SiteSettingsPage,
  BannersPage,
  CatalogueRailPage,
  NavigationPage,
  SocialLinksPage,
  CertificatesPage,
  PartnersPage,
  BlogAdminPage,
  UsersPage,
  TemplatesPage,
  PrintOptionsPage,
  QuotationsPage,
  QuotationTemplatePage,
  ImportCostPage,
  PortsPage,
  FrontTemplatesPage,
  BookViewSettingsPage,
  PdfTemplatePage,
  FactoriesPage,
  PriceRequestsPage,
  PriceRequestEditorPage,
} from '@/pages';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<DashboardHomePage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<CreateProductPage />} />
          <Route path="products/:id/edit" element={<EditProductPage />} />
          <Route path="products/:id" element={<ProductDetailPage />} />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="print-options" element={<PrintOptionsPage />} />
          <Route path="front-templates" element={<FrontTemplatesPage />} />
          <Route path="book-view" element={<BookViewSettingsPage />} />
          <Route path="pdf-template" element={<PdfTemplatePage />} />
          <Route path="quotations" element={<QuotationsPage />} />
          <Route path="quotations/template" element={<QuotationTemplatePage />} />
          <Route path="import-cost" element={<ImportCostPage />} />
          <Route path="ports" element={<PortsPage />} />
          <Route path="factories" element={<FactoriesPage />} />
          <Route path="price-requests" element={<PriceRequestsPage />} />
          <Route path="price-requests/:id" element={<PriceRequestEditorPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="carts" element={<CartsPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="website" element={<SiteSettingsPage />} />
          <Route path="website/nav" element={<NavigationPage />} />
          <Route path="website/social" element={<SocialLinksPage />} />
          <Route path="website/banners" element={<BannersPage />} />
          <Route path="website/catalogue-rail" element={<CatalogueRailPage />} />
          <Route path="website/blog" element={<BlogAdminPage />} />
          <Route path="website/certificates" element={<CertificatesPage />} />
          <Route path="website/partners" element={<PartnersPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="staff" element={<StaffPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
