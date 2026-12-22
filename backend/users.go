package main

import "time"

// user is one stored record. All dates are midnight UTC.
type user struct {
	name              string
	createdAt         time.Time
	passwordChangedAt time.Time
	lastAccessAt      time.Time
	mfaEnabled        bool
}

// users is the sample data exactly as given in the brief, including the
// records whose dates fall before the account was created.
var users = []user{
	{"Foo Bar1", date(2020, 10, 1), date(2021, 10, 1), date(2025, 1, 4), true},
	{"Foo1 Bar1", date(2019, 9, 20), date(2019, 9, 23), date(2025, 2, 8), false},
	{"Foo2 Bar2", date(2022, 2, 3), date(2022, 2, 3), date(2025, 2, 12), false},
	{"Foo3 Bar3", date(2023, 3, 7), date(2023, 3, 9), date(2022, 1, 3), true},
	{"Foo Bar4", date(2018, 4, 8), date(2020, 4, 12), date(2022, 10, 4), false},
	{"Human1", date(2018, 4, 8), date(2024, 6, 2), date(2025, 1, 3), true},
	{"Human2", date(2018, 4, 8), date(2022, 8, 22), date(2025, 5, 3), false},
	{"Human3", date(2025, 4, 8), date(2024, 6, 2), date(2025, 5, 23), true},
}

func date(year int, month time.Month, day int) time.Time {
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
}
