import os
from flask import Flask, render_template, request

app = Flask(__name__)


@app.after_request
def add_cache_headers(response):
    """Apply aggressive caching for immutable audio and sensible caching for static assets."""
    path = request.path
    if path.startswith("/static/audio/"):
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    elif path.startswith("/static/"):
        response.headers["Cache-Control"] = "public, max-age=86400, stale-while-revalidate=604800"
    elif response.mimetype == "text/html":
        response.headers["Cache-Control"] = "public, max-age=0, must-revalidate"
    return response


@app.route("/")
def index():
    """Serve the artwork web application (defaults to Pointillism Lily)."""
    return render_template("index.html", default_art="lily")


@app.route("/lily")
def lily():
    """Direct route for Pointillism Lily artwork."""
    return render_template("index.html", default_art="lily")


@app.route("/butterfly")
def butterfly():
    """Direct route for Love.exe Butterfly Heart Tunnel artwork."""
    return render_template("index.html", default_art="butterfly")


@app.route("/health")
def health():
    """Simple healthcheck endpoint for production deployments."""
    return {"status": "ok", "app": "Creative-Artwork-Suite"}


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5050"))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host=host, port=port, debug=debug)
