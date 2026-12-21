from django.contrib import admin

from .models import AdminActionLog, PlatformAdmin


@admin.register(PlatformAdmin)
class PlatformAdminAdmin(admin.ModelAdmin):
    list_display = ("user", "is_platform_admin", "is_active", "created_at")
    list_filter = ("is_platform_admin", "is_active")
    search_fields = ("user__username", "user__email")


@admin.register(AdminActionLog)
class AdminActionLogAdmin(admin.ModelAdmin):
    list_display = ("action_type", "target_type", "target_id", "admin", "timestamp")
    list_filter = ("action_type", "target_type")
    search_fields = ("reason", "admin__email")
    readonly_fields = (
        "admin",
        "action_type",
        "target_type",
        "target_id",
        "reason",
        "metadata",
        "timestamp",
    )
