# BillSplitter

A full stack group expense manager. Friends create a group, add shared expenses, split them among selected members, and see the minimum number of payments needed to settle up. Similar in idea to Splitwise.

**Backend:** Python, Django, Django REST Framework (DRF), JWT authentication, SQLite
**Frontend:** React.js (loaded from a CDN with hooks), HTML, CSS, JavaScript

## Features

- Register and log in with a mobile number and password (custom Django authentication backend)
- JWT-based authentication: the server issues a signed token on login and the React client sends it as a `Bearer` header on every request
- Create groups with member names and share a unique 6-character join code
- Join a group using its code
- Add expenses and split them among selected members using checkboxes (or all members)
- Per-person balances and transaction history
- Settle Up using the Minimum Cash Flow Algorithm, which gives the fewest payments needed to clear all debts
- Deleting a group removes its members, transactions and splits automatically (`ON DELETE CASCADE`)

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend framework | Django, Django REST Framework |
| Authentication | JWT (`djangorestframework-simplejwt`), custom `MobileBackend` |
| Database | SQLite, 5 related tables (User, Group, Member, Transaction, Split) |
| CORS | `django-cors-headers` |
| Frontend | React.js via CDN (hooks: `useState`, `useEffect`), `fetch` with async/await |

## Project Structure

```
billsplitter_project/
├── manage.py
├── requirements.txt
├── billsplitter_project/     # Django settings, root URLs, JWT and CORS config
├── api/
│   ├── models.py             # User, Group, Member, Transaction, Split
│   ├── serializers.py        # DRF serializers
│   ├── views.py              # API views and settle-up algorithm
│   ├── backends.py           # Mobile-number login backend
│   ├── urls.py               # API routes
│   └── migrations/
└── frontend/
    ├── index.html
    ├── css/style.css
    └── js/
        ├── api.js            # fetch wrappers and JWT header
        └── app.js            # React components
```

## API Endpoints

All endpoints are under `/api/`. Everything except register and login requires `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/register/` | Create an account |
| POST | `/login/` | Log in and receive a JWT |
| GET | `/me/` | Current user |
| GET | `/groups/` | List your groups |
| POST | `/groups/` | Create a group |
| DELETE | `/groups/<id>/` | Delete a group |
| POST | `/groups/join/` | Join a group with a code |
| POST | `/transactions/` | Add an expense and split it |
| GET | `/groups/<id>/expenses/` | Expenses of a group |
| GET | `/groups/<id>/settle/` | Minimum payments to settle up |
| GET | `/history/` | Your transaction history |

## Getting Started

1. Clone the repository and open the project folder (the one with `manage.py`):

   ```
   git clone https://github.com/Shewalenitin5170/Billsplitter.git
   cd Billsplitter
   ```

2. Create and activate a virtual environment:

   ```
   python -m venv venv
   venv\Scripts\activate          # Windows
   source venv/bin/activate       # macOS / Linux
   ```

3. Install dependencies:

   ```
   pip install -r requirements.txt
   ```

4. Set up the database and start the server:

   ```
   python manage.py migrate
   python manage.py runserver
   ```

   The API is now running at `http://127.0.0.1:8000/api/`.

5. Open `frontend/index.html` with VS Code Live Server (or directly in a browser).

6. Register with a mobile number and password, create a group, share its code, add expenses and use Settle Up.

## How JWT Authentication Works

1. `POST /api/login/` checks the mobile number and password.
2. If valid, Django REST Framework SimpleJWT returns a signed access token.
3. The frontend stores it in `localStorage` and sends `Authorization: Bearer <token>` with each request.
4. `JWTAuthentication` verifies the signature and expiry and identifies the user. Invalid or missing tokens get a `401` response.

## Author

Nitin Shewale: [GitHub](https://github.com/Shewalenitin5170)