from django.contrib import admin

from .models import DeliveryAssignment, Rider, RiderLocationEvent


@admin.register(Rider)
class RiderAdmin(admin.ModelAdmin):
    list_display = (
        "phone_number",
        "vehicle_type",
        "verification_status",
        "is_online",
        "zone",
        "last_location_at",
    )
    list_filter = ("verification_status", "is_online", "vehicle_type", "zone")
    search_fields = ("phone_number", "user__username")


@admin.register(DeliveryAssignment)
class DeliveryAssignmentAdmin(admin.ModelAdmin):
    list_display = ("order", "rider", "status", "assigned_at", "accepted_at", "delivered_at")
    list_filter = ("status",)
    search_fields = ("order__order_number", "rider__phone_number")


@admin.register(RiderLocationEvent)
class RiderLocationEventAdmin(admin.ModelAdmin):
    list_display = ("rider", "assignment", "latitude", "longitude", "recorded_at")
    list_filter = ("rider",)
