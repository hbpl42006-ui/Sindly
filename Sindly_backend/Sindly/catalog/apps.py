from django.apps import AppConfig


class CatalogConfig(AppConfig):
    name = "catalog"

    def ready(self):
        from django.db.models.signals import post_delete, post_save
        from sindly_backend.cache_utils import invalidate

        from .models import Category

        def _invalidate(**kwargs):
            invalidate("categories")

        post_save.connect(_invalidate, sender=Category, weak=False, dispatch_uid="cat_cache_save")
        post_delete.connect(_invalidate, sender=Category, weak=False, dispatch_uid="cat_cache_del")
