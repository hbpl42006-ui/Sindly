from django.apps import AppConfig


class AnalyticsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "analytics"

    def ready(self):
        from accounts.models import CustomerProfile
        from django.db.models.signals import post_save

        from .signals import create_referral_code

        post_save.connect(
            create_referral_code,
            sender=CustomerProfile,
            dispatch_uid="analytics_create_referral_code",
        )
