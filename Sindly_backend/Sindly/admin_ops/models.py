from accounts.models import TimeStampedModel
from django.conf import settings
from django.db import models


class PlatformAdmin(TimeStampedModel):
    """
    Separate platform-level admin profile so superadmin access is kept
    distinct from merchant staff and rider accounts.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="platform_admin",
    )
    is_platform_admin = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"PlatformAdmin<{self.user.email or self.user.username}>"


class AdminActionLog(models.Model):
    """
    Immutable audit trail for every privileged admin moderation action
    (suspend/reactivate merchant, verify/reject rider, force-cancel order, etc.).
    """

    admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="admin_action_logs",
    )
    action_type = models.CharField(max_length=64, db_index=True)
    target_type = models.CharField(max_length=64, db_index=True)
    target_id = models.PositiveIntegerField()
    reason = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.action_type} {self.target_type}#{self.target_id}"
