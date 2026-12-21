from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r"^ws/orders/(?P<order_id>\d+)/$", consumers.OrderStatusConsumer.as_asgi()),
    re_path(r"^ws/merchant/orders/$", consumers.MerchantOrdersConsumer.as_asgi()),
    re_path(r"^ws/rider/assignments/$", consumers.RiderAssignmentConsumer.as_asgi()),
    re_path(r"^ws/admin/dashboard/$", consumers.AdminDashboardConsumer.as_asgi()),
]
