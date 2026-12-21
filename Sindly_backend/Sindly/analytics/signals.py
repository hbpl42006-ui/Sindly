def create_referral_code(sender, instance, created, **kwargs):
    """Auto-generate a referral code when a customer signs up."""
    if created:
        from .services import get_or_create_referral_code

        get_or_create_referral_code(instance.user)
