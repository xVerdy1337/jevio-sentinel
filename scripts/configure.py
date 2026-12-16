from pathlib import Path
import secrets
import os

env = Path(__file__).resolve().parents[1] / ".env"
if env.exists():
    print("Using existing .env")
else:
    with os.fdopen(
        os.open(env, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w"
    ) as out:
        print("ADMIN_PASSWORD=" + secrets.token_urlsafe(20), file=out)
        print("POSTGRES_PASSWORD=" + secrets.token_hex(24), file=out)
    print("Created .env. Sign in as admin with ADMIN_PASSWORD from this file.")
