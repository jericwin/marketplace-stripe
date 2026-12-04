import {
  Baby,
  Car,
  Clapperboard,
  Dumbbell,
  Gamepad2,
  Gift,
  Guitar,
  Hammer,
  House,
  Newspaper,
  Palette,
  Paperclip,
  PawPrint,
  Shirt,
  Smartphone,
  Sofa,
  Sprout,
  type LucideIcon,
} from "lucide-react";

export type Category = { slug: string; label: string; icon: LucideIcon };

// Keep in sync with the `listings_category` check constraint in the migration.
export const CATEGORIES = [
  { slug: "vehicles", label: "Vehicles", icon: Car },
  { slug: "property-rentals", label: "Property Rentals", icon: House },
  { slug: "apparel", label: "Apparel", icon: Shirt },
  { slug: "electronics", label: "Electronics", icon: Smartphone },
  { slug: "entertainment", label: "Entertainment", icon: Clapperboard },
  { slug: "family", label: "Family", icon: Baby },
  { slug: "free-stuff", label: "Free Stuff", icon: Gift },
  { slug: "garden-outdoor", label: "Garden & Outdoor", icon: Sprout },
  { slug: "hobbies", label: "Hobbies", icon: Palette },
  { slug: "home-goods", label: "Home Goods", icon: Sofa },
  { slug: "home-improvement", label: "Home Improvement", icon: Hammer },
  { slug: "musical-instruments", label: "Musical Instruments", icon: Guitar },
  { slug: "office-supplies", label: "Office Supplies", icon: Paperclip },
  { slug: "pet-supplies", label: "Pet Supplies", icon: PawPrint },
  { slug: "sporting-goods", label: "Sporting Goods", icon: Dumbbell },
  { slug: "toys-games", label: "Toys & Games", icon: Gamepad2 },
  { slug: "classifieds", label: "Classifieds", icon: Newspaper },
] as const satisfies readonly Category[];

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

export function findCategory(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
