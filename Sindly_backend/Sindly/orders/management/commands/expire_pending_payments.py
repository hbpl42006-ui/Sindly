import logging
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from orders import payments
from orders.models import Order

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = (
        "Safety net for abandoned online payments (run every ~5 min via systemd timer): "
        "reconciles stale payment_pending orders with Cashfree; anything still unpaid "
        "is cancelled and its reserved stock released."
    )

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(minutes=settings.PAYMENT_PENDING_EXPIRY_MINUTES)
        stale = list(
            Order.objects.filter(status=Order.Status.PAYMENT_PENDING, created_at__lt=cutoff)
        )
        confirmed = cancelled = 0
        for order in stale:
            try:
                if payments.is_configured():
                    payments.sync_from_cashfree(order)
            except payments.CashfreeError:
                logger.warning("Reconcile failed for %s; will retry", order.order_number)
                continue
            order.refresh_from_db()
            if order.status == Order.Status.PAYMENT_PENDING:
                result = payments.apply_payment_outcome(
                    order.order_number, "failed", gateway_status="EXPIRED_LOCAL"
                )
                cancelled += result == "cancelled"
            elif order.status == Order.Status.CONFIRMED:
                confirmed += 1
        self.stdout.write(f"expire_pending_payments: checked={len(stale)} confirmed={confirmed} cancelled={cancelled}")
