from django.db import migrations

# (name, slug) - added idempotently by slug; existing categories are never modified.
NEW_CATEGORIES = [
    ("Biryani & Rice", "biryani-rice"),
    ("Fast Food", "fast-food"),
    ("Samosa & Chaat", "samosa-chaat"),
    ("Sweets & Mithai", "sweets-mithai"),
    ("Bakery & Cakes", "bakery-cakes"),
    ("Beverages", "beverages"),
    ("Ice Cream & Desserts", "ice-cream-desserts"),
    ("Breakfast", "breakfast"),
    ("North Indian", "north-indian"),
    ("South Indian", "south-indian"),
    ("Chinese", "chinese"),
    ("Pizza & Burgers", "pizza-burgers"),
    ("Rolls & Wraps", "rolls-wraps"),
    ("Tea & Coffee", "tea-coffee"),
    ("Dry Fruits & Nuts", "dry-fruits-nuts"),
    ("Staples (Atta, Rice, Dal)", "staples-atta-rice-dal"),
    ("Spices & Masala", "spices-masala"),
    ("Oil & Ghee", "oil-ghee"),
    ("Personal Care", "personal-care"),
    ("Household & Cleaning", "household-cleaning"),
    ("Baby Care", "baby-care"),
    ("Pharmacy & Wellness", "pharmacy-wellness"),
    ("Stationery", "stationery"),
    ("Pet Supplies", "pet-supplies"),
    ("Frozen Food", "frozen-food"),
    ("Meat & Fish", "meat-fish"),
]


def add_categories(apps, schema_editor):
    Category = apps.get_model("catalog", "Category")
    start = 100
    for i, (name, slug) in enumerate(NEW_CATEGORIES):
        Category.objects.get_or_create(
            slug=slug, defaults={"name": name, "sort_order": start + i, "is_active": True}
        )


def noop(apps, schema_editor):
    # Categories may already have products; never delete on rollback.
    pass


class Migration(migrations.Migration):
    dependencies = [("catalog", "0002_alter_product_name_and_more")]
    operations = [migrations.RunPython(add_categories, noop)]
