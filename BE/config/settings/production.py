from decouple import config

from .base import *  # noqa

DEBUG = False
SECRET_KEY = config("SECRET_KEY")  # no default in production: the app refuses to start without one
if len(SECRET_KEY) < 40 or SECRET_KEY.startswith("dev-"):
    raise RuntimeError("SECRET_KEY must be a long random value (40+ characters).")

_engine = config("DB_ENGINE", default="sqlite")
if _engine == "sqlite":
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3", "OPTIONS": {"timeout": 20}}}
elif _engine == "postgres":
    DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql", "NAME": config("DB_NAME"), "USER": config("DB_USER"),
                             "PASSWORD": config("DB_PASSWORD"), "HOST": config("DB_HOST"), "PORT": config("DB_PORT", default="5432"), "CONN_MAX_AGE": 60}}
else:
    DATABASES = {"default": {"ENGINE": "django.db.backends.mysql", "NAME": config("DB_NAME"), "USER": config("DB_USER"), "PASSWORD": config("DB_PASSWORD"),
                             "HOST": config("DB_HOST"), "OPTIONS": {"charset": "utf8mb4", "init_command": "SET sql_mode='STRICT_TRANS_TABLES'"}, "CONN_MAX_AGE": 60}}

# optional URL prefix when several projects share one domain
STATIC_URL = config("STATIC_URL", default="/static/")
MEDIA_URL = config("MEDIA_URL", default="/media/")

CORS_ALLOW_ALL_ORIGINS = False
SECURE_SSL_REDIRECT = False  # PythonAnywhere terminates HTTPS at its proxy
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
REST_FRAMEWORK = {**REST_FRAMEWORK, "DEFAULT_RENDERER_CLASSES": ["common.renderers.NumberJSONRenderer"]}  # noqa
