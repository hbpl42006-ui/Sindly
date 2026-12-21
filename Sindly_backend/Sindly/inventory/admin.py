from django.contrib import admin

from .models import Inventory


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = ("variant", "quantity_available", "is_in_stock")
    search_fields = ("variant__sku", "variant__product__name")
