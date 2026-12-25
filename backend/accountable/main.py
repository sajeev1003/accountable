"""Builds the app from each area's routes, and starts it."""

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from accountable.core.db import open_database
from accountable.core.errors import add_error_handlers
from accountable.core.settings import Settings, load_settings
from accountable.crm import sample_data
from accountable.crm.routes import router as crm_router

# The names this computer goes by. A web page elsewhere can point its own name at 127.0.0.1 (DNS rebinding) to reach
# the backend through the browser. Its requests still carry that name, so they're refused.
THIS_COMPUTER = ["localhost", "127.0.0.1"]


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(title="Accountable")
    app.state.engine = open_database(settings.db_path, fill=sample_data.fill)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=THIS_COMPUTER)
    add_error_handlers(app)
    app.include_router(crm_router)
    if settings.testing:
        from accountable import testing

        app.include_router(testing.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


if __name__ == "__main__":
    settings = load_settings()
    # 127.0.0.1 keeps it off the network: only this computer can reach it.
    uvicorn.run(
        create_app(settings),
        host="127.0.0.1",
        port=settings.api_port,
        log_level="warning",
        timeout_graceful_shutdown=2,
    )
