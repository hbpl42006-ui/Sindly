"""
URL configuration for sindly_backend project.

All API routes are versioned under /api/v1/ per the documented
contract (documentation section 7 / API design principles).
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from .health import HealthCheckView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

admin.site.site_header = "Sindly Administration"
admin.site.site_title = "Sindly Admin"
admin.site.index_title = "Database & data management"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", HealthCheckView.as_view(), name="health"),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("merchants.urls")),
    path("api/v1/", include("catalog.urls")),
    path("api/v1/", include("cart.urls")),
    path("api/v1/", include("orders.urls")),
    path("api/v1/", include("merchant_portal.urls")),
    path("api/v1/", include("delivery.urls")),
    path("api/v1/", include("admin_ops.urls")),
    path("api/v1/", include("search.urls")),
    path("api/v1/", include("analytics.urls")),
    # JWT token endpoints (OTP flow lives under accounts.urls).
    path("api/v1/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/v1/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
