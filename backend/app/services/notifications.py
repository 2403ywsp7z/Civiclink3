import json
import logging
from typing import Dict, List
from fastapi import WebSocket, WebSocketDisconnect

logger = logging.getLogger(__name__)

class ConnectionManager:
    """Manage active WebSocket connections per complaint ID."""

    def __init__(self) -> None:
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, complaint_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.setdefault(complaint_id, []).append(websocket)
        logger.debug(f"WebSocket connection added for complaint {complaint_id}")

    def disconnect(self, complaint_id: str, websocket: WebSocket) -> None:
        connections = self.active_connections.get(complaint_id, [])
        if websocket in connections:
            connections.remove(websocket)
            logger.debug(f"WebSocket disconnected from complaint {complaint_id}")
        if not connections:
            self.active_connections.pop(complaint_id, None)

    async def broadcast(self, complaint_id: str, message: dict) -> None:
        """Send a JSON message to all sockets listening to this complaint."""
        data = json.dumps(message)
        connections = self.active_connections.get(complaint_id, [])
        for ws in connections:
            try:
                await ws.send_text(data)
            except WebSocketDisconnect:
                self.disconnect(complaint_id, ws)
                logger.warning(f"WebSocket disconnected during broadcast for {complaint_id}")

# Global manager instance used by the app
notification_manager = ConnectionManager()

