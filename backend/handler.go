package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type usersResponse struct {
	AsOf  string         `json:"asOf"`
	Users []userResponse `json:"users"`
}

// userResponse is the JSON form of a user. Dates are YYYY-MM-DD strings.
type userResponse struct {
	Name              string `json:"name"`
	CreatedAt         string `json:"createdAt"`
	PasswordChangedAt string `json:"passwordChangedAt"`
	LastAccessAt      string `json:"lastAccessAt"`
	MFAEnabled        bool   `json:"mfaEnabled"`
}

// usersHandler returns every user. It takes the clock as an argument so tests
// can fix the date.
func usersHandler(now func() time.Time) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		resp := usersResponse{
			AsOf:  now().UTC().Format(time.DateOnly),
			Users: make([]userResponse, 0, len(users)),
		}
		for _, u := range users {
			resp.Users = append(resp.Users, userResponse{
				Name:              u.name,
				CreatedAt:         u.createdAt.Format(time.DateOnly),
				PasswordChangedAt: u.passwordChangedAt.Format(time.DateOnly),
				LastAccessAt:      u.lastAccessAt.Format(time.DateOnly),
				MFAEnabled:        u.mfaEnabled,
			})
		}

		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(resp); err != nil {
			log.Printf("write users response: %v", err)
		}
	}
}
