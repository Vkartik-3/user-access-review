# User access review

A Go API that serves user records, and a React page that shows them in a table with how long ago each person changed their password and last accessed their account.

![The table with the review date set to May 18, 2025](docs/screenshot.png)

The page opens on today's date in UTC, which can already be tomorrow in the US evening. Today every sample user is past both limits, so every row is highlighted. Set the date to May 18, 2025, as in the screenshot, to see the highlighting tell users apart.

The same page on December 23, 2026, when I finished it. The day counts are worked out on every request, so they will be higher when you run it.

![The table on December 23, 2026, with every user marked stale and inactive](docs/screenshot-today.png)

## Setup

You need Go 1.24 or newer, and Node.js 20.19+, 22.13+, or 24 and newer.

```
git clone https://github.com/Vkartik-3/user-access-review.git
cd user-access-review
```

Built and tested on a MacBook Air, Apple M3, macOS 27.3, with Go 1.27.5 and Node 25.9.0.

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

- I put the calculations in Go because then there is one clock and one place for the rules. Keeping the rules in one place makes them easier to test, and React only shows and filters the results.
- I count whole calendar days in UTC so the time of day never changes a count. If something happened after the chosen date, the page shows N/A, because a negative number of days would be confusing.
- I took the limits from the brief and made them exact, so it is clear what happens right at the limit. I read "over a year" as more than 365 days for a stale password, and a user is inactive at 90 days or more.
- I added the date box because today every sample user is past both limits, so you need another date to see a difference. It works out the ages again from the current records, so it does not show what the records looked like on that date.
- I didn't use a database because there are only eight records, and keeping them in the Go code makes setup short. The downside is that changing a record means changing the code.
- I only use color to mark problems, so they are easy to spot. Each one also has words, like "Stale" or "Inactive", so you don't have to rely on the color.
- The limits shown on the page come from the API, so they are set in one place. If I change a limit in Go, the page shows the new one.
- The counts are also filters, so you can pick Inactive and Without MFA together to see which accounts to check first. They always count all users, so they don't change when you filter.
- I didn't add a form for new users, because real accounts would come from an identity provider.

## What I noticed in the sample data

I kept every record as given. Some of these differences may be deliberate.

- All eight password counts and three of the last access counts in the brief match May 18, 2025.
- The access counts for Foo3 Bar3 and Foo Bar4 are one day off from that date.
- The access counts for Human1, Human2 and Human3 are 100, 70 and 70 in the brief. For May 18, 2025 I get 135, 15, and a last access that is still in the future.
- Foo3 Bar3's last access is before their account was created, and Human3 changed their password before theirs was. The page shows a message under the date that looks wrong.

## What I would change for production

- Sync users from an identity provider into a database.
- Add login and role checks to the API.
- Add pagination, and move the filters and summary counts to the server. The page draws every row, so on my Mac changing a filter took about 35 ms with 1,000 users but about 300 ms with 10,000, which is slow enough to notice.
- Handle users who have never signed in.
- Add logging and metrics.
