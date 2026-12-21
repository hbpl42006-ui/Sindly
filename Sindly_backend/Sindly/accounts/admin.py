from django.contrib import admin

from .models import CustomerAddress, CustomerProfile, GuestIdentity, PhoneOTP


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "phone_number", "phone_verified", "created_at")
    search_fields = ("user__username", "phone_number", "user__email")


@admin.register(PhoneOTP)
class PhoneOTPAdmin(admin.ModelAdmin):
    list_display = ("phone_number", "expires_at", "attempts", "consumed_at", "created_at")
    search_fields = ("phone_number",)
    readonly_fields = ("code_hash",)


@admin.register(CustomerAddress)
class CustomerAddressAdmin(admin.ModelAdmin):
    list_display = ("user", "label", "city", "pincode", "zone", "is_default")
    list_filter = ("label", "is_default", "zone")
    search_fields = ("user__username", "address_line", "city", "pincode")


@admin.register(GuestIdentity)
class GuestIdentityAdmin(admin.ModelAdmin):
    list_display = ("token", "last_seen_at", "expires_at")
    readonly_fields = ("token",)
