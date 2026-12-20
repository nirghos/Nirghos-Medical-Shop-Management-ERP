from decimal import Decimal

from rest_framework.renderers import JSONRenderer
from rest_framework.utils.encoders import JSONEncoder


class NumberEncoder(JSONEncoder):
    """Money / quantities go out as JSON numbers (2-decimal values are exact in a double), not strings."""

    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super().default(obj)


class NumberJSONRenderer(JSONRenderer):
    encoder_class = NumberEncoder
