"""Random credentials for isolated test fixtures."""
import secrets

USER_PASSWORD = secrets.token_urlsafe(24)
ADMIN_PASSWORD = secrets.token_urlsafe(24)
SIGNUP_PASSWORD = secrets.token_urlsafe(24)
