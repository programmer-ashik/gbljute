import { User } from "./models/user.model.js";
import { Category } from "./models/category.model.js";
import { Product } from "./models/product.model.js";
import { Cart } from "./models/cart.model.js";
import { Order } from "./models/order.model.js";
import { Review } from "./models/review.model.js";
import { Wishlist } from "./models/wishlist.model.js";
import { StockHistory } from "./models/stock-history.model.js";

import { UserRepository } from "./repositories/user.repository.js";
import { CategoryRepository } from "./repositories/category.repository.js";
import { ProductRepository } from "./repositories/product.repository.js";
import { CartRepository } from "./repositories/cart.repository.js";
import { OrderRepository } from "./repositories/order.repository.js";
import { ReviewRepository } from "./repositories/review.repository.js";
import { WishlistRepository } from "./repositories/wishlist.repository.js";
import { StockHistoryRepository } from "./repositories/stock-history.repository.js";

import { UserService } from "./services/user.service.js";
import { CategoryService } from "./services/category.service.js";
import { ProductService } from "./services/product.service.js";
import { CartService } from "./services/cart.service.js";
import { OrderService } from "./services/order.service.js";
import { ReviewService } from "./services/review.service.js";
import { WishlistService } from "./services/wishlist.service.js";
import { StockService } from "./services/stock.service.js";
import { AdminService } from "./services/admin.service.js";

import { UserController } from "./controllers/user.controller.js";
import { CategoryController } from "./controllers/category.controller.js";
import { ProductController } from "./controllers/product.controller.js";
import { CartController } from "./controllers/cart.controller.js";
import { OrderController } from "./controllers/order.controller.js";
import { ReviewController } from "./controllers/review.controller.js";
import { WishlistController } from "./controllers/wishlist.controller.js";
import { AdminController } from "./controllers/admin.controller.js";
import { PaymentController } from "./controllers/payment.controller.js";

const userRepo = new UserRepository(User);
const categoryRepo = new CategoryRepository(Category);
const productRepo = new ProductRepository(Product);
const cartRepo = new CartRepository(Cart);
const orderRepo = new OrderRepository(Order);
const reviewRepo = new ReviewRepository(Review);
const wishlistRepo = new WishlistRepository(Wishlist);
const stockHistoryRepo = new StockHistoryRepository(StockHistory);

const userService = new UserService(userRepo);
const categoryService = new CategoryService(categoryRepo, productRepo);
const productService = new ProductService(productRepo, categoryRepo);
const cartService = new CartService(cartRepo, productRepo, userRepo);
const orderService = new OrderService(
  orderRepo,
  cartRepo,
  productRepo,
  stockHistoryRepo,
  userRepo,
);
const reviewService = new ReviewService(reviewRepo, productRepo, orderRepo);
const wishlistService = new WishlistService(wishlistRepo, productRepo);
const stockService = new StockService(productRepo, stockHistoryRepo);
const adminService = new AdminService(
  userRepo,
  productRepo,
  orderRepo,
  cartRepo,
  reviewRepo,
  wishlistRepo,
  stockHistoryRepo,
);

export const userController = new UserController(userService);
export const categoryController = new CategoryController(categoryService);
export const productController = new ProductController(productService);
export const cartController = new CartController(cartService);
export const orderController = new OrderController(orderService);
export const reviewController = new ReviewController(reviewService);
export const wishlistController = new WishlistController(wishlistService);
export const adminController = new AdminController(
  adminService,
  stockService,
  cartService,
);
export const paymentController = new PaymentController(cartService);
