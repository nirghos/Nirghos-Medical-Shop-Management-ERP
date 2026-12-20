from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return response
    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        message, errors = str(data["detail"]), None
    else:
        message, errors = "Validation failed" if response.status_code == 400 else "Request failed", data
    response.data = {"success": False, "message": message, "errors": errors}
    return response
