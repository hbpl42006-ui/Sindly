from django.core.management.base import BaseCommand
from merchants.models import ServiceZone


class Command(BaseCommand):
    help = "Seed Kushinagar district service zones so they appear in Merchants, Riders, and address validation."

    def handle(self, *args, **options):
        zones = [
            {
                "name": "Tamkuhi Raj",
                "city": "Kushinagar",
                "pincodes": ["274407"],
                "center_latitude": "26.697500",
                "center_longitude": "84.139400",
                "radius_km": "10.00",
            },
            {
                "name": "Tamkuhi Road",
                "city": "Kushinagar",
                "pincodes": ["274406"],
                "center_latitude": "26.743800",
                "center_longitude": "84.170200",
                "radius_km": "10.00",
            },
            {
                "name": "Fazilnagar",
                "city": "Kushinagar",
                "pincodes": ["274401"],
                "center_latitude": "26.686900",
                "center_longitude": "84.035700",
                "radius_km": "10.00",
            },
            {
                "name": "Samhur Bazar",
                "city": "Kushinagar",
                "pincodes": ["274407", "274406"],
                "center_latitude": "26.720000",
                "center_longitude": "84.150000",
                "radius_km": "8.00",
            },
            {
                "name": "Padrauna",
                "city": "Kushinagar",
                "pincodes": ["274304"],
                "center_latitude": "26.902600",
                "center_longitude": "83.980600",
                "radius_km": "12.00",
            },
            {
                "name": "Kasia (Kushinagar)",
                "city": "Kushinagar",
                "pincodes": ["274402"],
                "center_latitude": "26.740300",
                "center_longitude": "83.920400",
                "radius_km": "12.00",
            },
            {
                "name": "Seorahi",
                "city": "Kushinagar",
                "pincodes": ["274406"],
                "center_latitude": "26.715500",
                "center_longitude": "84.187000",
                "radius_km": "10.00",
            },
            {
                "name": "Hata",
                "city": "Kushinagar",
                "pincodes": ["274203"],
                "center_latitude": "26.745000",
                "center_longitude": "83.738000",
                "radius_km": "10.00",
            },
            {
                "name": "Kaptanganj",
                "city": "Kushinagar",
                "pincodes": ["274301"],
                "center_latitude": "26.935500",
                "center_longitude": "83.711500",
                "radius_km": "10.00",
            },
        ]

        created_count = 0
        for z in zones:
            _, created = ServiceZone.objects.update_or_create(
                name=z["name"],
                defaults={
                    "city": z["city"],
                    "is_active": True,
                    "pincodes": z["pincodes"],
                    "center_latitude": z["center_latitude"],
                    "center_longitude": z["center_longitude"],
                    "radius_km": z["radius_km"],
                },
            )
            if created:
                created_count += 1
                self.stdout.write(f"Added zone: {z['name']} ({z['city']})")

        self.stdout.write(
            self.style.SUCCESS(
                f"Kushinagar zones ready ({created_count} new, {ServiceZone.objects.count()} total)."
            )
        )
