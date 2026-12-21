from django.contrib import admin

from .models import Merchant, ServiceZone


@admin.register(ServiceZone)
class ServiceZoneAdmin(admin.ModelAdmin):
    list_display = ("name", "city", "is_active", "radius_km", "pincodes")
    search_fields = ("name", "city")


@admin.register(Merchant)
class MerchantAdmin(admin.ModelAdmin):
    list_display = ("name", "status", "zone")
    list_filter = ("status", "zone")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}
