package main

import (
	"fmt"
	"reflect"
	"testing"
	"time"
)

// days returns a pointer to n, for comparing with a day count.
func days(n int) *int { return &n }

// show prints a day count, or null, instead of a pointer address.
func show(days *int) string {
	if days == nil {
		return "null"
	}
	return fmt.Sprint(*days)
}

func TestDaysSince(t *testing.T) {
	tests := []struct {
		name  string
		event time.Time
		asOf  time.Time
		want  *int
	}{
		{"same day", date(2025, 5, 18), date(2025, 5, 18), days(0)},
		{"day before", date(2025, 5, 17), date(2025, 5, 18), days(1)},
		{"across a leap day", date(2024, 2, 28), date(2024, 3, 1), days(2)},
		{"event after asOf", date(2025, 5, 19), date(2025, 5, 18), nil},
		{"more than 292 years", date(2025, 1, 1), date(2425, 1, 1), days(146097)},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := daysSince(tt.event, tt.asOf)
			if !reflect.DeepEqual(got, tt.want) {
				t.Errorf("got %s, want %s", show(got), show(tt.want))
			}
		})
	}
}

func TestTimeOfDayDoesNotChangeDayCount(t *testing.T) {
	event := date(2025, 5, 8)
	clocks := []time.Time{
		time.Date(2025, 5, 18, 0, 0, 0, 0, time.UTC),
		time.Date(2025, 5, 18, 12, 30, 0, 0, time.UTC),
		time.Date(2025, 5, 18, 23, 59, 59, 999, time.UTC),
	}
	for _, clock := range clocks {
		asOf := utcDate(clock)
		if !asOf.Equal(date(2025, 5, 18)) {
			t.Errorf("utcDate(%s) = %s, want midnight", clock, asOf)
		}
		if got := daysSince(event, asOf); !reflect.DeepEqual(got, days(10)) {
			t.Errorf("at %s: got %s days, want 10", clock, show(got))
		}
	}
}

func TestIsPasswordStale(t *testing.T) {
	tests := []struct {
		days *int
		want bool
	}{
		{nil, false},
		{days(0), false},
		{days(365), false},
		{days(366), true},
	}
	for _, tt := range tests {
		if got := isPasswordStale(tt.days); got != tt.want {
			t.Errorf("%s days: got %t, want %t", show(tt.days), got, tt.want)
		}
	}
}

func TestIsInactive(t *testing.T) {
	tests := []struct {
		days *int
		want bool
	}{
		{nil, false},
		{days(0), false},
		{days(89), false},
		{days(90), true},
	}
	for _, tt := range tests {
		if got := isInactive(tt.days); got != tt.want {
			t.Errorf("%s days: got %t, want %t", show(tt.days), got, tt.want)
		}
	}
}

func TestRecordWarnings(t *testing.T) {
	password := dateWarning{"passwordChangedAt", "Before account creation"}
	access := dateWarning{"lastAccessAt", "Before account creation"}
	created := date(2025, 5, 18)
	before, after := date(2025, 5, 17), date(2025, 5, 19)

	tests := []struct {
		name            string
		passwordChanged time.Time
		lastAccess      time.Time
		want            []dateWarning
	}{
		{"both after creation", after, after, []dateWarning{}},
		{"both on creation day", created, created, []dateWarning{}},
		{"password before creation", before, after, []dateWarning{password}},
		{"access before creation", after, before, []dateWarning{access}},
		{"both before creation", before, before, []dateWarning{password, access}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := recordWarnings(user{
				createdAt:         created,
				passwordChangedAt: tt.passwordChanged,
				lastAccessAt:      tt.lastAccess,
			})
			if !reflect.DeepEqual(got, tt.want) {
				t.Errorf("got %#v, want %#v", got, tt.want)
			}
		})
	}
}
