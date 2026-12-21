from accounts.models import GuestIdentity, TimeStampedModel
from django.conf import settings
from django.db import models


class RecentSearch(TimeStampedModel):
    """
    Stores recent search queries per authenticated user or guest identity.
    Trimmed to the latest 10 entries per owner.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="recent_searches",
        null=True,
        blank=True,
    )
    guest = models.ForeignKey(
        GuestIdentity,
        on_delete=models.CASCADE,
        related_name="recent_searches",
        null=True,
        blank=True,
    )
    query = models.CharField(max_length=160, db_index=True)

    class Meta:
        ordering = ["-updated_at", "-id"]
        indexes = [
            models.Index(fields=["user", "-updated_at"]),
            models.Index(fields=["guest", "-updated_at"]),
        ]

    def __str__(self):
        owner = self.user_id or self.guest_id
        return f"RecentSearch<{owner}:{self.query}>"


class SearchLog(models.Model):
    """
    Global search event log used to compute trending search terms
    over the last 7 days via Django ORM aggregation.
    """

    query = models.CharField(max_length=160, db_index=True)
    normalized_query = models.CharField(max_length=160, db_index=True)
    searched_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-searched_at"]
        indexes = [
            models.Index(fields=["normalized_query", "searched_at"]),
        ]

    def __str__(self):
        return f"SearchLog<{self.query}>"
