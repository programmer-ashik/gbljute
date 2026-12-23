/**
 * Staff permissions. Each area has two levels: "view" (read only) and "edit"
 * (change data; includes view). Roles are sets of these strings, e.g. "orders:edit".
 */
export const PERMISSION_AREAS = [
  { key: "dashboard", label: "Overview", description: "Dashboard figures and reports.", levels: ["view"] },
  { key: "products", label: "Products & catalogue", description: "Products, categories, stock, templates, images and the catalogue PDF and book.", levels: ["view", "edit"] },
  { key: "orders", label: "Orders & carts", description: "Orders, payments, shipping, refunds, carts and reminders.", levels: ["view", "edit"] },
  { key: "quotations", label: "Quotations", description: "RFQs and quotations: review, price and send.", levels: ["view", "edit"] },
  { key: "suppliers", label: "Factories & price requests", description: "Factories and price requests: purchase-side data buyers never see.", levels: ["view", "edit"] },
  { key: "customers", label: "Customers", description: "Customer accounts and trade-buyer approval.", levels: ["view", "edit"] },
  { key: "reviews", label: "Reviews", description: "Read and remove product reviews.", levels: ["view", "edit"] },
  { key: "content", label: "Website content", description: "Banners, navigation, blog, certificates, partners and site settings.", levels: ["view", "edit"] },
  { key: "settings", label: "Settings", description: "Business mode, price visibility, currency, containers, email and import costs.", levels: ["view", "edit"] },
  { key: "staff", label: "Staff & roles", description: "Staff accounts, roles and permissions.", levels: ["view", "edit"] },
] as const;

export type PermissionArea = (typeof PERMISSION_AREAS)[number]["key"];
export type PermissionLevel = "view" | "edit";
export type Permission = `${PermissionArea}:${PermissionLevel}`;

export const ALL_PERMISSIONS: Permission[] = PERMISSION_AREAS.flatMap((area) =>
  area.levels.map((level) => `${area.key}:${level}` as Permission),
);

const VALID = new Set<string>(ALL_PERMISSIONS);
export const isPermission = (value: string): value is Permission => VALID.has(value);

/** Keeps only known permissions and adds "view" wherever "edit" is granted. */
export const normalizePermissions = (values: readonly string[]): Permission[] => {
  const out = new Set<Permission>();
  for (const value of values) {
    if (!isPermission(value)) continue;
    out.add(value);
    const [area, level] = value.split(":");
    if (level === "edit" && VALID.has(`${area}:view`)) out.add(`${area}:view` as Permission);
  }
  return ALL_PERMISSIONS.filter((permission) => out.has(permission));
};

/** Starting roles, created once when there are none. Admins can edit or delete them. */
export const PRESET_ROLES: { name: string; description: string; permissions: Permission[] }[] = [
  {
    name: "Sales",
    description: "Handles quotations, orders and trade buyers.",
    permissions: normalizePermissions(["dashboard:view", "products:view", "orders:edit", "quotations:edit", "customers:edit", "reviews:view"]),
  },
  {
    name: "Catalogue manager",
    description: "Keeps products, categories and the catalogue up to date.",
    permissions: normalizePermissions(["dashboard:view", "products:edit", "reviews:edit", "content:view"]),
  },
  {
    name: "Content editor",
    description: "Edits the website: banners, blog, certificates and partners.",
    permissions: normalizePermissions(["products:view", "content:edit"]),
  },
  {
    name: "Read only",
    description: "Can look at everything except staff, and change nothing.",
    permissions: normalizePermissions(PERMISSION_AREAS.filter((area) => area.key !== "staff").map((area) => `${area.key}:view`)),
  },
];
