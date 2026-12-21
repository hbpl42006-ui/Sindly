"""
Seeds a small, realistic demo dataset so the React Native app has
something to browse against immediately: 1 service zone, 3 merchants,
4 categories, several products each with 1-3 variants, and inventory
for every variant.

Usage: python manage.py seed_demo_data [--flush]
"""

from catalog.models import Category, Product, ProductVariant
from django.core.management.base import BaseCommand
from django.db import transaction
from inventory.models import Inventory
from merchants.models import Merchant, ServiceZone


class Command(BaseCommand):
    help = "Seed demo categories, merchants, products, variants and inventory."

    def add_arguments(self, parser):
        parser.add_argument(
            "--flush",
            action="store_true",
            help="Delete existing demo-seeded records before re-creating them.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["flush"]:
            self.stdout.write("Flushing existing catalog/merchant data...")
            ProductVariant.objects.all().delete()
            Product.objects.all().delete()
            Category.objects.all().delete()
            Merchant.objects.all().delete()
            ServiceZone.objects.all().delete()

        zone, created = ServiceZone.objects.get_or_create(
            name="Lucknow Central",
            defaults={
                "city": "Lucknow",
                "is_active": True,
                "pincodes": [
                    "226001",
                    "226002",
                    "226003",
                    "226010",
                    "226016",
                    "226020",
                    "226024",
                ],
                "center_latitude": "26.846700",
                "center_longitude": "80.946200",
                "radius_km": "15.00",
            },
        )
        if not created and not zone.pincodes:
            zone.pincodes = [
                "226001",
                "226002",
                "226003",
                "226010",
                "226016",
                "226020",
                "226024",
            ]
            zone.center_latitude = "26.846700"
            zone.center_longitude = "80.946200"
            zone.radius_km = "15.00"
            zone.save(
                update_fields=[
                    "pincodes",
                    "center_latitude",
                    "center_longitude",
                    "radius_km",
                    "updated_at",
                ]
            )

        categories = {}
        for i, name in enumerate(["Grocery", "Fruits & Vegetables", "Dairy & Eggs", "Snacks"]):
            cat, _ = Category.objects.get_or_create(
                slug=name.lower().replace(" & ", "-").replace(" ", "-"),
                defaults={"name": name, "sort_order": i},
            )
            categories[name] = cat

        merchants_data = [
            {
                "name": "Chauhan General Store",
                "slug": "chauhan-general-store",
                "description": "Everyday grocery and household essentials.",
                "image_url": "",
                "products": [
                    ("Basmati Rice", "Grocery", [("1 kg", "RICE-1KG", "180.00", 40), ("5 kg", "RICE-5KG", "850.00", 15)]),
                    ("Toor Dal", "Grocery", [("500 g", "DAL-500G", "75.00", 60), ("1 kg", "DAL-1KG", "145.00", 30)]),
                    ("Sunflower Oil", "Grocery", [("1 L", "OIL-1L", "160.00", 25)]),
                    ("Potato Chips", "Snacks", [("Classic Salted", "CHIP-SALT", "20.00", 100), ("Masala", "CHIP-MASALA", "20.00", 80)]),
                ],
            },
            {
                "name": "Gorakhpur Fresh Mart",
                "slug": "gorakhpur-fresh-mart",
                "description": "Fresh fruits, vegetables and dairy, sourced daily.",
                "image_url": "",
                "products": [
                    ("Tomato", "Fruits & Vegetables", [("500 g", "TOM-500G", "18.00", 90), ("1 kg", "TOM-1KG", "34.00", 60)]),
                    ("Onion", "Fruits & Vegetables", [("1 kg", "ONI-1KG", "32.00", 70)]),
                    ("Banana", "Fruits & Vegetables", [("Dozen", "BAN-DOZ", "48.00", 40)]),
                    ("Toned Milk", "Dairy & Eggs", [("500 ml", "MILK-500ML", "28.00", 50), ("1 L", "MILK-1L", "54.00", 35)]),
                    ("Farm Eggs", "Dairy & Eggs", [("6 pcs", "EGG-6", "42.00", 45), ("12 pcs", "EGG-12", "78.00", 25)]),
                ],
            },
            {
                "name": "Kushinagar Snacks Hub",
                "slug": "kushinagar-snacks-hub",
                "description": "Namkeen, biscuits and quick bites.",
                "image_url": "",
                "products": [
                    ("Namkeen Mixture", "Snacks", [("200 g", "NAM-200G", "45.00", 55)]),
                    ("Glucose Biscuits", "Snacks", [("Pack of 2", "BISC-2PK", "20.00", 120)]),
                    ("Masala Peanuts", "Snacks", [("150 g", "PEAN-150G", "35.00", 70)]),
                ],
            },
        ]

        for m in merchants_data:
            merchant, _ = Merchant.objects.get_or_create(
                slug=m["slug"],
                defaults={
                    "name": m["name"],
                    "description": m["description"],
                    "image_url": m["image_url"],
                    "status": Merchant.Status.ACTIVE,
                    "zone": zone,
                },
            )
            for product_name, category_name, variants in m["products"]:
                product, _ = Product.objects.get_or_create(
                    merchant=merchant,
                    slug=product_name.lower().replace(" ", "-"),
                    defaults={
                        "name": product_name,
                        "category": categories[category_name],
                        "description": f"{product_name} from {merchant.name}.",
                        "is_active": True,
                    },
                )
                for order, (variant_name, sku, price, stock) in enumerate(variants):
                    variant, _ = ProductVariant.objects.get_or_create(
                        sku=sku,
                        defaults={
                            "product": product,
                            "name": variant_name,
                            "price": price,
                            "sort_order": order,
                        },
                    )
                    Inventory.objects.get_or_create(
                        variant=variant,
                        defaults={"quantity_available": stock, "is_in_stock": True},
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {Merchant.objects.count()} merchants, "
                f"{Category.objects.count()} categories, "
                f"{Product.objects.count()} products, "
                f"{ProductVariant.objects.count()} variants."
            )
        )
