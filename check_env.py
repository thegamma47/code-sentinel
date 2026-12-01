import os
from dotenv import load_dotenv

load_dotenv()
print("Python is working!")
print("Env file loaded:", os.getenv("GITHUB_TOKEN") is not None)