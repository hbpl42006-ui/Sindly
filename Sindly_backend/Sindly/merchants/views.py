from rest_framework import viewsets

from .models import Merchant
from .serializers import MerchantSerializer


class MerchantViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/v1/merchants/            — list active, serviceable merchants
    GET /api/v1/merchants/?zone=<id>  — filter by service zone
    GET /api/v1/merchants/{id}/       — merchant detail
    """

    serializer_class = MerchantSerializer
    queryset = Merchant.objects.filter(status=Merchant.Status.ACTIVE).select_related(
        "zone"
    )

    def get_queryset(self):
        qs = super().get_queryset()
        zone_id = self.request.query_params.get("zone")
        if zone_id:
            qs = qs.filter(zone_id=zone_id)
        return qs
