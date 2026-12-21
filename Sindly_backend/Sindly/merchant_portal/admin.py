from django.contrib import admin

from .models import MerchantStaff


@admin.register(MerchantStaff)
class MerchantStaffAdmin(admin.ModelAdmin):
    list_display = ("user", "merchant", "role", "is_active", "created_at")
    list_filter = ("role", "is_active", "merchant")
    search_fields = ("user__username", "user__email", "merchant__name")
