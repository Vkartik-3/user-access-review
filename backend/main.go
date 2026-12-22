package main

import (
	"log"
	"net/http"
	"time"
)

func main() {
	server := &http.Server{
		// localhost only: the API has no login, so keep it off the network.
		Addr:              "localhost:8080",
		Handler:           newMux(time.Now),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("listening on http://%s", server.Addr)
	log.Fatal(server.ListenAndServe())
}

// newMux is separate from main so tests use the real routes.
func newMux(now func() time.Time) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/users", usersHandler(now))
	return mux
}
