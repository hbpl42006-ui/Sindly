import { Apple, Baby, Cake, Candy, Coffee, Cookie, Milk, Package, PawPrint, Pill, ShoppingBasket, Sparkles, SprayCan, Store, Utensils } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface Kind { key: string; icon: LucideIcon; from: string; to: string; fg: string }

/** Soft gradient + line icon per product/store type (used until real photos exist). */
const KINDS: (Kind & { words: string[] })[] = [
  { key: "fresh", icon: Apple, from: "#EAF7EC", to: "#CBEBD3", fg: "#2E8B57", words: ["fruit", "veg", "fresh", "sabzi", "apple", "tomato", "onion", "potato", "mango", "banana"] },
  { key: "dairy", icon: Milk, from: "#EAF2FF", to: "#CFE0FA", fg: "#3A6FC4", words: ["dairy", "milk", "egg", "paneer", "curd", "butter", "cheese", "ghee"] },
  { key: "snacks", icon: Cookie, from: "#FFF6D6", to: "#FBE6A0", fg: "#B98600", words: ["snack", "chip", "biscuit", "namkeen", "cookie", "samosa", "chaat"] },
  { key: "drinks", icon: Coffee, from: "#FBEEE4", to: "#F1D3BD", fg: "#A35A2A", words: ["drink", "bev", "tea", "coffee", "juice", "cola", "water"] },
  { key: "meal", icon: Utensils, from: "#FFEDE3", to: "#FFD3BB", fg: "#D2531A", words: ["biryani", "rice", "food", "pizza", "burger", "roll", "wrap", "chinese", "north indian", "south indian", "breakfast", "restaurant", "kitchen"] },
  { key: "sweet", icon: Cake, from: "#FDECF3", to: "#F8CFE0", fg: "#C2457A", words: ["sweet", "mithai", "cake", "bakery", "dessert", "ice cream", "jamun", "gulab"] },
  { key: "care", icon: Sparkles, from: "#F2ECFF", to: "#DDD0FA", fg: "#6B4BC4", words: ["care", "beauty", "soap", "shampoo", "cosmetic"] },
  { key: "pharmacy", icon: Pill, from: "#E6F7F7", to: "#C4EBEB", fg: "#1F8F8F", words: ["pharmacy", "medic", "wellness", "health"] },
  { key: "home", icon: SprayCan, from: "#EEF1F4", to: "#D9DFE6", fg: "#5A6B7D", words: ["household", "cleaning", "home", "detergent"] },
  { key: "baby", icon: Baby, from: "#FFF0F0", to: "#FDD6D6", fg: "#CF5B5B", words: ["baby", "kid"] },
  { key: "pet", icon: PawPrint, from: "#F5EFE6", to: "#E6D8C3", fg: "#8A6A3E", words: ["pet", "dog", "cat"] },
  { key: "sweetcandy", icon: Candy, from: "#FFEFF8", to: "#F9D2EA", fg: "#B2418A", words: ["candy", "chocolate", "toffee"] },
  { key: "grocery", icon: ShoppingBasket, from: "#FFF3E4", to: "#F9DDB8", fg: "#B7691B", words: ["grocery", "staple", "atta", "dal", "masala", "spice", "oil", "kirana", "general"] },
];
const STORE: Kind = { key: "store", icon: Store, from: "#FFF0E6", to: "#FFD9C2", fg: "#E85A00" };
const FALLBACK: Kind = { key: "pack", icon: Package, from: "#FFF3E4", to: "#F9DDB8", fg: "#B7691B" };

export function kindFor(...hints: (string | undefined | null)[]): Kind {
  for (const h of hints) {
    const t = (h || "").toLowerCase();
    if (!t) continue;
    const hit = KINDS.find((k) => k.words.some((w) => t.includes(w)));
    if (hit) return hit;
  }
  return FALLBACK;
}
export const storeKind = (name: string, description?: string): Kind => {
  const hit = KINDS.find((k) => k.words.some((w) => `${name} ${description || ""}`.toLowerCase().includes(w)));
  return hit && hit.key !== "grocery" ? hit : { ...STORE, icon: hit?.icon ?? STORE.icon };
};

export function KindArt({ kind, className = "", iconClass = "h-1/2 w-1/2" }: { kind: Kind; className?: string; iconClass?: string }) {
  const Icon = kind.icon;
  return (
    <div
      aria-hidden
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{ background: `linear-gradient(145deg, ${kind.from}, ${kind.to})` }}
    >
      <span className="absolute -right-[18%] -top-[18%] h-[60%] w-[60%] rounded-full bg-white/40" />
      <span className="absolute -bottom-[22%] -left-[12%] h-[50%] w-[50%] rounded-full bg-white/30" />
      <Icon className={`relative ${iconClass}`} style={{ color: kind.fg }} strokeWidth={1.5} />
    </div>
  );
}
