# backend/main.py

import os
import uuid
from typing import Dict

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_core.output_parsers import StrOutputParser

from security import validate_token

# -----------------------------------
# Environment setup
# -----------------------------------
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL_NAME = os.getenv("GEMINI_MODEL_NAME", "gemini-2.0-flash")
GEMINI_BASE_URL = os.getenv(
    "GEMINI_BASE_URL",
    "https://generativelanguage.googleapis.com/v1beta/openai/",
)

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY not set")

# -----------------------------------
# FastAPI app
# -----------------------------------
app = FastAPI(title="Secure Stateful Trip Planner Agent")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -----------------------------------
# LLM setup
# -----------------------------------
llm = ChatOpenAI(
    api_key=GEMINI_API_KEY,
    model=GEMINI_MODEL_NAME,
    base_url=GEMINI_BASE_URL,
    streaming=True,
)

# -----------------------------------
# Prompt + Memory
# -----------------------------------
prompt = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a helpful trip and travel planner. "
            "Remember locations, dates, preferences, and budget for this session.",
        ),
        MessagesPlaceholder(variable_name="chat_history"),
        ("user", "{input}"),
    ]
)

store: Dict[str, InMemoryChatMessageHistory] = {}


def get_session_history(session_id: str) -> InMemoryChatMessageHistory:
    if session_id not in store:
        store[session_id] = InMemoryChatMessageHistory()
    return store[session_id]


core_chain = prompt | llm | StrOutputParser()

stateful_chain = RunnableWithMessageHistory(
    runnable=core_chain,
    get_session_history=get_session_history,
    input_messages_key="input",
    history_messages_key="chat_history",
)

# -----------------------------------
# Schemas
# -----------------------------------
class QueryInput(BaseModel):
    query: str
    session_id: str


# -----------------------------------
# Routes
# -----------------------------------
@app.get("/new-session")
def new_session():
    return {"session_id": str(uuid.uuid4())}


@app.post("/route_query")
async def route_query(
    data: QueryInput,
    token_payload: dict = Depends(validate_token),
):
    # ---- Role-based restriction ----
    roles = token_payload.get("https://stateful-agent.com/roles", [])

    if "admin" in roles:
        raise HTTPException(
            status_code=403,
            detail="Admin users are not allowed to access this endpoint",
        )

    config = {"configurable": {"session_id": data.session_id}}

    async def stream():
        for chunk in stateful_chain.stream(
            {"input": data.query}, config=config
        ):
            yield f"data: {chunk}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


# -----------------------------------
# Local run
# -----------------------------------
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
