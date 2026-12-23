package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"reflect"
	"strings"
	"testing"
	"time"
)

// request sends one request through the real routes with a fixed clock.
func request(method, target string, now time.Time) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	mux := newMux(func() time.Time { return now })
	mux.ServeHTTP(rec, httptest.NewRequest(method, target, nil))
	return rec
}

func decodeUsers(t *testing.T, rec *httptest.ResponseRecorder) usersResponse {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d, want 200: %s", rec.Code, rec.Body)
	}
	var resp usersResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	return resp
}

func TestSampleOn2025_05_18(t *testing.T) {
	password := dateWarning{"passwordChangedAt", "Before account creation"}
	access := dateWarning{"lastAccessAt", "Before account creation"}
	want := []struct {
		name            string
		created         string
		passwordChanged string
		lastAccess      string
		mfa             bool
		daysSinceChange *int
		stale           bool
		daysSinceAccess *int
		inactive        bool
		warnings        []dateWarning
	}{
		{"Foo Bar1", "2020-10-01", "2021-10-01", "2025-01-04", true, days(1325), true, days(134), true, []dateWarning{}},
		{"Foo1 Bar1", "2019-09-20", "2019-09-23", "2025-02-08", false, days(2064), true, days(99), true, []dateWarning{}},
		{"Foo2 Bar2", "2022-02-03", "2022-02-03", "2025-02-12", false, days(1200), true, days(95), true, []dateWarning{}},
		{"Foo3 Bar3", "2023-03-07", "2023-03-09", "2022-01-03", true, days(801), true, days(1231), true, []dateWarning{access}},
		{"Foo Bar4", "2018-04-08", "2020-04-12", "2022-10-04", false, days(1862), true, days(957), true, []dateWarning{}},
		{"Human1", "2018-04-08", "2024-06-02", "2025-01-03", true, days(350), false, days(135), true, []dateWarning{}},
		{"Human2", "2018-04-08", "2022-08-22", "2025-05-03", false, days(1000), true, days(15), false, []dateWarning{}},
		{"Human3", "2025-04-08", "2024-06-02", "2025-05-23", true, days(350), false, nil, false, []dateWarning{password}},
	}

	// The clock is on another date, so this also proves asOf overrides it.
	resp := decodeUsers(t, request("GET", "/api/users?asOf=2025-05-18", date(2030, 1, 1)))
	if resp.AsOf != "2025-05-18" {
		t.Errorf("asOf = %q, want 2025-05-18", resp.AsOf)
	}
	if want := (limitsResponse{365, 90}); resp.Limits != want {
		t.Errorf("limits = %+v, want %+v", resp.Limits, want)
	}
	if len(resp.Users) != len(want) {
		t.Fatalf("got %d users, want %d", len(resp.Users), len(want))
	}
	for i, w := range want {
		got := resp.Users[i]
		if got.ID != i+1 {
			t.Errorf("%s id = %d, want %d", w.name, got.ID, i+1)
		}
		if got.Name != w.name {
			t.Errorf("user %d is %q, want %q", i, got.Name, w.name)
		}
		if got.CreatedAt != w.created || got.PasswordChangedAt != w.passwordChanged || got.LastAccessAt != w.lastAccess {
			t.Errorf("%s dates: got %s, %s, %s; want %s, %s, %s", w.name,
				got.CreatedAt, got.PasswordChangedAt, got.LastAccessAt, w.created, w.passwordChanged, w.lastAccess)
		}
		if got.MFAEnabled != w.mfa {
			t.Errorf("%s mfaEnabled: got %t, want %t", w.name, got.MFAEnabled, w.mfa)
		}
		if !reflect.DeepEqual(got.DaysSincePasswordChange, w.daysSinceChange) || got.PasswordStale != w.stale {
			t.Errorf("%s password: got %s days, stale %t; want %s, %t", w.name,
				show(got.DaysSincePasswordChange), got.PasswordStale, show(w.daysSinceChange), w.stale)
		}
		if !reflect.DeepEqual(got.DaysSinceAccess, w.daysSinceAccess) || got.Inactive != w.inactive {
			t.Errorf("%s access: got %s days, inactive %t; want %s, %t", w.name,
				show(got.DaysSinceAccess), got.Inactive, show(w.daysSinceAccess), w.inactive)
		}
		if !reflect.DeepEqual(got.Warnings, w.warnings) {
			t.Errorf("%s warnings: got %#v, want %#v", w.name, got.Warnings, w.warnings)
		}
	}
}

// Decoding into a struct cannot tell null from a missing field, so this
// compares the raw JSON.
func TestFutureEventIsNullInJSON(t *testing.T) {
	want := `{"id":8,"name":"Human3","createdAt":"2025-04-08",` +
		`"passwordChangedAt":"2024-06-02","daysSincePasswordChange":350,"passwordStale":false,` +
		`"lastAccessAt":"2025-05-23","daysSinceAccess":null,"inactive":false,"mfaEnabled":true,` +
		`"warnings":[{"field":"passwordChangedAt","message":"Before account creation"}]}`

	rec := request("GET", "/api/users?asOf=2025-05-18", date(2030, 1, 1))
	if !strings.Contains(rec.Body.String(), want) {
		t.Errorf("body does not contain\n%s\ngot\n%s", want, rec.Body)
	}
}

func TestDefaultAsOfIsTodayInUTC(t *testing.T) {
	tests := []struct {
		name  string
		clock time.Time
	}{
		{"UTC clock", time.Date(2025, 5, 18, 15, 0, 0, 0, time.UTC)},
		{"evening before in UTC-4", time.Date(2025, 5, 17, 20, 0, 0, 0, time.FixedZone("UTC-4", -4*60*60))},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			resp := decodeUsers(t, request("GET", "/api/users", tt.clock))
			if resp.AsOf != "2025-05-18" {
				t.Errorf("asOf = %q, want 2025-05-18", resp.AsOf)
			}
			if got := resp.Users[0].DaysSinceAccess; !reflect.DeepEqual(got, days(134)) {
				t.Errorf("Foo Bar1 days since access = %s, want 134", show(got))
			}
		})
	}
}

func TestInvalidAsOf(t *testing.T) {
	want := `{"error":"asOf must be a date in YYYY-MM-DD format"}`
	for _, asOf := range []string{"", "yesterday", "2025-5-18", "05/18/2025", "2025-02-30", "2025-05-18T00:00:00Z"} {
		rec := request("GET", "/api/users?asOf="+url.QueryEscape(asOf), date(2025, 5, 18))
		if rec.Code != http.StatusBadRequest {
			t.Errorf("asOf %q: status %d, want 400", asOf, rec.Code)
		}
		if got := strings.TrimSpace(rec.Body.String()); got != want {
			t.Errorf("asOf %q: body %s, want %s", asOf, got, want)
		}
	}
}

func TestPostIsNotAllowed(t *testing.T) {
	rec := request("POST", "/api/users", date(2025, 5, 18))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("status %d, want 405", rec.Code)
	}
}
