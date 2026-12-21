from admin_ops.models import PlatformAdmin
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = "Seed a demo platform admin account (admin@sindly.test / Admin@123)."

    def handle(self, *args, **options):
        email = "admin@sindly.test"
        password = "Admin@123"
        user, created = User.objects.get_or_create(
            username=email,
            defaults={
                "email": email,
                "first_name": "Sindly",
                "last_name": "Admin",
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created:
            user.set_password(password)
            user.save(update_fields=["password"])
        PlatformAdmin.objects.get_or_create(
            user=user,
            defaults={"is_platform_admin": True, "is_active": True},
        )
        self.stdout.write(
            self.style.SUCCESS(f"Demo platform admin ready: {email} / {password}")
        )
