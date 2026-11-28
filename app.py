import os
from flask import Flask, render_template

app = Flask(__name__)


@app.route("/")
def index():
    """Serve the full-screen Love.exe butterfly heart-tunnel animation."""
    return render_template("index.html")


@app.route("/health")
def health():
    """Simple healthcheck endpoint for production deployments."""
    return {"status": "ok", "app": "Love.exe"}


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5050"))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host=host, port=port, debug=debug)
