from alembic.config import Config
from alembic import command
import os

# Ensure path to alembic.ini is absolute
alembic_ini = r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/alembic.ini"
config = Config(alembic_ini)
# Run upgrade to head
command.upgrade(config, "head")
print("Alembic upgrade completed.")

