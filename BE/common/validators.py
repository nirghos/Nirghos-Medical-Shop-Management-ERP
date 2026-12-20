from django.core.exceptions import ValidationError

MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_FILE_BYTES = 5 * 1024 * 1024


def validate_image_size(f):
    if f and f.size > MAX_IMAGE_BYTES:
        raise ValidationError("Image is too large (maximum 2 MB).")


def validate_file_size(f):
    if f and f.size > MAX_FILE_BYTES:
        raise ValidationError("File is too large (maximum 5 MB).")
