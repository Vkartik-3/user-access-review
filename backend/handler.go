package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type usersResponse struct {
	AsOf   string         `json:"asOf"`
	Limits limitsResponse `json:"limits"`
	Users  []userResponse `json:"users"`
}

// limitsResponse lets the page show the limits without repeating them.
type limitsResponse struct {
	MaxPasswordAgeDays int `json:"maxPasswordAgeDays"`
	InactiveAfterDays  int `json:"inactiveAfterDays"`
}

// userResponse is the JSON form of a user. Dates are YYYY-MM-DD strings. A day
// count is null when the event is after asOf.
type userResponse struct {
	ID                      int           `json:"id"`
	Name                    string        `json:"name"`
	CreatedAt               string        `json:"createdAt"`
	PasswordChangedAt       string        `json:"passwordChangedAt"`
	DaysSincePasswordChange *int          `json:"daysSincePasswordChange"`
	PasswordStale           bool          `json:"passwordStale"`
	LastAccessAt            string        `json:"lastAccessAt"`
	DaysSinceAccess         *int          `json:"daysSinceAccess"`
	Inactive                bool          `json:"inactive"`
	MFAEnabled              bool          `json:"mfaEnabled"`
	Warnings                []dateWarning `json:"warnings"`
}

type errorResponse struct {
	Error string `json:"error"`
}

// usersHandler returns every user, with ages calculated against the asOf query
// parameter or, without one, today in UTC. It takes the clock as an argument so
// tests can fix the date.
func usersHandler(now func() time.Time) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		asOf := utcDate(now())
		if query := r.URL.Query(); query.Has("asOf") {
			var err error
			asOf, err = time.Parse(time.DateOnly, query.Get("asOf"))
			if err != nil {
				writeJSON(w, http.StatusBadRequest, errorResponse{"asOf must be a date in YYYY-MM-DD format"})
				return
			}
		}

		resp := usersResponse{
			AsOf:   asOf.Format(time.DateOnly),
			Limits: limitsResponse{maxPasswordAgeDays, inactiveAfterDays},
			Users:  make([]userResponse, 0, len(users)),
		}
		for _, u := range users {
			daysSinceChange := daysSince(u.passwordChangedAt, asOf)
			daysSinceAccess := daysSince(u.lastAccessAt, asOf)
			resp.Users = append(resp.Users, userResponse{
				ID:                      u.id,
				Name:                    u.name,
				CreatedAt:               u.createdAt.Format(time.DateOnly),
				PasswordChangedAt:       u.passwordChangedAt.Format(time.DateOnly),
				DaysSincePasswordChange: daysSinceChange,
				PasswordStale:           isPasswordStale(daysSinceChange),
				LastAccessAt:            u.lastAccessAt.Format(time.DateOnly),
				DaysSinceAccess:         daysSinceAccess,
				Inactive:                isInactive(daysSinceAccess),
				MFAEnabled:              u.mfaEnabled,
				Warnings:                recordWarnings(u),
			})
		}
		writeJSON(w, http.StatusOK, resp)
	}
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("write response: %v", err)
	}
}
