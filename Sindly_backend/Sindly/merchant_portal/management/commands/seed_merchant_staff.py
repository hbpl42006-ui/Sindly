from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant

User = get_user_model()


class Command(BaseCommand):
    help = "Create demo merchant staff accounts for local portal login."

    def handle(self, *args, **options):
        accounts = [
            ("chauhan-general-store", "owner@chauhan.sindly.test", "Merchant@123", "Chauhan", "Owner"),
            ("gorakhpur-fresh-mart", "owner@gorakhpur.sindly.test", "Merchant@123", "Gorakhpur", "Owner"),
        ]
        created = 0
        for slug, email, password, first_name, last_name in accounts:
            merchant = Merchant.objects.filter(slug=slug).first()
            if merchant is None:
                continue
            user, u_created = User.objects.get_or_create(
                username=email,
                defaults={
                    "email": email,
                    "first_name": first_name,
                    "last_name": last_name,
                },
            )
            if u_created:
                user.set_password(password)
                user.save(update_fields=["password"])
            _, s_created = MerchantStaff.objects.get_or_create(
                user=user,
                defaults={
                    "merchant": merchant,
                    "role": MerchantStaff.Role.OWNER,
                    "is_active": True,
                },
            )
            if s_created:
                created += 1
                self.stdout.write(f"Created staff: {email} / {password} -> {merchant.name}")
        self.stdout.write(self.style.SUCCESS(f"Seeded {created} merchant staff account(s)."))
