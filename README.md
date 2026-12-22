# User access review

A Go API that serves user records, and a React page that shows them in a table with how long ago each person changed their password and last accessed their account.

![The table with the review date set to May 18, 2025](docs/screenshot.png)

The page opens on today's date, and today every sample user is past both limits, so every row is highlighted. Set the date to May 18, 2025, as in the screenshot, to see the highlighting tell users apart.

## Setup

You need Go 1.24 or newer, and Node.js 20.19+, 22.13+, or 24 and newer.

```
git clone https://github.com/Vkartik-3/user-access-review.git
cd user-access-review
```

## Running it

Start the API from the project folder:

```
cd backend
go run .
```

In a second terminal, start the page from the project folder:

```
cd frontend
npm ci
npm run dev
```

Then open http://localhost:5173. The page gets its data from the API on port 8080, so that port needs to be free. The API only listens on localhost, because it has no login.

## Tests

From the project folder:

```
cd backend
go test ./...
cd ../frontend
npm test -- --run
```

## Design notes

- **Go does the calculations.** React only displays and filters the results. That gives one clock and one place for the rules, and a wrong clock on someone's laptop can't change the numbers.
- **Days are whole calendar days in UTC.** The time of day never changes a count. If something happened after the chosen date, the page shows N/A instead of a negative number.
- **The limits are exact.** A password is stale after more than 365 days. A user is inactive at 90 days or more.
- **The date box recalculates ages from the current records.** It does not show what the records looked like on that date.
- **There is no database.** The eight records are in the Go code, which keeps setup short. The cost is that changing a record means changing the code.

## What I noticed in the sample data

I kept every record as given. Some of these differences may be deliberate.

- All eight password counts and three of the last access counts in the brief match May 18, 2025.
- The access counts for Foo3 Bar3 and Foo Bar4 are one day off from that date.
- The access counts for Human1, Human2 and Human3 are 100, 70 and 70 in the brief. For May 18, 2025 I get 135, 15, and a last access that is still in the future.
- Foo3 Bar3's last access is before their account was created, and Human3 changed their password before theirs was. The page shows a note under each name.

## What I would change for production

- Sync users from an identity provider into a database.
- Add login and role checks to the API.
- Add pagination, and move the MFA filter and summary counts to the server.
- Handle users who have never signed in.
- Add logging and metrics.
