from datetime import timedelta

from accounts.models import PhoneOTP
from django.core.management.base import BaseCommand
from django.utils import timezone
from search.models import RecentSearch, SearchLog

from analytics.models import Coupon


class Command(BaseCommand):
    help = (
        "Periodic cleanup (run daily via cron / systemd timer): deactivates expired "
        "coupons, purges stale recent searches, search logs and old OTP records."
    )

    def handle(self, *args, **options):
        now = timezone.now()
        coupons = Coupon.objects.filter(is_active=True, valid_until__lt=now).update(is_active=False)
        recent = RecentSearch.objects.filter(updated_at__lt=now - timedelta(days=30)).delete()[0]
        logs = SearchLog.objects.filter(searched_at__lt=now - timedelta(days=30)).delete()[0]
        otps = PhoneOTP.objects.filter(created_at__lt=now - timedelta(days=1)).delete()[0]
        self.stdout.write(
            f"housekeeping: coupons_deactivated={coupons} recent_searches={recent} "
            f"search_logs={logs} otps={otps}"
        )
