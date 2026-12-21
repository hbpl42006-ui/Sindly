from delivery.models import Rider
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from merchants.models import ServiceZone

User = get_user_model()


class Command(BaseCommand):
    help = "Seed demo approved delivery partner accounts."

    def handle(self, *args, **options):
        zone = ServiceZone.objects.filter(is_active=True).first()
        riders = [
            ("+919876500001", "rider_1", "Aman", "Verma", Rider.VehicleType.BIKE),
            ("+919876500002", "rider_2", "Ravi", "Kumar", Rider.VehicleType.SCOOTER),
        ]
        created = 0
        for phone, username, first, last, vehicle in riders:
            user, _ = User.objects.get_or_create(
                username=username,
                defaults={"first_name": first, "last_name": last},
            )
            _, r_created = Rider.objects.get_or_create(
                phone_number=phone,
                defaults={
                    "user": user,
                    "vehicle_type": vehicle,
                    "verification_status": Rider.VerificationStatus.APPROVED,
                    "is_online": True,
                    "zone": zone,
                },
            )
            if r_created:
                created += 1
                self.stdout.write(f"Created rider: {phone} ({first} {last})")
        self.stdout.write(self.style.SUCCESS(f"Seeded {created} rider(s)."))
