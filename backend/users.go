package main

import "time"

const (
	maxPasswordAgeDays = 365 // a password is stale when it is older than this
	inactiveAfterDays  = 90  // a user is inactive at this many days or more
)

// user is one stored record. All dates are midnight UTC.
type user struct {
	id                int
	name              string
	createdAt         time.Time
	passwordChangedAt time.Time
	lastAccessAt      time.Time
	mfaEnabled        bool
}

// users is the sample data exactly as given in the brief, including the
// records whose dates fall before the account was created.
var users = []user{
	{1, "Foo Bar1", date(2020, 10, 1), date(2021, 10, 1), date(2025, 1, 4), true},
	{2, "Foo1 Bar1", date(2019, 9, 20), date(2019, 9, 23), date(2025, 2, 8), false},
	{3, "Foo2 Bar2", date(2022, 2, 3), date(2022, 2, 3), date(2025, 2, 12), false},
	{4, "Foo3 Bar3", date(2023, 3, 7), date(2023, 3, 9), date(2022, 1, 3), true},
	{5, "Foo Bar4", date(2018, 4, 8), date(2020, 4, 12), date(2022, 10, 4), false},
	{6, "Human1", date(2018, 4, 8), date(2024, 6, 2), date(2025, 1, 3), true},
	{7, "Human2", date(2018, 4, 8), date(2022, 8, 22), date(2025, 5, 3), false},
	{8, "Human3", date(2025, 4, 8), date(2024, 6, 2), date(2025, 5, 23), true},
}

func date(year int, month time.Month, day int) time.Time {
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
}

// utcDate drops the time of day, leaving midnight on t's calendar date in UTC.
func utcDate(t time.Time) time.Time {
	year, month, day := t.UTC().Date()
	return date(year, month, day)
}

// daysSince counts whole days from event to asOf. Both must be midnight UTC.
// It returns nil if the event is after asOf.
func daysSince(event, asOf time.Time) *int {
	if event.After(asOf) {
		return nil
	}
	const secondsPerDay = 24 * 60 * 60
	// Not asOf.Sub(event): a Duration cannot hold more than about 292 years.
	days := int((asOf.Unix() - event.Unix()) / secondsPerDay)
	return &days
}

func isPasswordStale(daysSinceChange *int) bool {
	return daysSinceChange != nil && *daysSinceChange > maxPasswordAgeDays
}

func isInactive(daysSinceAccess *int) bool {
	return daysSinceAccess != nil && *daysSinceAccess >= inactiveAfterDays
}

// dateWarning says which date in a record cannot be right, and why.
type dateWarning struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// recordWarnings lists dates in the record that contradict each other. It
// returns an empty slice, not nil, so the JSON is [] and not null.
func recordWarnings(u user) []dateWarning {
	const message = "Before account creation"
	warnings := []dateWarning{}
	if u.passwordChangedAt.Before(u.createdAt) {
		warnings = append(warnings, dateWarning{"passwordChangedAt", message})
	}
	if u.lastAccessAt.Before(u.createdAt) {
		warnings = append(warnings, dateWarning{"lastAccessAt", message})
	}
	return warnings
}
