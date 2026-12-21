from rest_framework import serializers

from .models import Merchant, ServiceZone


class ServiceZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceZone
        fields = ["id", "name", "city", "is_active"]


class MerchantSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")

    class Meta:
        model = Merchant
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "image_url",
            "status",
            "zone",
            "zone_name",
            "address_line",
            "latitude",
            "longitude",
            "opens_at",
            "closes_at",
        ]
