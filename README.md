# Notice Board – Technical Documentation

[Campus Bulletin: design references, before/after previews and test guide](docs/campus-bulletin.md)

[Vercel frontend deployment and release checklist](docs/vercel-deployment.md)

## Tech Stack
### Backend
- Node.js
- Express.js
- Database: PostgreSQL (Neon)

### Frontend
- JavaScript
- React

---

## Project Structure
- backend/ → Backend service
- frontend/ → Frontend application

All backend code must be written inside `backend/src`  
All frontend code must be written inside `frontend/src`

---

## Environment Rules
- `.env` files must NOT be committed
- Use `backend/.env.sample` as reference

---

## Branching Rules
- `main` → structure & final merged code only
- `backend-dev` → backend development
- `frontend-dev` → frontend development

Direct pushes to `main` are not allowed.

---

## Development Notes
- Backend runs independently of frontend
- Frontend consumes backend via REST APIs
- Backend defines API contracts
