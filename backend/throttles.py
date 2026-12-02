from rest_framework.throttling import ScopedRateThrottle


class ActionScopedThrottleMixin:
    throttle_scopes = {}

    def get_throttles(self):
        throttles = super().get_throttles()
        scope = self.throttle_scopes.get(getattr(self, "action", None))
        if scope:
            self.throttle_scope = scope
            throttles.append(ScopedRateThrottle())
        return throttles
