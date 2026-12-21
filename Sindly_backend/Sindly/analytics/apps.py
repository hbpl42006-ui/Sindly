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
        from django.db.models.signals import post_delete
        from sindly_backend.cache_utils import invalidate

        from .models import Announcement

        def _invalidate(**kwargs):
            invalidate("announcements")

        post_save.connect(_invalidate, sender=Announcement, weak=False, dispatch_uid="ann_cache_save")
        post_delete.connect(_invalidate, sender=Announcement, weak=False, dispatch_uid="ann_cache_del")
