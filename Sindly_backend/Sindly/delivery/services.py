from django.db.models import Count, Q

from .models import DeliveryAssignment, Rider


def auto_assign_rider(order, exclude_rider_ids=None):
    """
    Selects the best available approved & online rider for an order:
    1. Prefer riders in the same ServiceZone as the order's merchant.
    2. Among candidates, pick the one with the fewest active assignments
       (simple round-robin / load-balancing fallback).
    Returns the newly created DeliveryAssignment, or None if no rider is online.
    """
    active_statuses = [
        DeliveryAssignment.Status.ASSIGNED,
        DeliveryAssignment.Status.ACCEPTED,
        DeliveryAssignment.Status.PICKED_UP,
    ]

    # Avoid double-assigning if an active assignment already exists.
    existing = DeliveryAssignment.objects.filter(
        order=order, status__in=active_statuses
    ).first()
    if existing is not None:
        return existing

    candidates = Rider.objects.filter(
        verification_status=Rider.VerificationStatus.APPROVED,
        is_online=True,
    )
    if exclude_rider_ids:
        candidates = candidates.exclude(id__in=exclude_rider_ids)

    candidates = candidates.annotate(
        active_count=Count(
            "assignments",
            filter=Q(assignments__status__in=active_statuses),
        )
    )

    zone_id = order.merchant.zone_id if order.merchant_id else None
    selected = None
    if zone_id is not None:
        selected = (
            candidates.filter(zone_id=zone_id)
            .order_by("active_count", "id")
            .first()
        )
    if selected is None:
        selected = candidates.order_by("active_count", "id").first()

    if selected is None:
        return None

    assignment = DeliveryAssignment.objects.create(
        order=order,
        rider=selected,
        status=DeliveryAssignment.Status.ASSIGNED,
    )
    from realtime.broadcast import broadcast_rider_assignment

    broadcast_rider_assignment(assignment)
    return assignment
